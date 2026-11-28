import { CollectionCustomization, CollectionSchema, InputTimestamp, StokerRecord } from "@stoker-platform/types"
import { getFieldCustomization } from "../getFieldCustomization.js"
import { tryFunction } from "../getConfigValue.js"

export const addSignatureFields = (
    collection: CollectionSchema,
    customization: CollectionCustomization,
    data: Partial<StokerRecord>,
    userId: string,
    serverTimestamp: InputTimestamp,
) => {
    for (const field of collection.fields) {
        if (field.type !== "Map") continue
        const fieldCustomization = getFieldCustomization(field, customization)
        if (!tryFunction(fieldCustomization?.admin?.signature)) continue
        const value = data[field.name]
        if (!value || typeof value !== "object" || typeof value.Signature !== "string") continue
        data[field.name] = {
            Signature: value.Signature,
            Signed_At: serverTimestamp,
            Signed_By: userId || "System",
        }
    }
    return data
}
