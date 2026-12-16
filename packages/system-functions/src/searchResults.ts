import {
    getOne,
    getStokerFirestore,
    initializeStoker,
    tryPromise,
    runWithTenant,
} from "@stoker-platform/node-client";
import {
    CallableRequest,
    HttpsError,
} from "firebase-functions/v2/https";
import {algoliasearch} from "algoliasearch";
import {Assignable,
    AttributeRestriction,
    CollectionsSchema,
    EntityParentFilter,
    EntityRestriction,
    StokerPermissions,
} from "@stoker-platform/types";
import {join} from "path";
import {
    collectionAccess,
    getAttributeRestrictions,
    getDependencyIndexFields,
    getEntityParentFilters,
    getEntityRestrictions,
    getField,
    hasDependencyAccess,
    isRelationField,
    privateFieldAccess,
    roleHasOperationAccess,
} from "@stoker-platform/utils";

/* eslint-disable max-len */

const sanitizeAlgoliaFilterValue = (value: unknown): string => {
    if (value === null || value === undefined) {
        throw new HttpsError("invalid-argument", "Filter value cannot be null or undefined");
    }

    if (typeof value === "number") {
        if (!Number.isFinite(value)) {
            throw new HttpsError("invalid-argument", "Filter value must be a finite number");
        }
        return String(value);
    }

    if (typeof value === "boolean") {
        return String(value);
    }

    if (typeof value === "string") {
        return value.replace(/\\/g, "\\\\").replace(/"/g, "\\\"");
    }

    throw new HttpsError("invalid-argument", "Filter value must be a string, number, or boolean");
};

const sanitizeAlgoliaFieldName = (fieldName: string): string => {
    if (typeof fieldName !== "string") {
        throw new HttpsError("invalid-argument", "Field name must be a string");
    }

    if (/[:()"'\\]/.test(fieldName)) {
        throw new HttpsError("invalid-argument", "Field name contains invalid characters");
    }

    return fieldName;
};

export const searchResults = async (
    request: CallableRequest,
    schema: CollectionsSchema,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    algoliaAdminKey: any,
) => {
    const user = request.auth?.uid;
    const token = request.auth?.token;
    if (!(token?.tenant && token?.collection && token?.role && token?.doc)) {
        throw new HttpsError(
            "permission-denied",
            "User does not have permission to access this database",
        );
    }
    if (!user) {
        throw new HttpsError("unauthenticated", "User is not authenticated");
    }
    const tenantId = token?.tenant as string;

    const {collection, query, hitsPerPage, constraints, assigning} = request.data;

    if (!process.env.STOKER_ALGOLIA_ID) {
        throw new HttpsError("invalid-argument", "Algolia ID environment variable not set");
    }
    if (typeof collection !== "string") {
        throw new HttpsError("invalid-argument", "collection must be a string");
    }
    // eslint-disable-next-line security/detect-object-injection
    if (!schema.collections[collection]) {
        throw new HttpsError("invalid-argument", "Collection not found");
    }
    if (typeof hitsPerPage !== "number" || !Number.isFinite(hitsPerPage)) {
        throw new HttpsError("invalid-argument", "hitsPerPage must be a finite number");
    }
    const MAX_HITS_PER_PAGE = 500;
    const clampedHitsPerPage = Math.min(Math.max(Math.floor(hitsPerPage), 1), MAX_HITS_PER_PAGE);
    if (typeof query !== "string") {
        throw new HttpsError("invalid-argument", "query must be a string");
    }
    if (constraints && !Array.isArray(constraints)) {
        throw new HttpsError("invalid-argument", "constraints must be an array");
    }
    if (assigning && (typeof assigning !== "object" || typeof assigning.collection !== "string" || typeof assigning.id !== "string")) {
        throw new HttpsError("invalid-argument", "assigning must be an object with collection and id strings");
    }

    // eslint-disable-next-line security/detect-object-injection
    const collectionSchema = schema.collections[collection];
    const {fields, fullTextSearch} = collectionSchema;
    if (!fullTextSearch?.length) {
        throw new HttpsError("invalid-argument", "Collection does not have full text search enabled");
    }
    const readRoles = schema.config.roles.filter((role) => roleHasOperationAccess(collectionSchema, role, "read"));
    if (readRoles.every((role) =>
        collectionSchema.preloadCache?.roles.includes(role) ||
        collectionSchema.access.serverReadOnly?.includes(role),
    )) {
        throw new HttpsError("failed-precondition", "Server search is not available for this collection");
    }
    const db = getStokerFirestore();
    const permissionsSnapshot = await db.collection("tenants").doc(tenantId).collection("system_user_permissions").doc(user).get();
    const permissions = permissionsSnapshot.data() as StokerPermissions;
    if (!permissions?.Role) {
        throw new HttpsError("permission-denied", "User permissions not found");
    }

    if (collectionSchema.access.serverReadOnly?.includes(permissions.Role)) {
        throw new HttpsError("permission-denied", "Server search is not available for this role");
    }

    // eslint-disable-next-line security/detect-object-injection
    const collectionPermissions = permissions.collections?.[collection];
    const fullCollectionAccess = collectionPermissions && collectionAccess("Read", collectionPermissions);
    const dependencyAccess = hasDependencyAccess(collectionSchema, schema, permissions, token);
    if (!fullCollectionAccess && dependencyAccess.length === 0) {
        throw new HttpsError("permission-denied", "User does not have permission to access search for this collection");
    }

    let searchableAttributes: string[] = fullTextSearch;
    let allowedConstraintFields: Set<string> | undefined;
    if (!fullCollectionAccess) {
        const dependencyFieldNames = dependencyAccess.map((dependencyField) => dependencyField.field);
        searchableAttributes = fullTextSearch.filter((fieldName) => dependencyFieldNames.includes(fieldName));
        if (searchableAttributes.length === 0) {
            throw new HttpsError(
                "permission-denied",
                "User does not have permission to search any full text search fields for this collection",
            );
        }
        allowedConstraintFields = new Set<string>(dependencyFieldNames);
        for (const dependencyFieldName of dependencyFieldNames) {
            const dependencyField = getField(fields, dependencyFieldName);
            if (!dependencyField) continue;
            for (const indexField of getDependencyIndexFields(dependencyField, collectionSchema, schema)) {
                allowedConstraintFields.add(indexField.name);
            }
        }
    }

    const hasAttributeRestrictions: AttributeRestriction[] = getAttributeRestrictions(collectionSchema, permissions);
    const hasEntityRestrictions: EntityRestriction[] = getEntityRestrictions(collectionSchema, permissions);
    const hasEntityParentFilters: {parentFilter: EntityParentFilter; parentRestriction: EntityRestriction}[] =
        getEntityParentFilters(collectionSchema, schema, permissions);

    if (hasEntityRestrictions.length > 0 || hasEntityParentFilters.length > 0) {
        throw new HttpsError("permission-denied", "User does not have permission to access search for this collection");
    }

    let assignable: Assignable | undefined;
    let assignedArrayFilter: string | undefined;
    if (assigning) {
        // eslint-disable-next-line security/detect-object-injection
        const parentCollectionSchema = schema.collections[assigning.collection];
        if (!parentCollectionSchema) {
            throw new HttpsError("invalid-argument", "Assigning collection not found");
        }

        await runWithTenant(tenantId, async () => {
            const {getCustomizationFile} = await initializeStoker(
                "production",
                tenantId,
                join(process.cwd(), "lib", "system-custom", "main.js"),
                join(process.cwd(), "lib", "system-custom", "collections"),
                true,
            );

            try {
                await getOne([assigning.collection], assigning.id, {userId: user});
            } catch {
                throw new HttpsError("permission-denied", "User does not have permission to access assigning parent");
            }

            const relationList = parentCollectionSchema.relationLists?.find((list) => list.collection === collection);
            if (relationList) {
                const customization = getCustomizationFile(assigning.collection, schema);
                const assignables = (await tryPromise(customization?.admin?.assignable)) as Assignable[] | undefined;
                assignable = assignables?.find((item) => item.collection === collection);
                if (assignable) {
                    const relationField = getField(fields, relationList.field);
                    const sanitizedFieldName = sanitizeAlgoliaFieldName(relationList.field);
                    const sanitizedAssigningId = sanitizeAlgoliaFilterValue(assigning.id);
                    if (relationField && ["OneToOne", "OneToMany"].includes(relationField.type)) {
                        assignedArrayFilter = `${sanitizedFieldName}_Single.id:"${sanitizedAssigningId}"`;
                    } else {
                        assignedArrayFilter = `${sanitizedFieldName}_Array:"${sanitizedAssigningId}"`;
                    }
                }
            }
        });
    }

    const filters: string[] = [`tenant_id:${tenantId}`];

    if (constraints && constraints.length > 0) {
        constraints.forEach((constraint: [string, "==" | "in" | "array-contains", string[]]) => {
            const operator = constraint[1];
            let sanitizedFieldName = sanitizeAlgoliaFieldName(constraint[0]);
            const isArrayField = sanitizedFieldName.includes("_Array");
            const isSingleIdField = sanitizedFieldName.endsWith("_Single.id");
            if (isArrayField) {
                sanitizedFieldName = sanitizedFieldName.replace("_Array", "");
            }
            if (isSingleIdField) {
                sanitizedFieldName = sanitizedFieldName.replace(/_Single\.id$/, "");
            }
            const field = getField(fields, sanitizedFieldName);
            if (!field) {
                throw new HttpsError("invalid-argument", `Field ${sanitizedFieldName} not found`);
            }
            if (
                (field.access && !privateFieldAccess(field, permissions, collectionSchema, token)) ||
                (allowedConstraintFields && !allowedConstraintFields.has(sanitizedFieldName))
            ) {
                throw new HttpsError(
                    "permission-denied",
                    `User does not have permission to filter on field ${sanitizedFieldName}`,
                );
            }
            if (isSingleIdField) {
                if (!isRelationField(field) || !["OneToOne", "OneToMany"].includes(field.type)) {
                    throw new HttpsError(
                        "invalid-argument",
                        `Field ${sanitizedFieldName}_Single.id is only valid for OneToOne or OneToMany relations`,
                    );
                }
                if (operator !== "==") {
                    throw new HttpsError(
                        "invalid-argument",
                        `Field ${sanitizedFieldName}_Single.id only supports the "==" operator`,
                    );
                }
            }

            if (operator === "array-contains") {
                if (isRelationField(field)) {
                    const sanitizedValue = sanitizeAlgoliaFilterValue(constraint[2]);
                    filters.push(`${sanitizedFieldName}_Array:"${sanitizedValue}"`);
                } else {
                    const sanitizedValue = sanitizeAlgoliaFilterValue(constraint[2]);
                    filters.push(`${sanitizedFieldName}:"${sanitizedValue}"`);
                }
            } else if (operator === "==") {
                const sanitizedValue = sanitizeAlgoliaFilterValue(constraint[2]);
                const filterAttribute = isSingleIdField ?
                    `${sanitizedFieldName}_Single.id` :
                    sanitizedFieldName;
                const valueFilter = typeof constraint[2] === "string" ?
                    `${filterAttribute}:"${sanitizedValue}"` :
                    `${filterAttribute}:${sanitizedValue}`;
                if (isSingleIdField) {
                    filters.push(valueFilter);
                    return;
                }
                const includeValueInFilters = assignable?.includeValueInFilters?.find(
                    (include) => include.field === sanitizedFieldName && include.values.includes(constraint[2]),
                );
                const includesAssigned = !!assignedArrayFilter &&
                    !!assignable?.includeAssignedInFilters?.includes(sanitizedFieldName);
                const orFilters = [valueFilter];
                if (includeValueInFilters) {
                    const {includeValue} = includeValueInFilters;
                    const sanitizedIncludeValue = sanitizeAlgoliaFilterValue(includeValue);
                    orFilters.push(typeof includeValue === "string" ?
                        `${sanitizedFieldName}:"${sanitizedIncludeValue}"` :
                        `${sanitizedFieldName}:${sanitizedIncludeValue}`);
                }
                if (includesAssigned) {
                    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                    orFilters.push(assignedArrayFilter!);
                }
                if (orFilters.length > 1) {
                    filters.push(`(${orFilters.join(" OR ")})`);
                } else {
                    filters.push(valueFilter);
                }
            } else if (operator === "in") {
                if (!Array.isArray(constraint[2])) {
                    throw new HttpsError("invalid-argument", "Filter \"in\" operator requires an array value");
                }
                const filter: string[] = [];
                constraint[2].forEach((value: unknown) => {
                    const sanitizedValue = sanitizeAlgoliaFilterValue(value);
                    if (typeof value === "string") {
                        filter.push(`${sanitizedFieldName}:"${sanitizedValue}"`);
                    } else {
                        filter.push(`${sanitizedFieldName}:${sanitizedValue}`);
                    }
                });
                filters.push(`(${filter.join(" OR ")})`);
            }
        });
    }

    hasAttributeRestrictions
        .filter((restriction) => restriction.type === "Record_Owner")
        .forEach(() => filters.push(`Created_By:${user}`));

    hasAttributeRestrictions
        .filter((restriction) => restriction.type === "Record_User")
        .forEach((restriction) => {
            if ("collectionField" in restriction) {
                const field = getField(fields, restriction.collectionField);
                filters.push(`${field.name}_Array:"${permissions.Doc_ID}"`);
            }
        });

    hasAttributeRestrictions
        .filter((restriction) => restriction.type === "Record_Property")
        .forEach((restriction) => {
            if ("propertyField" in restriction) {
                const role = restriction.roles.find((role) => role.role === permissions.Role);
                if (!role) throw new Error("PERMISSION_DENIED");
                const propertyField = getField(fields, restriction.propertyField);
                if (propertyField.type === "Array") {
                    const filter: string[] = [];
                    role.values?.forEach((value) => {
                        filter.push(`${propertyField.name}:"${value}"`);
                    });
                    filters.push(`(${filter.join(" OR ")})`);
                } else {
                    const filter: string[] = [];
                    role.values?.forEach((value) => {
                        filter.push(`${propertyField.name}:${value}`);
                    });
                    filters.push(`(${filter.join(" OR ")})`);
                }
            }
        });

    const client = algoliasearch(process.env.STOKER_ALGOLIA_ID, algoliaAdminKey.value());
    const searchResults = await client.searchSingleIndex({
        indexName: collection,
        searchParams: {
            query,
            hitsPerPage: clampedHitsPerPage,
            filters: filters.join(" AND "),
            restrictSearchableAttributes: searchableAttributes,
            attributesToRetrieve: ["objectID"],
            attributesToHighlight: [],
        },
    });

    return searchResults.hits.map((hit) => hit.objectID);
};
