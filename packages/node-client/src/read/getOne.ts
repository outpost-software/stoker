import {
    CollectionField,
    CollectionPermissions,
    CollectionsSchema,
    PostOperationHookArgs,
    PostReadHookArgs,
    PreOperationHookArgs,
    PreReadHookArgs,
    StokerCollection,
    StokerPermissions,
    StokerRecord,
    StokerRelation,
} from "@stoker-platform/types"
import { getDocumentRefs } from "./getDocumentRefs.js"
import { getCustomizationFile, getGlobalConfigModule, getTenant } from "../initializeStoker.js"
import { getSome } from "./getSome.js"
import {
    collectionAccess,
    getOneAccessControl,
    getRecordSubcollections,
    isRelationField,
    runHooks,
    getFieldCustomization,
    tryPromise,
    privateFieldAccess,
} from "@stoker-platform/utils"
import { DocumentSnapshot, Transaction } from "firebase-admin/firestore"
import { getStokerFirestore } from "../utils/getStokerFirestore.js"
import { fetchCurrentSchema } from "../utils/fetchSchema.js"
import { getUser } from "../utils/getUser.js"

const getSubcollections = async (
    tenantId: string,
    transaction: Transaction,
    docData: StokerRecord,
    path: string[],
    subcollections: {
        collections?: StokerCollection[]
        depth: number
        constraints?: [string, string, unknown][]
        limit?: {
            number: number
            orderByField: string
            orderByDirection: "asc" | "desc"
        }
    },
    schema: CollectionsSchema,
    relations?: { depth: number },
    userId?: string,
) => {
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const collectionPath = path.at(-2)!
    // eslint-disable-next-line security/detect-object-injection
    const allSubcollections = getRecordSubcollections(schema.collections[collectionPath], schema).map(
        (collection) => collection.labels.collection,
    )
    if (subcollections.collections) {
        subcollections.collections.forEach((collection) => {
            if (!allSubcollections.includes(collection))
                throw new Error(
                    `SCHEMA_ERROR: Collection ${collection} not found in subcollections of ${collectionPath}`,
                )
        })
    } else {
        subcollections.collections = allSubcollections
    }
    const depth = subcollections.depth - 1
    const subcollectionPromises = subcollections.collections.map(async (subcollection) => {
        const result = await getSome([...path, subcollection], {
            constraints: subcollections.constraints || [],
            userId,
            relations,
            pagination: subcollections.limit,
            providedTransaction: transaction,
        }).catch((error) => {
            if (error.code === "permission-denied")
                console.info(`PERMISSION_DENIED for subcollection ${subcollection} for document at ${path.join("/")}`)
            throw error
        })
        // eslint-disable-next-line security/detect-object-injection
        docData[subcollection] = result.records
        if (depth > 0) {
            await Promise.all(
                // eslint-disable-next-line security/detect-object-injection
                docData[subcollection].map(async (doc: StokerRecord) => {
                    await getSubcollections(
                        tenantId,
                        transaction,
                        doc,
                        [...path, subcollection, doc.id],
                        { depth: depth },
                        schema,
                        relations,
                        userId,
                    )
                }),
            )
        }
    })
    await Promise.all(subcollectionPromises)
    return
}

const getRelations = async (
    tenantId: string,
    transaction: Transaction,
    docData: StokerRecord,
    path: string[],
    schema: CollectionsSchema,
    relations: { fields?: CollectionField[]; depth: number },
    userId?: string,
    noComputedFields?: boolean,
    noEmbeddingFields?: boolean,
) => {
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const collectionPath = path.at(-2)!
    // eslint-disable-next-line security/detect-object-injection
    relations.fields ||= schema.collections[collectionPath].fields.filter((field) => isRelationField(field))
    const depth = relations.depth - 1
    const relationPromises = []
    for (const field of relations.fields) {
        if ("collection" in field) {
            // eslint-disable-next-line security/detect-object-injection
            const relationObject = docData[field.name]
            if (!relationObject) continue
            for (const [id, relation] of Object.entries(relationObject)) {
                const promise = getOne((relation as StokerRelation).Collection_Path, id, {
                    userId,
                    providedTransaction: transaction,
                    noComputedFields,
                    noEmbeddingFields,
                })
                    .then((result) => {
                        // eslint-disable-next-line security/detect-object-injection
                        relationObject[id] = result
                        if (depth > 0) {
                            return getRelations(
                                tenantId,
                                transaction,
                                // eslint-disable-next-line security/detect-object-injection
                                relationObject[id] as StokerRecord,
                                [...(relation as StokerRelation).Collection_Path, id],
                                schema,
                                { depth: depth },
                                userId,
                                noComputedFields,
                                noEmbeddingFields,
                            )
                        }
                        return
                    })
                    .catch((error) => {
                        if (error.message.includes("NOT_FOUND") || error.code === "permission-denied") {
                            // eslint-disable-next-line security/detect-object-injection
                            delete relationObject[id]
                        } else {
                            throw error
                        }
                    })
                relationPromises.push(promise)
            }
        }
    }
    await Promise.all(relationPromises)
    return
}

export interface GetOneOptions {
    userId?: string
    subcollections?: {
        collections?: StokerCollection[]
        depth: number
        constraints?: [string, string, unknown][]
        limit?: {
            number: number
            orderByField: string
            orderByDirection: "asc" | "desc"
        }
    }
    relations?: {
        fields?: (string | CollectionField)[]
        depth: number
    }
    providedTransaction?: Transaction
    noComputedFields?: boolean
    noEmbeddingFields?: boolean
}

export const getOne = async (path: string[], recordId: string, options?: GetOneOptions) => {
    if (options?.subcollections?.depth && options.subcollections.depth > 10) {
        throw new Error("INPUT_ERROR: Subcollections depth cannot exceed 10")
    }
    if (options?.relations?.depth && options.relations.depth > 10) {
        throw new Error("INPUT_ERROR: Relations depth cannot exceed 10")
    }

    const tenantId = getTenant()
    const db = getStokerFirestore()

    let docData: StokerRecord

    const runTransaction = async (transaction: Transaction) => {
        const [permissionsSnapshot, maintenanceMode, latestSchema, latestUser] = await Promise.all([
            options?.userId
                ? transaction.get(
                      db.collection("tenants").doc(tenantId).collection("system_user_permissions").doc(options.userId),
                  )
                : Promise.resolve({} as DocumentSnapshot),
            transaction.get(db.collection("system_deployment").doc("maintenance_mode")),
            fetchCurrentSchema(true),
            options?.userId ? getUser(options.userId) : Promise.resolve(undefined),
        ])

        if (!maintenanceMode.exists) throw new Error("MAINTENANCE_MODE")
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        const maintenance = maintenanceMode.data()!
        if (maintenance.active) throw new Error("MAINTENANCE_MODE")

        const schema = latestSchema
        let permissions: StokerPermissions | undefined

        const globalConfig = getGlobalConfigModule()
        const collectionName = path.at(-1)
        if (!collectionName) throw new Error("EMPTY_PATH")
        const collectionFound = Object.keys(schema.collections).includes(collectionName)
        const collectionDisabled = globalConfig.disabledCollections?.includes(collectionName)
        if (!collectionFound || collectionDisabled) throw new Error("COLLECTION_NOT_FOUND")
        // eslint-disable-next-line security/detect-object-injection
        const collectionSchema = schema.collections[collectionName]
        const { labels } = collectionSchema
        const customization = getCustomizationFile(labels.collection, schema)

        let collectionPermissions: CollectionPermissions | undefined
        if (options?.userId) {
            if (!permissionsSnapshot?.exists) throw new Error("PERMISSION_DENIED")
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            permissions = permissionsSnapshot.data()!
            if (!permissions.Role) throw new Error("USER_ERROR")
            if (!permissions.Enabled) throw new Error("PERMISSION_DENIED")
            collectionPermissions = permissions.collections?.[labels.collection]
            if (!collectionPermissions) throw new Error("PERMISSION_DENIED")
        }

        if (options?.userId) {
            if (!collectionPermissions || !collectionAccess("Read", collectionPermissions)) {
                throw new Error("PERMISSION_DENIED")
            }
        }

        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        const refs = getDocumentRefs(tenantId, path, recordId, schema, permissions!, latestUser?.customClaims ?? {})
        if (refs.length === 0) throw new Error("PERMISSION_DENIED")

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const context: any = {}
        const preOperationArgs: PreOperationHookArgs = { operation: "read", recordId, context }
        await runHooks("preOperation", globalConfig, customization, preOperationArgs)
        const preReadArgs: PreReadHookArgs = { context, refs, multiple: false, listener: false }
        await runHooks("preRead", globalConfig, customization, preReadArgs)

        docData = {} as StokerRecord

        const snapshotPromises = refs.map((ref) => transaction.get(ref))
        const snapshots = (await Promise.all(snapshotPromises)) as unknown as DocumentSnapshot[]

        for (const snapshot of snapshots) {
            if (snapshot.exists) {
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                const doc = snapshot.data()!
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                docData.id ||= snapshot.id
                docData = { ...docData, ...doc }
                delete docData.Collection_Path_String
            } else {
                throw new Error(
                    `NOT_FOUND: Document with ID ${recordId} does not exist at location ${path?.join("/") || labels.collection}`,
                )
            }
        }

        const operations = []
        const documentPath = path ? [...path, recordId] : [labels.collection, recordId]
        if (options?.subcollections) {
            operations.push(
                getSubcollections(
                    tenantId,
                    transaction,
                    docData,
                    documentPath,
                    options.subcollections,
                    schema,
                    undefined,
                    options.userId,
                ),
            )
        }
        if (options?.relations) {
            if (options.relations.fields) {
                options.relations.fields = options.relations.fields.map((relation) => {
                    if (typeof relation === "string") {
                        const relationField = collectionSchema.fields.find((field) => field.name === relation)
                        if (relationField) return relationField
                        throw new Error(`SCHEMA_ERROR: Field ${relation} not found in collection ${collectionName}`)
                    }
                    return relation
                })
            }
            operations.push(
                getRelations(
                    tenantId,
                    transaction,
                    docData,
                    documentPath,
                    schema,
                    options.relations as { fields: CollectionField[]; depth: number },
                    options.userId,
                    options.noComputedFields,
                    options.noEmbeddingFields,
                ),
            )
        }
        await Promise.all(operations)

        if (!options?.noComputedFields) {
            for (const field of collectionSchema.fields) {
                if (field.type === "Computed") {
                    const fieldCustomization = getFieldCustomization(field, customization)
                    if (!fieldCustomization.formula) continue
                    docData[field.name] = await fieldCustomization.formula(docData)
                }
            }
        }
        if (options?.noEmbeddingFields) {
            for (const field of collectionSchema.fields) {
                if (field.type === "Embedding") {
                    delete docData[field.name]
                }
            }
        }

        const accessControlRecord = { ...docData }

        if (options?.userId && permissions?.Role) {
            if (!latestUser) throw new Error("USER_ERROR")
            const isServerReadOnly = !!collectionSchema.access.serverReadOnly?.includes(permissions.Role)
            const allowedCollection =
                isServerReadOnly && customization.custom?.serverAccess?.read !== undefined
                    ? await tryPromise(customization.custom?.serverAccess?.read, [permissions, latestUser, docData])
                    : true
            if (!allowedCollection) throw new Error("PERMISSION_DENIED")
            for (const field of collectionSchema.fields) {
                const accessible =
                    !field.access ||
                    privateFieldAccess(field, permissions, collectionSchema, latestUser?.customClaims ?? {})
                const fieldCustomization = getFieldCustomization(field, customization)
                const allowField =
                    isServerReadOnly && fieldCustomization?.custom?.serverAccess?.read !== undefined
                        ? await tryPromise(fieldCustomization.custom.serverAccess.read, [
                              permissions,
                              latestUser,
                              docData,
                          ])
                        : true
                if (!accessible || !allowField) {
                    if (isRelationField(field)) {
                        delete docData[field.name]
                        delete docData[`${field.name}_Array`]
                        delete docData[`${field.name}_Single`]
                    } else {
                        delete docData[field.name]
                        delete docData[`${field.name}_Lowercase`]
                    }
                } else if (
                    isServerReadOnly &&
                    fieldCustomization?.custom?.serverAccess?.readValue !== undefined &&
                    field.name in docData
                ) {
                    const value = await tryPromise(fieldCustomization.custom.serverAccess.readValue, [
                        permissions,
                        latestUser,
                        docData,
                    ])
                    docData[field.name] = value
                    if (`${field.name}_Lowercase` in docData) {
                        if (typeof value === "string") {
                            docData[`${field.name}_Lowercase`] = value.toLowerCase()
                        } else {
                            delete docData[`${field.name}_Lowercase`]
                        }
                    }
                }
            }
        }

        const postOperationArgs: PostOperationHookArgs = { operation: "read", data: docData, recordId, context }
        await runHooks("postOperation", globalConfig, customization, postOperationArgs)
        const postReadArgs: PostReadHookArgs = { context, refs, record: docData, listener: false }
        await runHooks("postRead", globalConfig, customization, postReadArgs)

        if (options?.userId) {
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            await getOneAccessControl(accessControlRecord, collectionSchema, schema, options.userId, permissions!)
        }
    }

    if (options?.providedTransaction) {
        await runTransaction(options.providedTransaction)
    } else {
        await db.runTransaction(
            async (transaction) => {
                await runTransaction(transaction)
            },
            { readOnly: true },
        )
    }

    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    return docData!
}
