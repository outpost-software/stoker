import {
    getCollectionConfigModule,
    getSchema,
    getGlobalConfigModule,
    getConnectionStatus,
    getCurrentUser,
    getCurrentUserPermissions,
    getAllRoleGroups,
    getTenant,
    getStokerFirestore,
} from "../initializeStoker.js"
import { writeLog } from "./writeLog.js"
import {
    writeBatch,
    doc,
    collection,
    arrayUnion,
    Timestamp,
    serverTimestamp,
    deleteField,
    arrayRemove,
} from "firebase/firestore"
import { getAuth, validatePassword } from "firebase/auth"
import {
    addSystemFields,
    addSignatureFields,
    validateRecord,
    runHooks,
    addRelationArrays,
    addInitialValues,
    addDenormalized,
    removeUndefined,
    getCachedConfigValue,
    addRecordAccessControl,
    addLowercaseFields,
    validateDocumentSize,
} from "@stoker-platform/utils"
import {
    CollectionSchema,
    CollectionField,
    CollectionCustomization,
    RelationField,
    PostOperationHookArgs,
    PostWriteHookArgs,
    PreOperationHookArgs,
    PreWriteHookArgs,
    StokerRecord,
    StokerCollection,
    StokerRole,
    StokerPermissions,
    PreValidateHookArgs,
} from "@stoker-platform/types"
import { saveRecord } from "./saveRecord.js"
import { uniqueValidation } from "./uniqueValidation.js"
import { addRecordServer } from "./addRecordServer.js"

export const addRecord = async (
    path: string[],
    data: Partial<StokerRecord>,
    options?: {
        user?: {
            password: string
            passwordConfirm: string
            permissions?: StokerPermissions
        }
        retry?: { type: string; docId: string }
        id?: string
        onValid?: () => void
        onAsyncPreWrite?: (pending: boolean) => void
    },
) => {
    const user = options?.user
    const tenantId = getTenant()
    const schema = getSchema()
    const roleGroups = getAllRoleGroups()
    const globalConfig = getGlobalConfigModule()
    const auth = getAuth()
    const db = getStokerFirestore()
    const permissions = getCurrentUserPermissions()
    if (path.length === 0) throw new Error("EMPTY_PATH")
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const collectionName: StokerCollection = path.at(-1)!
    const collectionFound = Object.keys(schema.collections).includes(collectionName)
    const collectionDisabled = globalConfig.disabledCollections?.includes(collectionName)
    if (!collectionFound || collectionDisabled) throw new Error("COLLECTION_NOT_FOUND")
    // eslint-disable-next-line security/detect-object-injection
    const collectionSchema: CollectionSchema = schema.collections[collectionName]
    const { labels, access, enableWriteLog, softDelete } = collectionSchema
    const { serverWriteOnly } = access
    const customization: CollectionCustomization = getCollectionConfigModule(labels.collection)
    const appName = await getCachedConfigValue(globalConfig, ["global", "appName"])
    const retry = options?.retry

    const currentUser = auth.currentUser
    const claims = getCurrentUser()?.token.claims ?? {}
    if (!currentUser) throw new Error("NOT_AUTHENTICATED")
    if (!permissions) throw new Error("PERMISSION_DENIED")

    const offlineDisabled = await getCachedConfigValue(customization, [
        "collections",
        labels.collection,
        "custom",
        "disableOfflineCreate",
    ])
    const checkOnline = () => {
        if (
            getConnectionStatus() === "Offline" &&
            (offlineDisabled || serverWriteOnly || (collectionSchema.auth && user))
        ) {
            throw new Error("CLIENT_OFFLINE")
        }
    }
    checkOnline()

    const batch = writeBatch(db)
    const docId = retry?.docId || options?.id || doc(collection(db, "tenants", tenantId, labels.collection)).id
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const context: any = { collection: labels.collection }

    if (serverWriteOnly || (collectionSchema.auth && user)) {
        checkOnline()
        if (collectionSchema.auth && user) {
            if (!user.password) throw new Error("VALIDATION_ERROR: Password is required")
            if (!user.passwordConfirm) throw new Error("VALIDATION_ERROR: Password Confirm is required")
            if (user.password !== user.passwordConfirm) {
                throw new Error("VALIDATION_ERROR: Passwords do not match")
            }
            if (!data.Role) throw new Error("VALIDATION_ERROR: Role field is required")
            if (!data.Email) throw new Error("VALIDATION_ERROR: Email field is required")
            if (data.Enabled === undefined || data.Enabled === null) {
                throw new Error("VALIDATION_ERROR: Enabled field is required")
            }
            const enableEmulators = await getCachedConfigValue(globalConfig, ["global", "firebase", "enableEmulators"])
            if (!enableEmulators) {
                checkOnline()
                try {
                    const { isValid } = await validatePassword(auth, user.password)
                    if (!isValid) {
                        throw new Error("Please create a stronger password")
                    }
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                } catch (error: any) {
                    throw new Error(`VALIDATION_ERROR: ${error.message}`)
                }
            }
        }
        const preValidateArgs: PreValidateHookArgs = {
            operation: "create",
            data: data as StokerRecord,
            context,
            batch,
        }
        await runHooks("preValidate", globalConfig, customization, preValidateArgs)
        if (options?.onValid) {
            options.onValid()
        }
        const result = await addRecordServer(
            path,
            data,
            user ? { permissions: user.permissions, password: user.password } : undefined,
            docId,
        )
        return result
    }

    data.id = docId

    const record: StokerRecord = addSystemFields(
        "create",
        path,
        data,
        schema,
        appName,
        getConnectionStatus(),
        currentUser.uid,
        Timestamp.now(),
        serverTimestamp(),
        !!retry,
    )
    addSignatureFields(collectionSchema, customization, record, currentUser.uid, serverTimestamp())

    if (softDelete) {
        record[softDelete.archivedField] = false
    }

    removeUndefined(record)

    addRelationArrays(collectionSchema, record, schema)

    if (!retry && enableWriteLog) {
        writeLog("create", "started", record, path, docId, collectionSchema, currentUser.uid)
    }

    if (!retry) {
        const preOperationArgs: PreOperationHookArgs = {
            operation: "create",
            data: record,
            recordId: docId,
            context,
            batch,
        }
        await runHooks("preOperation", globalConfig, customization, preOperationArgs)
        const preWriteArgs: PreWriteHookArgs = {
            operation: "create",
            data: record,
            recordId: docId,
            context,
            batch,
        }
        await runHooks("preWrite", globalConfig, customization, preWriteArgs, {
            onAsync: options?.onAsyncPreWrite,
        })
    }

    addRelationArrays(collectionSchema, record, schema)
    addLowercaseFields(collectionSchema, record)
    if (!retry) await addInitialValues(record, collectionSchema, customization, permissions, claims)

    if (!retry) {
        try {
            await validateRecord(
                "create",
                record,
                collectionSchema,
                customization,
                { operation: "create", data: record, context, batch },
                schema,
            )
            if (offlineDisabled) {
                checkOnline()
                await uniqueValidation("create", docId, record, collectionSchema, permissions, claims)
            }
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } catch (error: any) {
            throw new Error(`VALIDATION_ERROR: ${error.message}`)
        }
    }

    if (options?.onValid) {
        options.onValid()
    }

    removeUndefined(record)

    addRecordAccessControl(record, docId, collectionSchema, schema, currentUser.uid, permissions, undefined, claims)

    addDenormalized(
        "create",
        batch,
        path,
        docId,
        record,
        schema,
        collectionSchema,
        options,
        roleGroups,
        arrayUnion,
        arrayRemove,
        deleteField,
        (field: CollectionField) =>
            doc(
                db,
                "tenants",
                tenantId,
                "system_fields",
                labels.collection,
                `${labels.collection}-${field.name}`,
                docId,
            ),
        (field: CollectionField, uniqueValue: string) =>
            doc(
                db,
                "tenants",
                tenantId,
                "system_unique",
                labels.collection,
                `Unique-${labels.collection}-${field.name}`,
                uniqueValue,
            ),
        (role: StokerRole) =>
            doc(db, "tenants", tenantId, "system_fields", labels.collection, `${labels.collection}-${role}`, docId),
        (relationPath: string[], id: string) => doc(db, "tenants", tenantId, relationPath.join("/"), id),
        (field: RelationField, dependencyField: string, id: string) =>
            doc(
                db,
                "tenants",
                tenantId,
                "system_fields",
                field.collection,
                `${field.collection}-${dependencyField}`,
                id,
            ),
        (field: RelationField, role: StokerRole, id: string) =>
            doc(
                db,
                "tenants",
                tenantId,
                "system_fields",
                field.collection,
                `${field.collection}-${role.replaceAll(" ", "-")}`,
                id,
            ),
    )

    validateDocumentSize(record, ["tenants", tenantId, ...path, docId], enableWriteLog)

    batch.set(doc(db, "tenants", tenantId, path.join("/"), docId), record)

    if (!retry && enableWriteLog) {
        writeLog("create", "written", record, path, docId, collectionSchema, currentUser.uid)
    }

    await saveRecord(
        "create",
        path,
        docId,
        record,
        context,
        collectionSchema,
        customization,
        batch,
        currentUser.uid,
        enableWriteLog || false,
        permissions,
        claims,
        !!retry,
    )

    if (retry?.type === "unique") return { id: docId, ...record }

    if (enableWriteLog) {
        writeLog("create", "success", record, path, docId, collectionSchema, currentUser.uid)
    }

    const postWriteArgs: PostWriteHookArgs = {
        operation: "create",
        data: record,
        recordId: docId,
        context,
        retry: !!retry,
    }
    const postOperationArgs: PostOperationHookArgs = { ...postWriteArgs }
    await runHooks("postWrite", globalConfig, customization, postWriteArgs)
    await runHooks("postOperation", globalConfig, customization, postOperationArgs)

    const result = { id: docId, ...record }
    return result
}
