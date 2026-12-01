import {
    CollectionCustomization,
    CollectionField,
    MapFieldEntry,
    MapSubField,
    StokerRecord,
} from "@stoker-platform/types"
import { getFieldCustomization } from "../getFieldCustomization.js"
import { tryFunction } from "../getConfigValue.js"

type FormOperation = "create" | "update" | "update-many"

export const isMapSubField = (entry: MapFieldEntry): entry is MapSubField => "type" in entry && "name" in entry

export const getMapSubFieldCustomization = (subField: MapSubField): CollectionCustomization => ({ fields: [subField] })

export const hasMapSubFields = (field: CollectionField, customization: CollectionCustomization) =>
    field.type === "Map" && !!getFieldCustomization(field, customization)?.fields

export const getMapFieldEntries = (
    field: CollectionField,
    customization: CollectionCustomization,
    record?: Partial<StokerRecord>,
    operation?: FormOperation,
): MapFieldEntry[] | undefined => {
    if (field.type !== "Map") return undefined
    const fields = getFieldCustomization(field, customization)?.fields
    if (!fields) return undefined
    const entries = typeof fields === "function" ? fields(record as StokerRecord) : fields
    return entries.filter((entry) => {
        if (isMapSubField(entry)) {
            return tryFunction(entry.admin?.condition?.form, [operation, record]) !== false
        }
        return !entry.condition || !operation || entry.condition(operation, record as StokerRecord)
    })
}

export const getMapSubFields = (
    field: CollectionField,
    customization: CollectionCustomization,
    record?: Partial<StokerRecord>,
    operation?: FormOperation,
): MapSubField[] | undefined => getMapFieldEntries(field, customization, record, operation)?.filter(isMapSubField)
