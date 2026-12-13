import {
    StringField as StringFieldType,
    NumberField as NumberFieldType,
    ArrayField as ArrayFieldType,
    RelationField as RelationFieldType,
    CollectionField,
    CollectionMeta,
    CollectionSchema,
    StokerCollection,
    StokerRecord,
    UserData,
    StokerRelation,
    StokerRelationObject,
    AccessOperations,
    StokerPermissions,
    CollectionPermissions,
    Convert,
    LocationFieldAdmin,
    CustomField,
    FormButton,
    FormFieldIcon,
    StorageItem,
    FormList,
    SystemField,
    MapSubField,
} from "@stoker-platform/types"
import {
    getCachedConfigValue,
    tryPromise,
    getFieldCustomization,
    isRelationField,
    runHooks,
    systemFields,
    tryFunction,
    getInputSchema,
    getMapFieldEntries,
    getMapSubFieldCustomization,
    getMapSubFieldErrors,
    getMapSubFields,
    hasMapSubFields,
    isMapSubField,
    getField,
    privateFieldAccess,
    restrictCreateAccess,
    restrictUpdateAccess,
    collectionAccess,
    getEntityRestrictions,
    validateStorageName,
} from "@stoker-platform/utils"
import {
    addRecord,
    deleteRecord,
    getCollectionConfigModule,
    getCurrentUser,
    getCurrentUserPermissions,
    getOne,
    updateRecord,
    deserializeTimestamps,
    getGlobalConfigModule,
    getSchema,
    getLoadingState,
    getSome,
    keepTimezone,
    getTimezone,
    removeTimezone,
    serializeTimestamps,
    getFiles,
    getTenant,
    getStokerFirestore,
} from "@stoker-platform/web-client"
import {
    createElement,
    forwardRef,
    memo,
    startTransition,
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from "react"
import { useNavigate, useParams } from "react-router"
import isEqual from "lodash/isEqual.js"
import cloneDeep from "lodash/cloneDeep.js"
import { removeEmptyStrings } from "./utils/removeEmptyStrings"
import { useGlobalLoading } from "./providers/LoadingProvider"
import {
    deleteField,
    FieldValue,
    doc,
    collection as dbCollection,
    Timestamp,
    QueryConstraint,
    where,
    onSnapshot,
    Unsubscribe,
    WhereFilterOp,
} from "firebase/firestore"
import { runViewTransition } from "./utils/runViewTransition"
import { isOfflineDisabled as isOfflineDisabledSync } from "./utils/isOfflineDisabled"
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "./components/ui/alert-dialog"
import { Button } from "./components/ui/button"
import { useToast } from "./hooks/use-toast"
import { isServerCreate, isServerDelete, isServerUpdate } from "./utils/isServerWrite"
import { LoadingSpinner } from "./components/ui/loading-spinner"
import { useOptimistic } from "./providers/OptimisticProvider"
import { serverReadOnly } from "./utils/serverReadOnly"
import { Helmet } from "react-helmet"
import { ControllerRenderProps, FieldValues, useForm, UseFormReturn } from "react-hook-form"
import { z } from "zod"
import { zodResolver } from "@hookform/resolvers/zod"
import { Form, FormControl, FormLabel, FormField, FormItem, FormMessage, FormDescription } from "./components/ui/form"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./components/ui/dropdown-menu"
import { Input } from "./components/ui/input"
import { Checkbox } from "./components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./components/ui/select"
import { Calendar } from "./components/ui/calendar"
import {
    Check,
    ChevronDownIcon,
    ChevronsUpDown,
    XCircle,
    X,
    ChevronDown,
    FileIcon,
    Trash2,
    ChevronLeftIcon,
    ChevronRightIcon,
    Folder,
    Plus,
} from "lucide-react"
import { LocationPicker } from "./LocationPicker"
import { Textarea } from "./components/ui/textarea"
import { DateTime } from "luxon"
import { useGoToRecord } from "./utils/goToRecord"
import { preloadCacheEnabled } from "./utils/preloadCacheEnabled"
import { Popover, PopoverContent, PopoverTrigger } from "./components/ui/popover"
import { Sheet, SheetContent, SheetTrigger } from "./components/ui/sheet"
import { useIsMobile } from "./hooks/use-mobile"
import { useKeyboardOffset } from "./hooks/use-keyboard-offset"
import { getFilterDisjunctions } from "./utils/getFilterDisjunctions"
import { performFullTextSearch } from "./utils/performFullTextSearch"
import { localFullTextSearch } from "./utils/localFullTextSearch"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "./components/ui/command"
import { cn } from "./lib/utils"
import { getRelationFields } from "./utils/getRelationFields"
import { getDraftStorageKeys, removeDraft } from "./utils/draftStorage"
import { Label } from "./components/ui/label"
import { PermissionPicker } from "./PermissionPicker"
import { Switch } from "./components/ui/switch"
import { Slider } from "./components/ui/slider"
import { RadioGroup, RadioGroupItem } from "./components/ui/radio-group"
import { getFormattedFieldValue } from "./utils/getFormattedFieldValue"
import { getSafeUrl } from "./utils/isSafeUrl"
import { CopyImageOverlay } from "./utils/copyImageOverlay"
import { useConnection } from "./providers/ConnectionProvider"
import {
    createRecordClassName,
    MAX_MODAL_DEPTH,
    ModalDepthContext,
    useCreate,
    useModalDepth,
} from "./providers/CreateProvider"
import { getAuth } from "firebase/auth"
import Quill, { Delta, type Op } from "quill"
import QuillTableBetter from "quill-table-better"
import "quill/dist/quill.core.css"
import "quill/dist/quill.snow.css"
import "quill-table-better/dist/quill-table-better.css"
import { Breadcrumbs } from "./Breadcrumbs"
import { FilePermissionsDialog, FilePermissions } from "./FilePermissions"
import { getStorage, ref, uploadBytesResumable, getDownloadURL } from "firebase/storage"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "./components/ui/dialog"
import { FiltersProvider } from "./providers/FiltersProvider"
import Collection from "./Collection"
import { Separator } from "./components/ui/separator"
import { sortList } from "./utils/sortList"
import MonthPicker from "./components/ui/month-picker"
import { SignatureImage, SignaturePad } from "./SignaturePad"

const useSchema = (includeComputedFields?: boolean) =>
    useMemo(() => getSchema(includeComputedFields), [includeComputedFields])
const useCollectionConfigModule = (collection: StokerCollection) =>
    useMemo(() => getCollectionConfigModule(collection), [collection])

interface FormLabelWithIconProps {
    collection: CollectionSchema
    label?: string
    field: CollectionField
    operation: "create" | "update" | "update-many"
    icon?: FormFieldIcon
    className?: string
    form: UseFormReturn
    prevState?: Partial<StokerRecord>
    readOnly?: boolean
    subField?: MapSubField
}

const FormLabelWithIcon = ({
    collection,
    label,
    field,
    operation,
    icon,
    className,
    form,
    prevState,
    readOnly,
    subField,
}: FormLabelWithIconProps) => {
    const customization = useCollectionConfigModule(collection.labels.collection)
    const fieldCustomization = subField ?? getFieldCustomization(field, customization)

    const displayLabel = label || field.name

    let isRequired = field.required && operation !== "update-many" && !readOnly
    if (
        !isRequired &&
        !readOnly &&
        fieldCustomization.admin?.overrideFormRequiredValidation &&
        operation !== "update-many"
    ) {
        isRequired = !!tryFunction(fieldCustomization.admin.overrideFormRequiredValidation, [
            operation,
            form.getValues(),
            prevState,
        ])
    }

    if (!icon) {
        return (
            <FormLabel className={cn("text-primary", className)}>
                {displayLabel}
                {isRequired ? "*" : ""}
            </FormLabel>
        )
    }

    const IconComponent = icon.component as React.FC<{ className?: string }>
    return (
        <FormLabel className={cn("text-primary flex items-center gap-2", className)}>
            <IconComponent className={icon.className} />
            {displayLabel}
            {isRequired ? "*" : ""}
        </FormLabel>
    )
}

const getTabId = () => {
    let tabId = sessionStorage.getItem("stoker-tab-id")
    if (!tabId) {
        tabId = `tab-${crypto.randomUUID()}`
        sessionStorage.setItem("stoker-tab-id", tabId)
    }
    return tabId
}

interface FormProps {
    collection: CollectionSchema
    operation: "create" | "update" | "update-many"
    path: string[]
    isLoading?: React.RefObject<boolean>
    record?: StokerRecord
    draft?: boolean
    draftKey?: string
    onSuccess?: (record?: StokerRecord) => void
    onCommit?: (record: StokerRecord) => void
    onSaveRecord?: () => void
    rowSelection?: StokerRecord[]
    fromRelationList?: string
    fromCalendar?: boolean
    parentCollection?: string
    parentRecord?: StokerRecord
}

interface FieldProps {
    operation: "create" | "update" | "update-many"
    form: UseFormReturn
    collection: CollectionSchema
    field: CollectionField
    setIsFormReady: React.Dispatch<React.SetStateAction<number>>
    setFieldsInitialized: React.Dispatch<React.SetStateAction<number>>
    formResetKey?: number
    record?: StokerRecord
    path?: string[]
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    value?: any
    label?: string
    description?: string
    readOnly?: boolean
    isUpdateDisabled?: boolean
    isDisabled?: boolean
    icon?: FormFieldIcon
    isUploading?: Record<string, boolean>
    setIsUploading?: React.Dispatch<React.SetStateAction<Record<string, boolean>>>
    enqueueImageForCreate?: (fieldName: string, file: File) => void
    uploadImageForUpdate?: (fieldName: string, file: File) => Promise<void>
    prevState?: Partial<StokerRecord>
    subField?: MapSubField
}

interface CustomFieldProps {
    operation: "create" | "update" | "update-many"
    form: UseFormReturn<FieldValues>
    collection: CollectionSchema
    record?: StokerRecord
    isDisabled?: boolean
    isUpdateDisabled?: boolean
    formResetKey?: number
}

const RecordFormField = (props: FieldProps) => {
    const {
        form,
        collection,
        field,
        operation,
        record,
        isDisabled,
        isUpdateDisabled,
        setIsFormReady,
        setFieldsInitialized,
        formResetKey,
        enqueueImageForCreate,
        uploadImageForUpdate,
    } = props
    const schema = useSchema()
    const [connectionStatus] = useConnection()
    const customizationFile = useCollectionConfigModule(collection.labels.collection)
    const customization = getFieldCustomization(field, customizationFile)
    const admin = customization.admin
    const permissions = getCurrentUserPermissions()
    const userClaims = getCurrentUser()?.token.claims ?? {}
    if (!permissions?.Role) throw new Error("PERMISSION_DENIED")

    const getFormRecord = () =>
        ({
            ...(form.getValues() as StokerRecord),
            id: record?.id,
            ...(collection.auth && record?.User_ID ? { User_ID: record.User_ID } : {}),
        }) as StokerRecord

    const [label, setLabel] = useState("")
    const [condition, setCondition] = useState(
        () => tryFunction(admin?.condition?.form, [operation, getFormRecord()]) !== false,
    )
    const [readOnly, setReadOnly] = useState(false)
    const [description, setDescription] = useState("")
    const descriptionRequest = useRef(0)
    const [isTextarea, setIsTextarea] = useState(false)
    const [isSwitch, setIsSwitch] = useState(false)
    const [isTime, setIsTime] = useState(false)
    const [isMonth, setIsMonth] = useState(false)
    const [isSlider, setIsSlider] = useState(false)
    const [isRichText, setIsRichText] = useState(false)
    const [isSignature, setIsSignature] = useState(false)
    const [isLocation, setIsLocation] = useState<LocationFieldAdmin | undefined>(undefined)
    const [isImage, setIsImage] = useState(false)
    const [isRadio, setIsRadio] = useState(false)
    const [isButtonGroup, setIsButtonGroup] = useState(false)
    const [icon, setIcon] = useState<FormFieldIcon | undefined>(undefined)

    useEffect(() => {
        const initialize = async () => {
            const [
                label,
                description,
                descriptionCondition,
                textarea,
                isSwitch,
                isTime,
                isMonth,
                isSlider,
                isRichText,
                isSignature,
                image,
                isLocation,
                isRadio,
                isButtonGroup,
                icon,
            ] = await Promise.all([
                tryFunction(admin?.label, [getFormRecord()]),
                tryPromise(admin?.description?.message, [getFormRecord()]),
                tryPromise(admin?.description?.condition, [getFormRecord()]),
                tryPromise(admin?.textarea),
                tryPromise(admin?.switch),
                tryPromise(admin?.time),
                tryPromise(admin?.month),
                tryPromise(admin?.slider),
                tryPromise(admin?.richText),
                tryPromise(admin?.signature),
                tryPromise(admin?.image),
                tryPromise(admin?.location),
                tryPromise(admin?.radio),
                tryPromise(admin?.buttonGroup),
                tryPromise(admin?.icon),
            ])

            setLabel(label || field.name)
            if (!(admin?.description?.condition && !descriptionCondition)) {
                setDescription(description)
            }
            setIsTextarea(!!textarea)
            setIsSwitch(!!isSwitch)
            setIsTime(!!isTime)
            setIsMonth(!!isMonth)
            setIsSlider(!!isSlider)
            setIsRichText(!!isRichText)
            setIsSignature(!!isSignature)
            setIsImage(!!image)
            setIsLocation(isLocation)
            setIsRadio(!!isRadio)
            setIsButtonGroup(!!isButtonGroup)
            setIcon(icon)
            // Prevent button and rich text editor from flickering
            const initialReadOnly = tryFunction(admin?.readOnly, [operation, record])
            setReadOnly(!!initialReadOnly)
            setFieldsInitialized((prevState) => prevState + 1)
            setTimeout(() => {
                setIsFormReady((prevState) => prevState + 1)
            }, 100)
        }
        initialize()
    }, [])

    useEffect(() => {
        const values = getFormRecord()
        if (typeof admin?.label === "function") {
            const label = admin.label(values) || field.name
            setLabel((prevLabel) => (prevLabel ? label : prevLabel))
        }
        if (typeof admin?.description?.message === "function" || typeof admin?.description?.condition === "function") {
            const request = ++descriptionRequest.current
            Promise.all([
                tryPromise(admin.description.message, [values]),
                tryPromise(admin.description.condition, [values]),
            ]).then(([description, descriptionCondition]) => {
                if (request !== descriptionRequest.current) return
                setDescription(admin.description?.condition && !descriptionCondition ? "" : description)
            })
        }
        const condition = tryFunction(admin?.condition?.form, [operation, values])
        if (condition === false) {
            setCondition(false)
            return
        }
        const readOnly = tryFunction(admin?.readOnly, [operation, values])
        setReadOnly(!!readOnly)
        setCondition(true)
        setTimeout(() => {
            const readOnly = tryFunction(admin?.readOnly, [operation, getFormRecord()])
            setReadOnly(!!readOnly)
        }, 0)
    }, [form.watch()])

    const hasUpdateAccess = useMemo(() => {
        return collectionAccess(
            "Update",
            permissions?.collections?.[collection.labels.collection] as CollectionPermissions,
        )
    }, [collection, permissions])

    const hasSubFields = !isRichText && !isSignature && hasMapSubFields(field, customizationFile)

    if (field.type === "Map" && !isRichText && !isSignature && !hasSubFields) return null

    if (!label || !condition || (collection.auth && field.name === "User_ID")) {
        return null
    }

    if (operation === "create" && !restrictCreateAccess(field, permissions, collection.labels.collection, userClaims)) {
        return null
    }

    if (operation === "create" && customization.custom?.initialValue !== undefined) {
        return null
    }

    if (operation === "update-many") {
        if ("unique" in field && field.unique) return null
        if (isSignature) return null
        if (customization?.admin && "readOnly" in customization.admin) return null
        if (
            "restrictUpdate" in field &&
            !restrictUpdateAccess(field, permissions, collection.labels.collection, userClaims)
        )
            return null

        if (collection.auth && field.name === "Role") return null
        if (connectionStatus === "offline" && collection.auth) return null

        if (!hasUpdateAccess) return null
        if (isUpdateDisabled) return null
    }

    const isReadOnly =
        (readOnly && !isRelationField(field)) ||
        (operation === "update" &&
            (!restrictUpdateAccess(field, permissions, collection.labels.collection, userClaims) ||
                (collection.auth && field.name === "Role" && record?.User_ID) ||
                !hasUpdateAccess ||
                isUpdateDisabled))

    if (hasSubFields) {
        if (operation === "update-many") return null
        return <MapSubFields {...props} readOnly={isReadOnly} />
    }

    if (isReadOnly && !isRichText && !isLocation) {
        if (field.type === "Computed" && tryFunction(customization.admin?.asRichText)) {
            return (
                <MapField
                    {...props}
                    label={label}
                    description={description}
                    isRichText={true}
                    readOnly={true}
                    icon={icon}
                />
            )
        }
        return <ComputedField {...props} label={label} description={description} icon={icon} />
    }

    switch (field.type) {
        case "String":
            if (isImage) {
                return (
                    <ImageField
                        {...props}
                        label={label}
                        description={description}
                        isDisabled={isDisabled}
                        icon={icon}
                        enqueueImageForCreate={enqueueImageForCreate}
                        uploadImageForUpdate={uploadImageForUpdate}
                        record={record}
                    />
                )
            }
            return (
                <StringField
                    {...props}
                    label={label}
                    description={description}
                    isTextarea={isTextarea}
                    isDisabled={isDisabled}
                    isRadio={isRadio}
                    isButtonGroup={isButtonGroup}
                    isTime={isTime}
                    icon={icon}
                />
            )
        case "Boolean":
            return (
                <BooleanField
                    {...props}
                    label={label}
                    description={description}
                    isSwitch={isSwitch}
                    isDisabled={isDisabled}
                    icon={icon}
                />
            )
        case "Number":
            return (
                <NumberField
                    {...props}
                    label={label}
                    description={description}
                    isDisabled={isDisabled}
                    isSlider={isSlider}
                    icon={icon}
                />
            )
        case "Timestamp":
            return (
                <TimestampField
                    {...props}
                    label={label}
                    description={description}
                    isDisabled={isDisabled}
                    isTime={isTime}
                    isMonth={isMonth}
                    icon={icon}
                />
            )
        case "Array":
            return (
                <ArrayField
                    {...props}
                    label={label}
                    description={description}
                    isDisabled={isDisabled}
                    isLocation={isLocation}
                    readOnly={isReadOnly}
                    icon={icon}
                />
            )
        case "Map":
            return (
                <MapField
                    {...props}
                    label={label}
                    description={description}
                    isDisabled={isDisabled}
                    isRichText={isRichText}
                    isSignature={isSignature}
                    readOnly={isReadOnly}
                    icon={icon}
                />
            )
        case "Computed":
            if (field.type === "Computed" && tryFunction(customization.admin?.asRichText)) {
                return (
                    <MapField
                        {...props}
                        label={label}
                        description={description}
                        isRichText={true}
                        readOnly={true}
                        icon={icon}
                    />
                )
            }
            return <ComputedField {...props} label={label} description={description} icon={icon} />
        default:
            if (isRelationField(field) && schema.collections[field.collection]) {
                return (
                    <RelationField
                        {...props}
                        label={label}
                        description={description}
                        isDisabled={isDisabled}
                        formResetKey={formResetKey}
                        readOnly={readOnly}
                        icon={icon}
                    />
                )
            }
            return null
    }
}

function StringField({
    collection,
    record,
    operation,
    label,
    description,
    field,
    form,
    isTextarea,
    isDisabled,
    isRadio,
    isButtonGroup,
    isTime,
    icon,
    prevState,
    subField,
}: FieldProps & { isTextarea?: boolean; isRadio?: boolean; isButtonGroup?: boolean; isTime?: boolean }) {
    const customization = useCollectionConfigModule(collection.labels.collection)
    const fieldCustomization = subField ?? getFieldCustomization(field, customization)
    if ((field as StringFieldType).values) {
        if (isRadio) {
            return (
                <FormField
                    control={form.control}
                    name={field.name}
                    defaultValue={
                        operation !== "update-many" &&
                        field.required &&
                        (form.getValues(field.name) === undefined ||
                            form.getValues(field.name) === null ||
                            form.getValues(field.name) === "")
                            ? (field as StringFieldType).values?.[0]
                            : undefined
                    }
                    render={({ field: formField }) => (
                        <FormItem>
                            <FormLabelWithIcon
                                collection={collection}
                                label={label}
                                field={field}
                                subField={subField}
                                operation={operation}
                                icon={icon}
                                form={form}
                                prevState={prevState}
                            />
                            <FormControl>
                                <RadioGroup
                                    onValueChange={formField.onChange}
                                    value={formField.value ?? ""}
                                    disabled={isDisabled}
                                    className="pt-2"
                                >
                                    {(field as StringFieldType).values
                                        ?.filter(
                                            (option) =>
                                                !fieldCustomization.admin?.filterValues ||
                                                fieldCustomization.admin?.filterValues?.(
                                                    option,
                                                    collection,
                                                    record || (form.getValues() as StokerRecord),
                                                ),
                                        )
                                        .map((option) => (
                                            <div key={option} className="flex items-center space-x-2">
                                                <RadioGroupItem value={option} id={`${field.name}-${option}`} />
                                                <Label
                                                    htmlFor={`${field.name}-${option}`}
                                                    className="font-normal cursor-pointer"
                                                >
                                                    {option}
                                                </Label>
                                            </div>
                                        ))}
                                </RadioGroup>
                            </FormControl>
                            {description && <FormDescription>{description}</FormDescription>}
                            <FormMessage className="bg-destructive p-4 rounded-md text-background dark:text-primary" />
                        </FormItem>
                    )}
                />
            )
        }
        if (isButtonGroup) {
            return (
                <FormField
                    control={form.control}
                    name={field.name}
                    defaultValue={
                        operation !== "update-many" &&
                        field.required &&
                        (form.getValues(field.name) === undefined ||
                            form.getValues(field.name) === null ||
                            form.getValues(field.name) === "")
                            ? (field as StringFieldType).values?.[0]
                            : undefined
                    }
                    render={({ field: formField }) => (
                        <FormItem>
                            <FormLabelWithIcon
                                collection={collection}
                                label={label}
                                field={field}
                                subField={subField}
                                operation={operation}
                                icon={icon}
                                form={form}
                                prevState={prevState}
                            />
                            <FormControl>
                                <div className="mt-2 flex flex-row gap-2 max-w-[750px] flex-wrap">
                                    {(field as StringFieldType).values
                                        ?.filter(
                                            (option) =>
                                                !fieldCustomization.admin?.filterValues ||
                                                fieldCustomization.admin?.filterValues?.(
                                                    option,
                                                    collection,
                                                    record || (form.getValues() as StokerRecord),
                                                ),
                                        )
                                        .map((option) => {
                                            return (
                                                <Button
                                                    key={option}
                                                    type="button"
                                                    onClick={() => formField.onChange(option)}
                                                    aria-pressed={formField.value === option}
                                                    // eslint-disable-next-line security/detect-object-injection
                                                    variant={formField.value === option ? "default" : "outline"}
                                                    className="disabled:opacity-100 transition-none"
                                                >
                                                    {option}
                                                </Button>
                                            )
                                        })}
                                </div>
                            </FormControl>
                            {description && <FormDescription>{description}</FormDescription>}
                            <FormMessage className="bg-destructive p-4 rounded-md text-background dark:text-primary" />
                        </FormItem>
                    )}
                />
            )
        }
        return (
            <FormField
                control={form.control}
                name={field.name}
                defaultValue={
                    operation !== "update-many" &&
                    field.required &&
                    (form.getValues(field.name) === undefined ||
                        form.getValues(field.name) === null ||
                        form.getValues(field.name) === "")
                        ? (field as StringFieldType).values?.[0]
                        : undefined
                }
                render={({ field: formField }) => (
                    <FormItem>
                        <FormLabelWithIcon
                            collection={collection}
                            label={label}
                            field={field}
                            subField={subField}
                            operation={operation}
                            icon={icon}
                            form={form}
                            prevState={prevState}
                        />
                        <FormControl>
                            <Select
                                onValueChange={formField.onChange}
                                value={formField.value ?? ""}
                                disabled={isDisabled}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder={`Select ${label?.toLowerCase()}...`} />
                                </SelectTrigger>
                                <SelectContent>
                                    {(field as StringFieldType).values
                                        ?.filter(
                                            (option) =>
                                                !fieldCustomization.admin?.filterValues ||
                                                fieldCustomization.admin?.filterValues?.(
                                                    option,
                                                    collection,
                                                    record || (form.getValues() as StokerRecord),
                                                ),
                                        )
                                        .map((option) => (
                                            <SelectItem key={option} value={option}>
                                                {option}
                                            </SelectItem>
                                        ))}
                                </SelectContent>
                            </Select>
                        </FormControl>
                        {description && <FormDescription>{description}</FormDescription>}
                        <FormMessage className="bg-destructive p-4 rounded-md text-background dark:text-primary" />
                    </FormItem>
                )}
            />
        )
    }
    return (
        <FormField
            control={form.control}
            name={field.name}
            render={({ field: formField }) => (
                <FormItem>
                    <FormLabelWithIcon
                        collection={collection}
                        label={label}
                        field={field}
                        subField={subField}
                        operation={operation}
                        icon={icon}
                        form={form}
                        prevState={prevState}
                    />
                    <FormControl>
                        {isTextarea ? (
                            <Textarea
                                {...formField}
                                ref={(textarea) => {
                                    if (textarea) {
                                        textarea.style.height = "0px"
                                        textarea.style.height = textarea.scrollHeight + 10 + "px"
                                    }
                                }}
                                disabled={isDisabled}
                            />
                        ) : isTime ? (
                            <Input
                                {...formField}
                                type="time"
                                step="60"
                                disabled={isDisabled}
                                value={formField.value || ""}
                                className="bg-background appearance-none [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-calendar-picker-indicator]:appearance-none"
                            />
                        ) : (
                            <Input {...formField} disabled={isDisabled} />
                        )}
                    </FormControl>
                    {description && <FormDescription>{description}</FormDescription>}
                    <FormMessage className="bg-destructive p-4 rounded-md text-background dark:text-primary" />
                </FormItem>
            )}
        />
    )
}

function ImageField({
    collection,
    record,
    operation,
    label,
    description,
    field,
    form,
    isDisabled,
    icon,
    isUploading,
    setIsUploading,
    enqueueImageForCreate,
    uploadImageForUpdate,
    prevState,
}: FieldProps) {
    const [showFileDialog, setShowFileDialog] = useState(false)
    const [fileItems, setFileItems] = useState<StorageItem[]>([])
    const [currentPath, setCurrentPath] = useState("")
    const [loadingFiles, setLoadingFiles] = useState(false)
    const objectUrlRef = useRef<string | null>(null)

    const revokeObjectUrl = useCallback(() => {
        if (objectUrlRef.current) {
            URL.revokeObjectURL(objectUrlRef.current)
            objectUrlRef.current = null
        }
    }, [])

    useEffect(() => {
        return () => {
            revokeObjectUrl()
        }
    }, [])

    const loadFiles = useCallback(
        async (path: string) => {
            if (!record) return
            setLoadingFiles(true)
            try {
                const items = await getFiles(path, record)
                const filtered = items.filter((item) => item.isFolder || /\.(png|jpe?g|gif|webp|svg)$/i.test(item.name))
                setFileItems(filtered)
                setCurrentPath(path)
            } finally {
                setLoadingFiles(false)
            }
        },
        [record],
    )

    const handleOpenFileDialog = useCallback(() => {
        if (!record) return
        setShowFileDialog(true)
        loadFiles("")
    }, [record, loadFiles])

    const goUp = useCallback(() => {
        if (!currentPath) return
        const parts = currentPath.split("/").filter(Boolean)
        parts.pop()
        loadFiles(parts.join("/"))
    }, [currentPath, loadFiles])

    const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const files = event.target.files
        if (!files || files.length === 0) return
        const file = files[0]
        if (operation === "create") {
            if (!enqueueImageForCreate) return
            enqueueImageForCreate(field.name, file)
            revokeObjectUrl()
            setTimeout(() => {
                const objectUrl = URL.createObjectURL(file)
                objectUrlRef.current = objectUrl
                form.setValue(field.name, objectUrl, { shouldDirty: true })
            }, 250)
        } else {
            if (!uploadImageForUpdate || !setIsUploading) return
            setIsUploading((prev) => ({ ...prev, [field.name]: true }))
            await uploadImageForUpdate(field.name, file)
            setIsUploading((prev) => ({ ...prev, [field.name]: false }))
        }
        event.target.value = ""
    }

    const handleSelectExisting = useCallback(
        async (item: StorageItem) => {
            const storage = getStorage()
            revokeObjectUrl()
            const url = await getDownloadURL(ref(storage, item.fullPath))
            form.setValue(field.name, url, { shouldDirty: true })
            setShowFileDialog(false)
        },
        [form, field],
    )

    const [imageLoaded, setImageLoaded] = useState(false)

    return (
        <FormField
            control={form.control}
            name={field.name}
            render={({ field: formField }) => (
                <FormItem>
                    <FormLabelWithIcon
                        collection={collection}
                        label={label}
                        field={field}
                        operation={operation}
                        icon={icon}
                        form={form}
                        prevState={prevState}
                    />
                    <FormControl>
                        <div className="flex flex-col gap-2">
                            {formField.value && typeof formField.value === "string" && (
                                <CopyImageOverlay
                                    src={formField.value}
                                    className={cn(
                                        isDisabled || (formField.value && !imageLoaded) ? "h-[300px]" : "max-h-[300px]",
                                        "max-w-full w-fit",
                                    )}
                                >
                                    <img
                                        src={getSafeUrl(formField.value)}
                                        alt={label || field.name}
                                        className="max-h-[300px] max-w-full object-contain rounded ease-in-out duration-300"
                                        onLoad={() => setImageLoaded(true)}
                                        onError={() => setImageLoaded(false)}
                                    />
                                </CopyImageOverlay>
                            )}
                            <input
                                type="file"
                                accept="image/*"
                                onChange={handleFileChange}
                                disabled={isDisabled || isUploading?.[field.name]}
                                className="block text-[0px] file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/20 cursor-pointer"
                            />
                            {operation === "update" && record && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={handleOpenFileDialog}
                                    disabled={isDisabled || isUploading?.[field.name]}
                                    className="w-fit"
                                >
                                    Choose existing
                                </Button>
                            )}
                            {isUploading?.[field.name] && <LoadingSpinner size={7} />}
                        </div>
                    </FormControl>
                    {description && <FormDescription>{description}</FormDescription>}
                    <FormMessage className="bg-destructive p-4 rounded-md text-background dark:text-primary" />
                    <Dialog open={showFileDialog} onOpenChange={setShowFileDialog}>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>Select existing image</DialogTitle>
                                <DialogDescription className="hidden">
                                    Choose an image already uploaded for this record.
                                </DialogDescription>
                            </DialogHeader>
                            {currentPath && (
                                <div className="flex items-center gap-2 mb-2">
                                    <Button type="button" variant="outline" onClick={goUp} disabled={loadingFiles}>
                                        <ChevronLeftIcon className="w-4 h-4" />
                                    </Button>
                                    <div className="text-sm text-muted-foreground truncate">{currentPath || "/"}</div>
                                </div>
                            )}
                            <div className="max-h-[300px] overflow-auto">
                                {loadingFiles ? (
                                    <div className="flex justify-center py-6">
                                        <LoadingSpinner size={7} />
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 gap-2">
                                        {fileItems.map((item) => (
                                            <div
                                                key={item.fullPath}
                                                className="flex items-center justify-between gap-2 border rounded px-3 py-2"
                                            >
                                                <div className="flex items-center gap-2">
                                                    {item.isFolder ? (
                                                        <Folder className="w-4 h-4" />
                                                    ) : (
                                                        <FileIcon className="w-4 h-4" />
                                                    )}
                                                    <span className="text-sm">{item.name}</span>
                                                </div>
                                                {item.isFolder ? (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="ghost"
                                                        onClick={() =>
                                                            loadFiles(
                                                                currentPath ? `${currentPath}/${item.name}` : item.name,
                                                            )
                                                        }
                                                        disabled={loadingFiles}
                                                    >
                                                        Open
                                                    </Button>
                                                ) : (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        onClick={() => handleSelectExisting(item)}
                                                        disabled={loadingFiles}
                                                    >
                                                        Select
                                                    </Button>
                                                )}
                                            </div>
                                        ))}
                                        {fileItems.length === 0 && (
                                            <div className="text-sm text-muted-foreground px-1">No files found</div>
                                        )}
                                    </div>
                                )}
                            </div>
                            <DialogFooter>
                                <Button type="button" variant="outline" onClick={() => setShowFileDialog(false)}>
                                    Close
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                </FormItem>
            )}
        />
    )
}

function NumberField({
    collection,
    record,
    operation,
    label,
    description,
    field,
    form,
    isDisabled,
    isSlider,
    icon,
    prevState,
    subField,
}: FieldProps & { isSlider?: boolean }) {
    const customization = useCollectionConfigModule(collection.labels.collection)
    if ("autoIncrement" in field && field.autoIncrement) {
        return null
    }
    const fieldCustomization = subField ?? getFieldCustomization(field, customization)
    if ((field as NumberFieldType).values) {
        return (
            <FormField
                control={form.control}
                name={field.name}
                defaultValue={
                    operation !== "update-many" &&
                    field.required &&
                    (form.getValues(field.name) === undefined ||
                        form.getValues(field.name) === null ||
                        form.getValues(field.name) === "")
                        ? (field as NumberFieldType).values?.[0]
                        : undefined
                }
                render={({ field: formField }) => (
                    <FormItem>
                        <FormLabelWithIcon
                            collection={collection}
                            label={label}
                            field={field}
                            subField={subField}
                            operation={operation}
                            icon={icon}
                            form={form}
                            prevState={prevState}
                        />
                        <FormControl>
                            <Select
                                onValueChange={(value) => formField.onChange(Number(value))}
                                value={formField.value?.toString() ?? ""}
                                disabled={isDisabled}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder={`Select ${label?.toLowerCase()}...`} />
                                </SelectTrigger>
                                <SelectContent>
                                    {(field as NumberFieldType).values
                                        ?.filter(
                                            (option) =>
                                                !fieldCustomization.admin?.filterValues ||
                                                fieldCustomization.admin?.filterValues?.(
                                                    option,
                                                    collection,
                                                    record || (form.getValues() as StokerRecord),
                                                ),
                                        )
                                        .map((option) => (
                                            <SelectItem key={option} value={option.toString()}>
                                                {option}
                                            </SelectItem>
                                        ))}
                                </SelectContent>
                            </Select>
                        </FormControl>
                        {description && <FormDescription>{description}</FormDescription>}
                        <FormMessage className="bg-destructive p-4 rounded-md text-background dark:text-primary" />
                    </FormItem>
                )}
            />
        )
    }
    if (isSlider) {
        const numberField = field as NumberFieldType
        const min = numberField.min ?? 0
        const max = numberField.max ?? 100
        const step = numberField.decimal ? Math.pow(10, -numberField.decimal) : 1

        return (
            <FormField
                control={form.control}
                name={field.name}
                render={({ field: formField }) => (
                    <FormItem>
                        <FormLabelWithIcon
                            collection={collection}
                            label={label}
                            field={field}
                            subField={subField}
                            operation={operation}
                            icon={icon}
                            form={form}
                            prevState={prevState}
                        />
                        <FormControl>
                            <div className="space-y-3">
                                <Slider
                                    min={min}
                                    max={max}
                                    step={step}
                                    value={[formField.value ?? min]}
                                    onValueChange={(value) => formField.onChange(value[0])}
                                    disabled={isDisabled}
                                    className="w-full bg-blue-500"
                                />
                                <div className="flex justify-between text-sm text-muted-foreground">
                                    <span>{min}</span>
                                    <span className="font-medium">{formField.value ?? min}</span>
                                    <span>{max}</span>
                                </div>
                            </div>
                        </FormControl>
                        {description && <FormDescription>{description}</FormDescription>}
                        <FormMessage className="bg-destructive p-4 rounded-md text-background dark:text-primary" />
                    </FormItem>
                )}
            />
        )
    }

    const numberField = field as NumberFieldType
    const step = numberField.decimal ? Math.pow(10, -numberField.decimal) : undefined
    const min = numberField.min
    const max = numberField.max

    return (
        <FormField
            control={form.control}
            name={field.name}
            render={({ field: formField }) => (
                <FormItem>
                    <FormLabelWithIcon
                        collection={collection}
                        label={label}
                        field={field}
                        subField={subField}
                        operation={operation}
                        icon={icon}
                        form={form}
                        prevState={prevState}
                    />
                    <FormControl>
                        <Input
                            type="number"
                            value={formField.value}
                            onChange={(e) => {
                                const value = e.target.value
                                formField.onChange(value === "" ? null : Number(value))
                            }}
                            step={step}
                            min={min}
                            max={max}
                            disabled={isDisabled}
                        />
                    </FormControl>
                    {description && <FormDescription>{description}</FormDescription>}
                    <FormMessage className="bg-destructive p-4 rounded-md text-background dark:text-primary" />
                </FormItem>
            )}
        />
    )
}

function BooleanField({
    collection,
    operation,
    label,
    description,
    field,
    form,
    isSwitch,
    isDisabled,
    icon,
    prevState,
    subField,
}: FieldProps & { isSwitch?: boolean }) {
    return (
        <FormField
            control={form.control}
            name={field.name}
            defaultValue={operation === "update-many" ? undefined : false}
            render={({ field: formField }) => {
                return (
                    <FormItem className="flex flex-row items-center gap-3">
                        <FormLabelWithIcon
                            collection={collection}
                            label={label}
                            field={field}
                            subField={subField}
                            operation={operation}
                            icon={icon}
                            className="text-sm font-normal relative bottom-1"
                            form={form}
                            prevState={prevState}
                        />
                        <FormControl>
                            {isSwitch ? (
                                <Switch
                                    checked={formField.value}
                                    onCheckedChange={(checked) => {
                                        formField.onChange(checked)
                                    }}
                                    disabled={isDisabled}
                                    className="data-[state=checked]:bg-blue-500 relative bottom-2"
                                />
                            ) : (
                                <Checkbox
                                    checked={formField.value}
                                    onCheckedChange={(checked) => {
                                        return checked ? formField.onChange(true) : formField.onChange(false)
                                    }}
                                    disabled={isDisabled}
                                    className="relative bottom-2"
                                />
                            )}
                        </FormControl>
                        {description && <FormDescription>{description}</FormDescription>}
                        <FormMessage className="bg-destructive p-4 rounded-md text-background dark:text-primary" />
                    </FormItem>
                )
            }}
        />
    )
}

function TimestampField({
    collection,
    operation,
    label,
    description,
    field,
    form,
    isDisabled,
    isTime,
    isMonth,
    icon,
    prevState,
    subField,
}: FieldProps & { isTime?: boolean; isMonth?: boolean }) {
    const [open, setOpen] = useState(false)
    const globalConfig = getGlobalConfigModule()
    const timezone = getTimezone()
    const dateFormat = tryFunction(globalConfig.admin?.dateFormat) || "D"

    const [month, setMonth] = useState<Date | undefined>(undefined)
    const timestamp: Timestamp | null = form.watch(field.name)
    useEffect(() => {
        if (timestamp) {
            const date = DateTime.fromJSDate(timestamp.toDate()).setZone(timezone)
            setMonth(keepTimezone(date.toJSDate(), timezone))
        }
    }, [timestamp, timezone])

    return (
        <FormField
            control={form.control}
            name={field.name}
            render={({ field: formField }) => {
                const currentValue = formField.value
                    ? DateTime.fromJSDate(formField.value.toDate()).setZone(timezone)
                    : undefined
                if (isMonth) {
                    return (
                        <FormItem>
                            <FormLabelWithIcon
                                collection={collection}
                                label={label}
                                field={field}
                                subField={subField}
                                operation={operation}
                                icon={icon}
                                form={form}
                                prevState={prevState}
                            />
                            <FormControl>
                                <div className="flex flex-col gap-2">
                                    <div className="flex w-fit flex-col gap-2 rounded-md border border-input">
                                        <MonthPicker
                                            currentMonth={
                                                currentValue
                                                    ? keepTimezone(currentValue.toJSDate(), timezone)
                                                    : keepTimezone(new Date(), timezone)
                                            }
                                            onMonthChange={(date: Date | undefined) => {
                                                if (!date) return
                                                const newDate = DateTime.fromJSDate(date).setZone(timezone)
                                                formField.onChange(Timestamp.fromDate(newDate.toJSDate()))
                                            }}
                                            disabled={isDisabled}
                                        />
                                    </div>
                                    {formField.value && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() => formField.onChange(null)}
                                            disabled={isDisabled}
                                            className="w-fit"
                                        >
                                            Clear
                                        </Button>
                                    )}
                                </div>
                            </FormControl>
                            {description && <FormDescription>{description}</FormDescription>}
                            <FormMessage className="bg-destructive p-4 rounded-md text-background dark:text-primary" />
                        </FormItem>
                    )
                } else if (isTime) {
                    // Use HH:mm for broad browser compatibility (iOS Safari returns HH:mm)
                    const timeString = currentValue?.toFormat("HH:mm") || "00:00"

                    return (
                        <FormItem>
                            <FormLabelWithIcon
                                collection={collection}
                                label={label}
                                field={field}
                                subField={subField}
                                operation={operation}
                                icon={icon}
                                form={form}
                                prevState={prevState}
                            />
                            <FormControl>
                                <div className="flex gap-4 flex-col sm:flex-row">
                                    <div className="flex flex-col gap-3">
                                        <div className="flex gap-2">
                                            <Popover open={open} onOpenChange={setOpen}>
                                                <PopoverTrigger asChild>
                                                    <Button
                                                        variant="outline"
                                                        id={`${field.name}-date-picker`}
                                                        className="w-full sm:w-32 justify-between font-normal"
                                                        disabled={isDisabled}
                                                    >
                                                        {formField.value
                                                            ? currentValue?.toFormat(dateFormat) || ""
                                                            : "Select date"}
                                                        <ChevronDownIcon />
                                                    </Button>
                                                </PopoverTrigger>
                                                <PopoverContent className="w-auto overflow-hidden p-0" align="start">
                                                    <Calendar
                                                        mode="single"
                                                        selected={
                                                            currentValue
                                                                ? keepTimezone(currentValue.toJSDate(), timezone)
                                                                : undefined
                                                        }
                                                        month={month}
                                                        defaultMonth={
                                                            currentValue
                                                                ? keepTimezone(currentValue.toJSDate(), timezone)
                                                                : undefined
                                                        }
                                                        weekStartsOn={1}
                                                        captionLayout="dropdown"
                                                        onMonthChange={setMonth}
                                                        onSelect={(date) => {
                                                            if (!date) return
                                                            const parts = timeString.split(":")
                                                            const hours = parseInt(parts[0] || "0")
                                                            const minutes = parseInt(parts[1] || "0")
                                                            const secondsFromValue =
                                                                parts[2] !== undefined
                                                                    ? parseInt(parts[2])
                                                                    : currentValue
                                                                      ? currentValue.second
                                                                      : 0
                                                            const newDate = DateTime.fromJSDate(date)
                                                                .setZone(timezone)
                                                                .set({
                                                                    hour: hours,
                                                                    minute: minutes,
                                                                    second: secondsFromValue,
                                                                })
                                                            const utcDate = newDate.toJSDate()
                                                            formField.onChange(Timestamp.fromDate(utcDate))
                                                        }}
                                                        disabled={isDisabled}
                                                    />
                                                </PopoverContent>
                                            </Popover>
                                        </div>
                                    </div>
                                    <div className="flex flex-col gap-3">
                                        <div className="flex gap-4 flex-col sm:flex-row">
                                            <Input
                                                type="time"
                                                id={`${field.name}-time-picker`}
                                                step="60"
                                                value={timeString}
                                                onChange={(e) => {
                                                    const newTime = e.target.value
                                                    if (!newTime) return
                                                    const parts = newTime.split(":")
                                                    if (parts.length < 2) return
                                                    const hours = parseInt(parts[0] || "0")
                                                    const minutes = parseInt(parts[1] || "0")
                                                    const seconds =
                                                        parts[2] !== undefined
                                                            ? parseInt(parts[2])
                                                            : currentValue
                                                              ? currentValue.second
                                                              : 0
                                                    const baseDate = currentValue || DateTime.now().setZone(timezone)
                                                    const newDate = baseDate.set({
                                                        hour: hours,
                                                        minute: minutes,
                                                        second: seconds,
                                                    })
                                                    formField.onChange(Timestamp.fromDate(newDate.toJSDate()))
                                                }}
                                                className="bg-background appearance-none [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-calendar-picker-indicator]:appearance-none"
                                                disabled={isDisabled}
                                            />
                                            {formField.value && (
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    onClick={() => formField.onChange(null)}
                                                    disabled={isDisabled}
                                                    className="px-2"
                                                >
                                                    Clear
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </FormControl>
                            {description && <FormDescription>{description}</FormDescription>}
                            <FormMessage className="bg-destructive p-4 rounded-md text-background dark:text-primary" />
                        </FormItem>
                    )
                } else {
                    return (
                        <FormItem>
                            <FormLabelWithIcon
                                collection={collection}
                                label={label}
                                field={field}
                                subField={subField}
                                operation={operation}
                                icon={icon}
                                form={form}
                                prevState={prevState}
                            />
                            <FormControl>
                                <div className="flex flex-col gap-2">
                                    <Calendar
                                        mode="single"
                                        selected={
                                            currentValue ? keepTimezone(currentValue.toJSDate(), timezone) : undefined
                                        }
                                        month={month}
                                        defaultMonth={
                                            currentValue ? keepTimezone(currentValue.toJSDate(), timezone) : undefined
                                        }
                                        onMonthChange={setMonth}
                                        onSelect={(date) => {
                                            if (date) {
                                                const newDate = removeTimezone(date, timezone)
                                                formField.onChange(Timestamp.fromDate(newDate))
                                            }
                                        }}
                                        weekStartsOn={1}
                                        className="rounded-md border w-[250px]"
                                        disabled={isDisabled}
                                    />
                                    {formField.value && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() => formField.onChange(null)}
                                            disabled={isDisabled}
                                            className="w-fit"
                                        >
                                            Clear
                                        </Button>
                                    )}
                                </div>
                            </FormControl>
                            {description && <FormDescription>{description}</FormDescription>}
                            <FormMessage className="bg-destructive p-4 rounded-md text-background dark:text-primary" />
                        </FormItem>
                    )
                }
            }}
        />
    )
}

function ArrayField({
    collection,
    operation,
    label,
    description,
    field,
    form,
    isDisabled,
    isLocation,
    icon,
    prevState,
    readOnly,
}: FieldProps & { isLocation?: LocationFieldAdmin }) {
    const [selectedValue, setSelectedValue] = useState<string | undefined>(undefined)

    if (isLocation) {
        return (
            <FormField
                control={form.control}
                name={field.name}
                render={({ field: formField }) => (
                    <FormItem>
                        <FormLabelWithIcon
                            collection={collection}
                            label={label}
                            field={field}
                            operation={operation}
                            icon={icon}
                            form={form}
                            prevState={prevState}
                        />
                        <FormControl>
                            <LocationPicker
                                value={formField.value as [number, number] | null}
                                onChange={(value) => formField.onChange(value)}
                                disabled={isDisabled || readOnly}
                                label={label}
                                defaultCenter={isLocation.center}
                                defaultZoom={isLocation.zoom}
                            />
                        </FormControl>
                        {description && <FormDescription>{description}</FormDescription>}
                        <FormMessage className="bg-destructive p-4 rounded-md text-background dark:text-primary" />
                    </FormItem>
                )}
            />
        )
    }
    return (
        <FormField
            control={form.control}
            name={field.name}
            render={({ field: formField }) => (
                <FormItem>
                    <FormLabelWithIcon
                        collection={collection}
                        label={label}
                        field={field}
                        operation={operation}
                        icon={icon}
                        form={form}
                        prevState={prevState}
                    />
                    <FormControl>
                        <div className="flex flex-col">
                            <div className="flex gap-2">
                                <Select onValueChange={(value) => setSelectedValue(value)} disabled={isDisabled}>
                                    <SelectTrigger>
                                        <SelectValue placeholder={`Select ${label?.toLowerCase()}...`} />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {(field as ArrayFieldType).values?.map((option) => (
                                            <SelectItem key={option} value={option}>
                                                {option}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <Button
                                    onClick={(e) => {
                                        e.preventDefault()
                                        if (selectedValue && !formField.value?.includes(selectedValue)) {
                                            const newValues = [...(formField.value || []), selectedValue]
                                            formField.onChange(newValues)
                                        }
                                    }}
                                    disabled={isDisabled}
                                >
                                    Add
                                </Button>
                            </div>
                            <div className="mt-2">
                                {formField.value?.map((value: string, index: number) => (
                                    <div key={index} className="flex items-center gap-2">
                                        <span className="text-sm">{value}</span>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            className="p-1"
                                            onClick={() => {
                                                const newValues = [...formField.value]
                                                newValues.splice(index, 1)
                                                formField.onChange(newValues)
                                            }}
                                            disabled={isDisabled}
                                        >
                                            <XCircle className="w-5 h-5" />
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </FormControl>
                    {description && <FormDescription>{description}</FormDescription>}
                    <FormMessage className="bg-destructive p-4 rounded-md text-background dark:text-primary" />
                </FormItem>
            )}
        />
    )
}

Quill.register(
    {
        "modules/table-better": QuillTableBetter,
    },
    true,
)

const TABLE_BLOCK_KEYS = ["table-cell-block", "table-th-block", "table-header", "table-list"]
const TABLE_CONTAINER_KEYS = ["table-cell", "table-th"]

const fixTableAttributeOrder = (delta: { ops?: Op[] }): Delta => {
    const ops = delta?.ops || []
    const fixed = ops.map((op) => {
        if (!op.attributes) return op
        const attrs = op.attributes as Record<string, unknown>
        const blockKey = TABLE_BLOCK_KEYS.find((key) => key in attrs)
        const containerKey = TABLE_CONTAINER_KEYS.find((key) => key in attrs)
        if (blockKey && containerKey) {
            // eslint-disable-next-line security/detect-object-injection
            const reordered: Record<string, unknown> = { [blockKey]: attrs[blockKey] }
            for (const key of Object.keys(attrs)) {
                // eslint-disable-next-line security/detect-object-injection
                if (key !== blockKey) reordered[key] = attrs[key]
            }
            return { ...op, attributes: reordered }
        }
        return op
    })
    return new Delta(fixed)
}

const RichTextEditor = forwardRef<
    Quill,
    { readOnly?: boolean; formField: ControllerRenderProps<FieldValues, string>; isDisabled?: boolean }
>(({ readOnly, formField, isDisabled }, ref) => {
    const containerRef = useRef<HTMLDivElement>(null)
    const initializedRef = useRef(false)

    useLayoutEffect(() => {
        if (!initializedRef.current) return
        if (ref && typeof ref === "object" && ref.current) {
            const quill = ref.current
            const currentContents = quill.getContents()
            const incoming = fixTableAttributeOrder(formField.value)
            const diff = currentContents.diff(incoming)
            if (diff.ops?.length > 0) {
                quill.updateContents(diff, Quill.sources.SILENT)
            }
        }
    }, [ref, formField.value])

    useLayoutEffect(() => {
        const container = containerRef.current
        if (!container) return
        initializedRef.current = false

        const toolbarOptions = [
            [
                "table-better",
                { header: [] },
                "bold",
                "italic",
                "underline",
                "strike",
                "link",
                { align: [] },
                { list: "ordered" },
                { list: "bullet" },
                { color: [] },
                { background: [] },
            ],
        ]

        const editorContainer = container.appendChild(container.ownerDocument.createElement("div"))
        const quill = new Quill(editorContainer, {
            theme: "snow",
            modules: {
                table: false,
                toolbar: toolbarOptions,
                "table-better": {
                    language: "en_US",
                    menus: ["column", "row", "merge", "table", "cell", "wrap", "copy", "delete"],
                    toolbarTable: true,
                },
                keyboard: {
                    bindings: QuillTableBetter.keyboardBindings,
                },
            },
        })

        if (ref && typeof ref === "object") {
            ref.current = quill
        }

        if (formField.value) {
            const safeDelta = fixTableAttributeOrder(formField.value)
            quill.updateContents(safeDelta, Quill.sources.SILENT)
        }

        initializedRef.current = true

        quill.on(Quill.events.TEXT_CHANGE, () => {
            formField.onChange(quill.getContents())
        })

        return () => {
            initializedRef.current = false
            if (ref && typeof ref === "object") {
                ref.current = null
            }
            container.innerHTML = ""
        }
    }, [ref])

    useLayoutEffect(() => {
        if (ref && typeof ref === "object" && ref.current) {
            ref.current.enable(!readOnly && !isDisabled)
            const container = containerRef.current
            const toolbar = containerRef.current?.querySelector(".ql-toolbar")
            const editor = containerRef.current?.querySelector(".ql-editor")
            const quillContainer = containerRef.current?.querySelector(".ql-container.ql-snow")
            if (toolbar && container && editor && (readOnly || isDisabled)) {
                toolbar.classList.add("hidden")
                editor.classList.add("border")
                editor.classList.add("rounded-lg")
                quillContainer?.classList.add("disabled")
            } else if (toolbar && container && editor && !readOnly && !isDisabled) {
                toolbar.classList.remove("hidden")
                editor.classList.remove("border")
                editor.classList.remove("rounded-lg")
                quillContainer?.classList.remove("disabled")
            }
        }
    }, [ref, readOnly, isDisabled])

    return <div ref={containerRef}></div>
})
RichTextEditor.displayName = "RichTextEditor"

function MapField({
    collection,
    operation,
    label,
    form,
    description,
    field,
    readOnly,
    isRichText,
    isSignature,
    icon,
    isDisabled,
    prevState,
}: FieldProps & { isRichText?: boolean; isSignature?: boolean }) {
    const quillRef = useRef<Quill | null>(null)
    const [isSigning, setIsSigning] = useState(false)
    const signatureValue = isSignature ? form.watch(field.name) : undefined
    const savedSignatureValue = isSignature ? prevState?.[field.name] : undefined
    useEffect(() => {
        if (signatureValue?.Signed_At || (signatureValue?.Signature && isEqual(signatureValue, savedSignatureValue))) {
            setIsSigning(false)
        }
    }, [signatureValue, savedSignatureValue])
    if (isSignature) {
        return (
            <FormField
                control={form.control}
                name={field.name}
                render={({ field: formField }) => (
                    <FormItem>
                        <FormLabelWithIcon
                            collection={collection}
                            label={label}
                            field={field}
                            operation={operation}
                            icon={icon}
                            form={form}
                            prevState={prevState}
                            readOnly={readOnly}
                        />
                        <FormControl>
                            {!isSigning && formField.value?.Signature ? (
                                <div className="flex flex-col gap-2">
                                    <SignatureImage value={formField.value} form />
                                    {!readOnly && (
                                        <div>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                disabled={isDisabled}
                                                onClick={() => {
                                                    setIsSigning(true)
                                                    formField.onChange(null)
                                                }}
                                            >
                                                Clear
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <SignaturePad
                                    disabled={isDisabled || readOnly}
                                    onChange={(dataUrl) => {
                                        setIsSigning(true)
                                        formField.onChange(dataUrl ? { Signature: dataUrl } : null)
                                    }}
                                />
                            )}
                        </FormControl>
                        {description && <FormDescription>{description}</FormDescription>}
                        <FormMessage className="bg-destructive p-4 rounded-md text-background dark:text-primary" />
                    </FormItem>
                )}
            />
        )
    }
    if (isRichText) {
        return (
            <FormField
                control={form.control}
                name={field.name}
                render={({ field: formField }) => (
                    <FormItem>
                        <FormLabelWithIcon
                            collection={collection}
                            label={label}
                            field={field}
                            operation={operation}
                            icon={icon}
                            form={form}
                            prevState={prevState}
                            readOnly={readOnly}
                        />
                        <FormControl>
                            <RichTextEditor
                                ref={quillRef}
                                readOnly={readOnly}
                                formField={formField}
                                isDisabled={isDisabled}
                            />
                        </FormControl>
                        {description && <FormDescription>{description}</FormDescription>}
                        <FormMessage className="bg-destructive p-4 rounded-md text-background dark:text-primary" />
                    </FormItem>
                )}
            />
        )
    }
    return null
}

interface MapSubFieldProps extends FieldProps {
    subField: MapSubField
}

const getSubFieldOption = (option: unknown, args?: unknown[]) => {
    const value = tryFunction(option, args)
    return value instanceof Promise ? undefined : value
}

function MapSubFieldValue({
    form,
    collection,
    field,
    subField,
    label,
    description,
    icon,
    prevState,
}: MapSubFieldProps) {
    const [connectionStatus] = useConnection()
    const mapName = field.name.slice(0, field.name.indexOf("."))
    const values = (form.getValues(mapName) || {}) as StokerRecord
    return (
        <FormItem data-testid={`field-${field.name}`}>
            <FormLabelWithIcon
                collection={collection}
                label={label}
                field={field}
                subField={subField}
                operation="update"
                icon={icon}
                form={form}
                prevState={prevState}
                readOnly
            />
            <FormControl>
                <div className="whitespace-pre-line">
                    {getFormattedFieldValue(
                        getMapSubFieldCustomization(subField),
                        subField,
                        values,
                        connectionStatus,
                        undefined,
                        undefined,
                        true,
                    )}
                </div>
            </FormControl>
            {description && <FormDescription>{description}</FormDescription>}
        </FormItem>
    )
}

const MapSubFieldInput = memo(
    function MapSubFieldInput(props: MapSubFieldProps) {
        const { subField, form, operation, record, readOnly } = props
        const admin = subField.admin
        const values = { ...(form.getValues() as StokerRecord), id: record?.id } as StokerRecord

        const label: string = getSubFieldOption(admin?.label, [values]) || subField.name
        const showDescription =
            !admin?.description?.condition || !!getSubFieldOption(admin.description.condition, [values])
        const description: string | undefined = showDescription
            ? getSubFieldOption(admin?.description?.message, [values])
            : undefined
        const icon: FormFieldIcon | undefined = getSubFieldOption(admin?.icon)
        const fieldProps = { ...props, label, description, icon }

        if (readOnly || getSubFieldOption(admin?.readOnly, [operation, values])) {
            return <MapSubFieldValue {...fieldProps} />
        }

        switch (subField.type) {
            case "String":
                return (
                    <StringField
                        {...fieldProps}
                        isTextarea={!!getSubFieldOption(admin?.textarea)}
                        isRadio={!!getSubFieldOption(admin?.radio)}
                        isButtonGroup={!!getSubFieldOption(admin?.buttonGroup)}
                        isTime={!!getSubFieldOption(admin?.time)}
                    />
                )
            case "Number":
                return <NumberField {...fieldProps} isSlider={!!getSubFieldOption(admin?.slider)} />
            case "Boolean":
                return <BooleanField {...fieldProps} isSwitch={!!getSubFieldOption(admin?.switch)} />
            case "Timestamp":
                return (
                    <TimestampField
                        {...fieldProps}
                        isTime={!!getSubFieldOption(admin?.time)}
                        isMonth={!!getSubFieldOption(admin?.month)}
                    />
                )
            default:
                return null
        }
    },
    (previous, next) => {
        const keys = new Set([...Object.keys(previous), ...Object.keys(next)]) as Set<keyof MapSubFieldProps>
        for (const key of keys) {
            // eslint-disable-next-line security/detect-object-injection
            const [previousValue, nextValue] = [previous[key], next[key]]
            const unchanged =
                key === "field" || key === "subField" ? isEqual(previousValue, nextValue) : previousValue === nextValue
            if (!unchanged) return false
        }
        return true
    },
)

function MapSubFields({
    form,
    collection,
    field,
    operation,
    record,
    readOnly,
    isDisabled,
    isUpdateDisabled,
    prevState,
    formResetKey,
    setIsFormReady,
    setFieldsInitialized,
}: FieldProps) {
    const customization = useCollectionConfigModule(collection.labels.collection)
    const formFields = useRef(new WeakMap<MapSubField, CollectionField>())

    const values = { ...(form.getValues() as StokerRecord), id: record?.id } as StokerRecord
    const entries = getMapFieldEntries(field, customization, values, operation) || []
    const mapValues = values[field.name] || {}

    return (
        <>
            {entries.map((entry, index) => {
                if (!isMapSubField(entry)) {
                    if (!entry.component) return null
                    const CustomComponent = entry.component as React.FC<CustomFieldProps & Record<string, unknown>>
                    return (
                        <div key={`custom-field-${index}`}>
                            <CustomComponent
                                operation={operation}
                                form={form}
                                collection={collection}
                                record={record}
                                isDisabled={isDisabled}
                                isUpdateDisabled={isUpdateDisabled}
                                formResetKey={formResetKey}
                                {...entry.props}
                            />
                        </div>
                    )
                }
                let formField = formFields.current.get(entry)
                if (!formField) {
                    formField = { ...entry, name: `${field.name}.${entry.name}` }
                    formFields.current.set(entry, formField)
                }
                return (
                    <MapSubFieldInput
                        key={entry.name}
                        operation={operation}
                        form={form}
                        collection={collection}
                        field={formField}
                        subField={entry}
                        record={record}
                        value={mapValues[entry.name]}
                        readOnly={readOnly}
                        isDisabled={isDisabled}
                        prevState={prevState}
                        formResetKey={formResetKey}
                        setIsFormReady={setIsFormReady}
                        setFieldsInitialized={setFieldsInitialized}
                    />
                )
            })}
        </>
    )
}

function RelationField({
    label,
    collection,
    description,
    field,
    isDisabled,
    form,
    record,
    value,
    formResetKey,
    readOnly,
    operation,
    icon,
    prevState,
}: FieldProps) {
    const schema = useSchema(true)
    const relationCollection = schema.collections[(field as RelationFieldType).collection]
    const { labels, recordTitleField, fullTextSearch, softDelete } = relationCollection
    const customization = useCollectionConfigModule(labels.collection)
    const formCustomization = useCollectionConfigModule(collection.labels.collection)
    const fieldCustomization = getFieldCustomization(field, formCustomization)
    const isCollectionPreloadCacheEnabled = preloadCacheEnabled(relationCollection)
    const isCollectionServerReadOnly = serverReadOnly(relationCollection)
    const goToRecord = useGoToRecord()
    const [showCreateModal] = useCreate()
    const modalDepth = useModalDepth()
    const [connectionStatus] = useConnection()
    const permissions = getCurrentUserPermissions()
    const relationCollectionPermissions = permissions?.collections?.[labels.collection] as
        CollectionPermissions | undefined
    const hasCreateAccess =
        !!relationCollectionPermissions &&
        !!collectionAccess("Create", relationCollectionPermissions) &&
        !!permissions &&
        !getEntityRestrictions(relationCollection, permissions).some(
            (entityRestriction) => entityRestriction.type === "Individual",
        )

    const [isOpen, setIsOpen] = useState(false)
    const [hideCreate, setHideCreate] = useState(true)
    const [offlineCreateDisabled, setOfflineCreateDisabled] = useState(false)
    const isOfflineCreateDisabled =
        connectionStatus === "offline" && (offlineCreateDisabled || !!relationCollection.access.serverWriteOnly)
    const [isLoading, setIsLoading] = useState(false)
    const [isLoadingImmediate, setIsLoadingImmediate] = useState(false)
    const [data, setData] = useState<StokerRecord[] | undefined>(undefined)
    const [searchValue, setSearchValue] = useState<string>("")
    const [prevSearchValue, setPrevSearchValue] = useState<string>("")
    const [inputValue, setValue] = useState<string>("")
    const [display, setDisplay] = useState<string>("")
    const [collectionTitle, setCollectionTitle] = useState<string>("")
    const [recordTitle, setRecordTitle] = useState<string>(labels.record)
    const [liveUpdate, setLiveUpdate] = useState(false)

    const getIsCacheLoading = () => {
        if (!isCollectionPreloadCacheEnabled) return false
        // eslint-disable-next-line security/detect-object-injection
        const preloadState = getLoadingState()[labels.collection]
        return !preloadState || preloadState === "Loading"
    }
    const [isCacheLoading, setIsCacheLoading] = useState(getIsCacheLoading)

    const pickerDebounceTimeout = useRef<NodeJS.Timeout>()

    const loadRelation = useCallback(async () => {
        if (isRelationField(field) && ["OneToOne", "OneToMany"].includes(field.type)) {
            const relationData = value || record?.[field.name]
            if (relationData && Object.keys(relationData).length > 0) {
                const relationId = Object.keys(relationData)[0]
                setValue(relationId)
                // eslint-disable-next-line security/detect-object-injection
                const relationRecord = relationData[relationId]
                if (relationRecord && typeof relationRecord === "object") {
                    if (fieldCustomization.admin?.modifyResultTitle) {
                        setDisplay(fieldCustomization.admin.modifyResultTitle(relationRecord, collection, record))
                    } else {
                        setDisplay(
                            relationRecord[field.titleField || relationCollection.recordTitleField || "id"] ||
                                relationId,
                        )
                    }
                } else {
                    setDisplay(relationId)
                }
                if (operation === "create") {
                    const queryFullRecord = tryFunction(fieldCustomization.admin?.queryFullRecord)
                    if (!(field.includeFields && field.titleField) || queryFullRecord) {
                        const fullRecord = await getOne([relationCollection.labels.collection], relationId, {
                            noEmbeddingFields: true,
                        })
                        if (!isEqual(fullRecord, relationRecord)) {
                            form.setValue(field.name, { ...form.getValues(field.name), [relationId]: fullRecord })
                        }
                    }
                }
            } else {
                setValue("no_selection")
                setDisplay("----")
            }
        }
    }, [field, record, value])

    useEffect(() => {
        loadRelation()
    }, [formResetKey, loadRelation])

    useEffect(() => {
        if (liveUpdate) {
            loadRelation()
        }
    }, [record?.[field.name], value, loadRelation])

    useEffect(() => {
        const collectionAdminPath: ["collections", StokerCollection, "admin"] = [
            "collections",
            labels.collection,
            "admin",
        ]
        const initialize = async () => {
            loadRelation()

            const titles = await getCachedConfigValue(customization, [...collectionAdminPath, "titles"])
            setCollectionTitle(titles?.collection || labels.collection)
            setRecordTitle(titles?.record || labels.record)
            const collectionHideCreate = await getCachedConfigValue(
                customization,
                [...collectionAdminPath, "hideCreate"],
                undefined,
                true,
            )
            setHideCreate(!!collectionHideCreate)
            const collectionOfflineCreateDisabled = await getCachedConfigValue(customization, [
                "collections",
                labels.collection,
                "custom",
                "disableOfflineCreate",
            ])
            setOfflineCreateDisabled(!!collectionOfflineCreateDisabled)
            const admin = fieldCustomization.admin
            const fieldLiveUpdate = await tryPromise(admin?.live)
            if (liveUpdate || fieldLiveUpdate) {
                setLiveUpdate(true)
            }
        }
        initialize()
    }, [])

    useEffect(() => {
        if (!isCollectionPreloadCacheEnabled) return
        const syncCacheLoading = () => setIsCacheLoading(getIsCacheLoading())
        syncCacheLoading()
        document.addEventListener(`stoker:loading:${labels.collection}`, syncCacheLoading)
        document.addEventListener(`stoker:loaded:${labels.collection}`, syncCacheLoading)
        return () => {
            document.removeEventListener(`stoker:loading:${labels.collection}`, syncCacheLoading)
            document.removeEventListener(`stoker:loaded:${labels.collection}`, syncCacheLoading)
        }
    }, [])

    const isMobile = useIsMobile()

    const getData = useCallback(
        async (query: string | undefined, constraints: [string, "==" | "in", unknown][] = []) => {
            setIsLoadingImmediate(true)

            clearTimeout(pickerDebounceTimeout.current)

            setIsLoading(false)

            pickerDebounceTimeout.current = setTimeout(() => {
                setIsLoading(true)
            }, 500)

            let newConstraints: QueryConstraint[] | [string, WhereFilterOp, unknown][] = []
            if (isCollectionServerReadOnly) {
                newConstraints = constraints
            } else {
                newConstraints = constraints.map((constraint) => where(constraint[0], constraint[1], constraint[2]))
            }
            if (isCollectionServerReadOnly) {
                if (softDelete?.archivedField) {
                    newConstraints.push([softDelete.archivedField, "==", false] as QueryConstraint &
                        [string, WhereFilterOp, unknown])
                }
            } else {
                if (softDelete?.archivedField) {
                    newConstraints.push(
                        where(softDelete.archivedField, "==", false) as QueryConstraint &
                            [string, WhereFilterOp, unknown],
                    )
                }
            }
            const currentRecord = record || form.getValues()
            if (
                "enforceHierarchy" in field &&
                field.enforceHierarchy &&
                currentRecord?.[field.enforceHierarchy.field]
            ) {
                newConstraints.push(
                    where(
                        `${field.enforceHierarchy.recordLinkField}_Array`,
                        "array-contains",
                        Object.keys(currentRecord?.[field.enforceHierarchy.field])[0],
                    ) as QueryConstraint & [string, WhereFilterOp, unknown],
                )
            }

            let searchObjectIDs: string[] | undefined
            if (fullTextSearch && !isCollectionPreloadCacheEnabled && !isCollectionServerReadOnly && query) {
                const disjunctions = getFilterDisjunctions(relationCollection)
                const hitsPerPage = disjunctions === 0 ? 10 : Math.min(10, Math.max(1, Math.floor(30 / disjunctions)))
                const objectIDs = await performFullTextSearch(relationCollection, query, hitsPerPage, constraints)
                searchObjectIDs = objectIDs
                if (objectIDs.length > 0) {
                    if (isCollectionServerReadOnly) {
                        newConstraints.push(["id", "in", objectIDs] as QueryConstraint &
                            [string, WhereFilterOp, unknown])
                    } else {
                        newConstraints.push(
                            where("id", "in", objectIDs) as QueryConstraint & [string, WhereFilterOp, unknown],
                        )
                    }
                } else if (query) {
                    clearTimeout(pickerDebounceTimeout.current)
                    setData([])
                    setIsLoadingImmediate(false)
                    setIsLoading(false)
                    return
                }
            }

            const orderData = async (data: StokerRecord[]) => {
                const defaultSort = (await tryPromise(customization.admin?.defaultSort)) || {
                    field: recordTitleField,
                    direction: "asc",
                }
                if (defaultSort) {
                    return sortList(
                        relationCollection,
                        data,
                        defaultSort.field,
                        defaultSort.direction,
                        collection,
                        record,
                    )
                } else {
                    return data.sort((a, b) => a[recordTitleField || "id"].localeCompare(b[recordTitleField || "id"]))
                }
            }

            // TODO: subcollection support
            getSome([labels.collection], {
                constraints: newConstraints,
                only: isCollectionPreloadCacheEnabled ? "cache" : undefined,
                pagination:
                    isCollectionPreloadCacheEnabled || (isCollectionServerReadOnly && query)
                        ? undefined
                        : { number: 10 },
                noEmbeddingFields: true,
            }).then((data) => {
                clearTimeout(pickerDebounceTimeout.current)

                const numberOfResults = isCollectionPreloadCacheEnabled && isMobile ? 20 : 10
                if ((isCollectionPreloadCacheEnabled || isCollectionServerReadOnly) && query) {
                    const searchResults = localFullTextSearch(relationCollection, query, data.records, (result) => {
                        if (!fieldCustomization.admin?.filterResults) return true
                        return !!fieldCustomization.admin?.filterResults?.(result, collection, record)
                    })
                    const recordsById = new Map(data.records.map((doc) => [doc.id, doc]))
                    const ordered = searchResults
                        .map((result) => recordsById.get(result.id))
                        .filter((doc): doc is StokerRecord => !!doc)
                        .slice(0, numberOfResults)
                    setData(ordered)
                } else if (query && searchObjectIDs) {
                    const recordsById = new Map(data.records.map((doc) => [doc.id, doc]))
                    const ordered = searchObjectIDs
                        .map((id) => recordsById.get(id))
                        .filter((doc): doc is StokerRecord => !!doc)
                        .slice(0, numberOfResults)
                    setData(ordered)
                } else {
                    orderData(
                        data.records.filter((doc) => {
                            if (!isCollectionPreloadCacheEnabled) return true
                            if (!fieldCustomization.admin?.filterResults) return true
                            return !!fieldCustomization.admin?.filterResults?.(doc, collection, record)
                        }),
                    ).then((data) => {
                        setData(data.slice(0, numberOfResults))
                    })
                }
                setIsLoadingImmediate(false)
                setIsLoading(false)
            })
        },
        [record, form, isMobile],
    )

    const handleOneToChange = useCallback(
        (value?: StokerRecord) => {
            if (!isRelationField(field)) return
            if (["OneToOne", "OneToMany"].includes(field.type)) {
                if (!value) {
                    form.setValue(field.name, {})
                    return
                }
                form.setValue(field.name, { [value.id]: value })
            }
        },
        [form],
    )

    const handleManyToChange = useCallback(
        async (inputValue: string) => {
            if (!isRelationField(field)) return
            if (["ManyToOne", "ManyToMany"].includes(field.type)) {
                let relation = data?.find((record) => record.id === inputValue)
                if (!relation) {
                    // TODO: subcollection support
                    relation = await getOne([relationCollection.labels.collection], inputValue, {
                        noEmbeddingFields: true,
                    })
                }
                form.setValue(field.name, { ...form.getValues(field.name), [inputValue]: relation })
            }
        },
        [data, form],
    )

    const debounceTimeout = useRef<NodeJS.Timeout>()

    useEffect(() => {
        if (!isRelationField(field)) return
        const relationCollection = schema.collections[field.collection]
        if (!relationCollection?.fullTextSearch) return
        const isCollectionPreloadCacheEnabled = preloadCacheEnabled(relationCollection)
        if (searchValue !== prevSearchValue) {
            if (debounceTimeout.current) {
                clearTimeout(debounceTimeout.current)
            }
            debounceTimeout.current = setTimeout(
                () => {
                    startTransition(() => {
                        getData(searchValue, field.constraints)
                    })
                },
                isCollectionPreloadCacheEnabled ? 250 : 750,
            )
        }
        setPrevSearchValue(searchValue)
    }, [searchValue])

    useLayoutEffect(() => {
        if (!isOpen || isCacheLoading) return
        getData(searchValue, (field as RelationFieldType).constraints)
    }, [isCacheLoading])

    let popoverHeight = "h-auto"
    if (window.innerHeight < 600) {
        popoverHeight = "h-48"
    }

    const { offset: keyboardOffset, viewportHeight } = useKeyboardOffset(isMobile && isOpen)
    const sheetHeight = Math.max(240, Math.min(viewportHeight - 16, viewportHeight * 0.9))

    const handlePickerOpenChange = (nextOpen: boolean) => {
        setIsOpen(nextOpen)
        if (nextOpen && !isCacheLoading) {
            startTransition(() => {
                getData(searchValue, (field as RelationFieldType).constraints)
            })
        }
    }

    const triggerButton = (
        <Button
            variant="outline"
            role="combobox"
            aria-expanded={isOpen}
            className="w-full justify-between"
            disabled={isDisabled || readOnly}
        >
            <span className="break-all whitespace-pre-wrap line-clamp-1 text-left">{inputValue ? display : ""}</span>
            <ChevronsUpDown className="opacity-50 h-4 w-4" />
        </Button>
    )

    const selectCreatedRecord = useCallback(
        (createdRecord?: StokerRecord) => {
            if (!createdRecord?.id || !isRelationField(field)) return
            if (["OneToOne", "OneToMany"].includes(field.type)) {
                setValue(createdRecord.id)
                if (fieldCustomization.admin?.modifyResultTitle) {
                    setDisplay(fieldCustomization.admin.modifyResultTitle(createdRecord, collection, record))
                } else {
                    setDisplay(createdRecord[field.titleField || recordTitleField || "id"] || createdRecord.id)
                }
                handleOneToChange(createdRecord)
            } else {
                form.setValue(field.name, { ...form.getValues(field.name), [createdRecord.id]: createdRecord })
            }
        },
        [form, record, handleOneToChange],
    )

    const createButton = hasCreateAccess && !hideCreate && !isOfflineCreateDisabled && modalDepth < MAX_MODAL_DEPTH && (
        <Button
            type="button"
            variant="outline"
            className="gap-1"
            disabled={isDisabled || readOnly}
            onClick={(event) => {
                showCreateModal(relationCollection, [labels.collection], undefined, {
                    parentDepth: modalDepth,
                    onSuccess: selectCreatedRecord,
                    trigger: event.currentTarget,
                })
            }}
            aria-label={`New ${recordTitle}`}
        >
            <Plus className="h-4 w-4" />
        </Button>
    )

    const commandBody = (
        <Command
            filter={() => {
                return 1
            }}
            className={isMobile ? "flex flex-col h-full" : undefined}
        >
            <CommandInput
                placeholder={`Search ${collectionTitle}...`}
                className="h-9"
                value={searchValue}
                onValueChange={(value) => {
                    setSearchValue(value)
                }}
            />
            <CommandList className={isMobile ? "flex-1 max-h-none" : undefined}>
                <CommandEmpty>
                    {isOpen &&
                        (isLoading || isCacheLoading ? (
                            <LoadingSpinner size={7} className="m-auto" />
                        ) : data && !isLoadingImmediate ? (
                            `No ${collectionTitle} found.`
                        ) : null)}
                </CommandEmpty>
                {(!isLoading || isCollectionPreloadCacheEnabled) && !isCacheLoading && (
                    <CommandGroup>
                        {data && ["OneToOne", "OneToMany"].includes(field.type) && (
                            <CommandItem
                                className={cn(isMobile ? "p-3" : undefined)}
                                key="no_selection"
                                value="no_selection"
                                onSelect={(currentValue: string) => {
                                    setIsOpen(false)
                                    if (currentValue !== inputValue) {
                                        setValue(currentValue)
                                        setDisplay("----")
                                        startTransition(() => {
                                            handleOneToChange()
                                        })
                                    }
                                }}
                            >
                                ----
                            </CommandItem>
                        )}
                        {data?.map((relationRecord: StokerRecord) => (
                            <CommandItem
                                className={cn(isMobile ? "p-3" : undefined)}
                                key={relationRecord.id}
                                value={relationRecord.id}
                                onSelect={(currentValue) => {
                                    setIsOpen(false)
                                    if (currentValue !== inputValue) {
                                        if (["OneToOne", "OneToMany"].includes(field.type)) {
                                            setValue(currentValue)
                                            if (fieldCustomization.admin?.modifyResultTitle) {
                                                setDisplay(
                                                    fieldCustomization.admin.modifyResultTitle(
                                                        relationRecord,
                                                        collection,
                                                        record,
                                                    ),
                                                )
                                            } else {
                                                setDisplay(relationRecord[recordTitleField || "id"])
                                            }
                                        }
                                        startTransition(() => {
                                            handleOneToChange(
                                                data?.find((relationRecord) => relationRecord.id === currentValue),
                                            )
                                            if (["ManyToOne", "ManyToMany"].includes(field.type)) {
                                                handleManyToChange(currentValue)
                                            }
                                        })
                                    }
                                }}
                            >
                                {fieldCustomization.admin?.modifyResultTitle
                                    ? fieldCustomization.admin.modifyResultTitle(relationRecord, collection, record)
                                    : relationRecord[recordTitleField || "id"]}
                                <Check
                                    className={cn(
                                        "ml-auto",
                                        inputValue === relationRecord.id ? "opacity-100" : "opacity-0",
                                    )}
                                />
                            </CommandItem>
                        ))}
                    </CommandGroup>
                )}
            </CommandList>
        </Command>
    )

    return (
        <FormField
            control={form.control}
            name={field.name}
            render={() => (
                <div>
                    <FormItem>
                        <FormLabelWithIcon
                            collection={collection}
                            label={label}
                            field={field}
                            operation={operation}
                            icon={icon}
                            form={form}
                            prevState={prevState}
                            readOnly={readOnly}
                        />
                        <FormControl>
                            {isMobile ? (
                                <Sheet open={isOpen} onOpenChange={handlePickerOpenChange}>
                                    <div className="flex items-center gap-2">
                                        <SheetTrigger asChild>{triggerButton}</SheetTrigger>
                                        {createButton}
                                    </div>
                                    <SheetContent
                                        side="bottom"
                                        className="p-0 pt-8 flex flex-col gap-0 rounded-t-lg"
                                        style={{
                                            bottom: keyboardOffset,
                                            height: sheetHeight,
                                            maxHeight: sheetHeight,
                                        }}
                                        onOpenAutoFocus={(event) => {
                                            event.preventDefault()
                                        }}
                                    >
                                        {commandBody}
                                    </SheetContent>
                                </Sheet>
                            ) : (
                                <Popover modal={true} open={isOpen} onOpenChange={handlePickerOpenChange}>
                                    <div className="flex items-center gap-2">
                                        <PopoverTrigger asChild>{triggerButton}</PopoverTrigger>
                                        {createButton}
                                    </div>
                                    <PopoverContent
                                        className={cn(popoverHeight, "w-[200px]", "sm:w-[280px]", "p-0", "h-60")}
                                        align="start"
                                    >
                                        {commandBody}
                                    </PopoverContent>
                                </Popover>
                            )}
                        </FormControl>
                        {description && <FormDescription>{description}</FormDescription>}
                        <FormMessage className="bg-destructive p-4 rounded-md text-background dark:text-primary" />
                    </FormItem>
                    <div className="mt-4">
                        {["ManyToOne", "ManyToMany"].includes(field.type) &&
                            value &&
                            Object.entries(value as StokerRelationObject)?.map(
                                ([relationId, relation]: [string, StokerRelation], index: number) => {
                                    return (
                                        <div key={index} className="flex items-center gap-2">
                                            <Button
                                                type="button"
                                                variant="link"
                                                className="px-0"
                                                disabled={isDisabled}
                                                onClick={() => {
                                                    goToRecord(
                                                        relationCollection,
                                                        {
                                                            id: relationId,
                                                            ...relation,
                                                        } as unknown as StokerRecord,
                                                        field as RelationFieldType,
                                                    )
                                                }}
                                            >
                                                <span className="justify-between text-blue-500 max-w-[750px] break-all whitespace-pre-wrap line-clamp-1 text-ellipsis text-left">
                                                    {fieldCustomization.admin?.modifyResultTitle
                                                        ? fieldCustomization.admin.modifyResultTitle(
                                                              {
                                                                  id: relationId,
                                                                  ...relation,
                                                              } as unknown as StokerRecord,
                                                              collection,
                                                              record,
                                                          )
                                                        : relation[
                                                              (field as RelationFieldType).titleField ||
                                                                  relationCollection.recordTitleField ||
                                                                  "id"
                                                          ]}
                                                </span>
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                className="p-1"
                                                onClick={() => {
                                                    // eslint-disable-next-line @typescript-eslint/no-unused-vars
                                                    const { [relationId]: _, ...rest } = form.getValues(
                                                        field.name,
                                                    ) as StokerRelation
                                                    form.setValue(field.name, rest)
                                                }}
                                                disabled={isDisabled}
                                            >
                                                <XCircle className="w-5 h-5" />
                                            </Button>
                                        </div>
                                    )
                                },
                            )}
                    </div>
                </div>
            )}
        />
    )
}

function ComputedField({ form, collection, label, description, field, record, icon, prevState }: FieldProps) {
    const customization = useCollectionConfigModule(collection.labels.collection)
    const [connectionStatus] = useConnection()
    const goToRecord = useGoToRecord()
    const values = { ...record, ...form.getValues() } as StokerRecord
    return (
        <FormItem data-testid={`field-${field.name}`}>
            <FormLabelWithIcon
                collection={collection}
                label={label}
                field={field}
                operation="update"
                icon={icon}
                form={form}
                prevState={prevState}
                readOnly
            />
            <FormControl>
                <div className="whitespace-pre-line">
                    {getFormattedFieldValue(
                        customization,
                        field,
                        values,
                        connectionStatus,
                        undefined,
                        goToRecord,
                        true,
                    )}
                </div>
            </FormControl>
            {description && <FormDescription>{description}</FormDescription>}
        </FormItem>
    )
}

function RecordForm({
    collection,
    operation,
    path,
    isLoading,
    record,
    draft,
    draftKey,
    onSuccess,
    onCommit,
    onSaveRecord,
    rowSelection,
    fromRelationList,
    fromCalendar,
    parentCollection,
    parentRecord,
}: FormProps) {
    const { labels, access, fields, auth, recordTitleField, softDelete, relationLists } = collection
    const resolvedDraftKey = draftKey || labels.collection
    const { draftStorageKey, draftOwnerStorageKey } = getDraftStorageKeys(resolvedDraftKey)
    const tenantId = getTenant()
    const schema = useSchema()
    const schemaWithComputedFields = useSchema(true)
    const fieldIndexes = useMemo(
        () =>
            new Map(
                (schemaWithComputedFields.collections[labels.collection]?.fields ?? fields).map((field, index) => [
                    field.name,
                    index,
                ]),
            ),
        [schemaWithComputedFields, labels.collection, fields],
    )
    const softDeleteField = softDelete?.archivedField
    const softDeleteTimestampField = softDelete?.timestampField
    const { serverWriteOnly } = access
    const navigate = useNavigate()
    const params = useParams()
    const goToRecord = useGoToRecord()
    const { id } = params as { id: string }
    if (operation === "update" && !id) {
        throw new Error("ID param is required for update operation")
    }
    const db = getStokerFirestore()
    const storage = getStorage()
    const firebaseAuth = getAuth()
    const currentUser = firebaseAuth.currentUser
    const globalConfig = getGlobalConfigModule()
    const permissions = getCurrentUserPermissions()
    const collectionPermissions = permissions?.collections?.[collection.labels.collection]
    if (!collectionPermissions) {
        throw new Error("PERMISSION_DENIED")
    }
    const customization = useCollectionConfigModule(collection.labels.collection)
    const isServerReadOnly = serverReadOnly(collection)
    const { toast } = useToast()

    const onFormOpenCalledRef = useRef(false)

    const defaultValues: Partial<StokerRecord> = useMemo(() => {
        const defaultValues: Partial<StokerRecord> = {}
        for (const field of fields) {
            if (field.type === "Embedding") continue
            if (auth && field.name === "User_ID") continue
            if (operation === "update-many" && "unique" in field && field.unique) continue
            if (record?.[field.name] !== undefined) {
                defaultValues[field.name] = record?.[field.name]
            }
            const fieldCustomization = getFieldCustomization(field, customization)
            const firstValue = "values" in field && field.type !== "Array" ? field.values?.[0] : undefined
            if (
                operation === "create" &&
                field.required &&
                firstValue !== undefined &&
                [undefined, null, ""].includes(defaultValues[field.name]) &&
                tryFunction(fieldCustomization.admin?.condition?.form, [operation, { ...defaultValues }]) !== false &&
                fieldCustomization.custom?.initialValue === undefined &&
                restrictCreateAccess(
                    field,
                    permissions,
                    collection.labels.collection,
                    getCurrentUser()?.token.claims ?? {},
                )
            ) {
                defaultValues[field.name] = firstValue
            }
            if (auth && collectionPermissions.auth) {
                defaultValues.password = ""
                defaultValues.passwordConfirm = ""
            }
        }
        return defaultValues
    }, [fields, record])

    const formSchema = useMemo(
        () => getInputSchema(collection, schema, customization, undefined, operation === "update-many"),
        [collection, schema, customization, operation],
    )
    const autoIncrementFieldNames = useMemo(
        () => fields.filter((field) => field.type === "Number" && field.autoIncrement).map((field) => field.name),
        [fields],
    )
    const optionalFieldNames = useMemo(
        () => fields.filter((field) => !field.required).map((field) => field.name),
        [fields],
    )
    const schemaResolver = zodResolver(formSchema)
    const form = useForm<z.infer<typeof formSchema>>({
        resolver: async (values, context, options) => {
            const submitted = { ...values }
            for (const name of autoIncrementFieldNames) {
                // eslint-disable-next-line security/detect-object-injection
                delete submitted[name]
            }
            for (const name of optionalFieldNames) {
                // eslint-disable-next-line security/detect-object-injection
                if (submitted[name] === null) submitted[name] = undefined
            }
            const result = await schemaResolver(submitted, context, options)
            if (operation === "update-many") return result

            const subFieldErrors = getMapSubFieldErrors(collection, customization, submitted, operation)
            if (subFieldErrors.length === 0) return result
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const errors: Record<string, any> = { ...result.errors }
            for (const error of subFieldErrors) {
                const [mapName, subFieldName] = error.path
                // eslint-disable-next-line security/detect-object-injection
                const mapErrors = errors[mapName]
                if (mapErrors?.message) continue
                // eslint-disable-next-line security/detect-object-injection
                errors[mapName] = { ...mapErrors, [subFieldName]: { type: "custom", message: error.message } }
            }
            return { values: {}, errors }
        },
        defaultValues,
    })

    const formValues = form.watch()
    const pendingFields = fields.filter(
        (field) => field.type === "Number" && field.autoIncrement && formValues[field.name] === "Pending",
    ).length
    const [prevState, setPrevState] = useState<Partial<StokerRecord>>({} as Partial<StokerRecord>)
    const prevStateRef = useRef<Partial<StokerRecord>>(prevState)
    useEffect(() => {
        prevStateRef.current = prevState
    }, [prevState])
    const [originalRecord, setOriginalRecord] = useState<StokerRecord | undefined>(undefined)
    const [formResetKey, setFormResetKey] = useState(0)
    const [formSavedKey, setFormSavedKey] = useState(0)

    const [hidden, setHidden] = useState(false)
    const [collectionTitle, setCollectionTitle] = useState("")
    const [allTitles, setAllTitles] = useState<Record<StokerCollection, string>>({})
    const [permissionsTitles, setPermissionsTitles] = useState<Record<StokerCollection, string>>({})
    const [allRecordTitles, setAllRecordTitles] = useState<Record<StokerCollection, string>>({})
    const [recordTitle, setRecordTitle] = useState(undefined)
    const [meta, setMeta] = useState<CollectionMeta | undefined>(undefined)
    const [breadcrumbs, setBreadcrumbs] = useState<string[] | undefined>(undefined)
    const [enableDuplicate, setEnableDuplicate] = useState(false)
    const [disableCreate, setDisableCreate] = useState<boolean>(false)
    const [isDuplicate, setIsDuplicate] = useState(false)
    const [collectionPath, setCollectionPath] = useState<string[] | undefined>(undefined)

    const {
        setOptimisticUpdate,
        setOptimisticDelete,
        removeOptimisticUpdate,
        removeOptimisticDelete,
        removeCacheOptimistic,
    } = useOptimistic()
    const [isDirty, setIsDirty] = useState(false)
    const [isDisabled, setIsDisabled] = useState(operation === "update")

    const [isFormReady, setIsFormReady] = useState(0)
    const [fieldsInitialized, setFieldsInitialized] = useState(0)
    const modalDepth = useModalDepth()
    const { isGlobalLoading, setGlobalLoading } = useGlobalLoading()
    const [error, setError] = useState<string | null>(null)
    const [isOfflineCreateDisabled, setIsOfflineCreateDisabled] = useState<boolean | undefined>(undefined)
    const [isOfflineUpdateDisabled, setIsOfflineUpdateDisabled] = useState<boolean | undefined>(undefined)
    const [isOfflineDeleteDisabled, setIsOfflineDeleteDisabled] = useState<boolean | undefined>(undefined)
    const [offlinePersistenceType, setOfflinePersistenceType] = useState<string | undefined>(undefined)
    const [showDraftDialog, setShowDraftDialog] = useState(false)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const [draftData, setDraftData] = useState<any>(null)
    const [showDuplicateModal, setShowDuplicateModal] = useState(false)
    const [duplicateRecordData, setDuplicateRecordData] = useState<Partial<StokerRecord> | undefined>(undefined)
    const [pendingGoToRecord, setPendingGoToRecord] = useState<
        { collection: CollectionSchema; record: StokerRecord } | undefined
    >(undefined)
    const [convert, setConvert] = useState<Convert[] | undefined>(undefined)
    const [showConvertModal, setShowConvertModal] = useState(false)
    const [convertRecordData, setConvertRecordData] = useState<Partial<StokerRecord> | undefined>(undefined)
    const [convertTargetCollection, setConvertTargetCollection] = useState<CollectionSchema | undefined>(undefined)
    const customFields = useMemo<CustomField[]>(
        () => tryFunction(customization.admin?.customFields) ?? [],
        [customization],
    )
    const [formButtons, setFormButtons] = useState<FormButton[] | undefined>(undefined)
    const [formLists, setFormLists] = useState<FormList[] | undefined>(undefined)

    const [connectionStatus] = useConnection()
    const isOffline = connectionStatus === "offline"
    const isCreateDisabled =
        (!!disableCreate && operation === "create") ||
        (isOffline && !!(isOfflineCreateDisabled || serverWriteOnly || formValues.operation))
    const isUpdateDisabled =
        isOffline && !!(isOfflineUpdateDisabled || serverWriteOnly || formValues.operation || originalRecord?.User_ID)
    const isDeleteDisabled = isOffline && !!(isOfflineDeleteDisabled || serverWriteOnly || originalRecord?.User_ID)

    const hasCreateAccess = useMemo(() => {
        return collectionAccess("Create", collectionPermissions)
    }, [collection, permissions])
    const hasUpdateAccess = useMemo(() => {
        return collectionAccess("Update", collectionPermissions)
    }, [collection, permissions])
    const hasDeleteAccess = useMemo(() => {
        return collectionAccess("Delete", collectionPermissions)
    }, [collection, permissions])

    const convertMenuItems = useMemo(() => {
        if (!convert?.length || !permissions?.Role) return []
        const role = permissions.Role
        return convert.filter((convertConfig) => {
            const targetPermissions = permissions.collections?.[convertConfig.collection] as
                CollectionPermissions | undefined
            if (!collectionAccess("Create", targetPermissions as CollectionPermissions)) return false
            if (convertConfig.roles && convertConfig.roles.length > 0) {
                return convertConfig.roles.includes(role)
            }
            return true
        })
    }, [convert, permissions])

    const isPending = !!(id && isGlobalLoading.has(id))
    const isPendingServer = !!(id && isGlobalLoading.get(id)?.server)
    const [isAddingServer, setIsAddingServer] = useState(false)
    const [isUploading, setIsUploading] = useState<Record<string, boolean>>({})
    const [isSaving, setIsSaving] = useState(false)
    const [preWriteCount, setPreWriteCount] = useState(0)
    const [showPreWriteSpinner, setShowPreWriteSpinner] = useState(false)
    const isPreWritePending = preWriteCount > 0
    const onAsyncPreWrite = useCallback((pending: boolean) => {
        setPreWriteCount((count) => count + (pending ? 1 : -1))
    }, [])

    useEffect(() => {
        if (!isPreWritePending) {
            setShowPreWriteSpinner(false)
            return
        }
        const timer = setTimeout(() => setShowPreWriteSpinner(true), 100)
        return () => clearTimeout(timer)
    }, [isPreWritePending])

    const [formUploadEnabled, setFormUploadEnabled] = useState(false)
    const [formImagesEnabled, setFormImagesEnabled] = useState(false)
    const [carouselImages, setCarouselImages] = useState<string[]>([])
    const [carouselLoading, setCarouselLoading] = useState(true)
    const carouselRef = useRef<HTMLDivElement | null>(null)
    const [showFilenameDialog, setShowFilenameDialog] = useState(false)
    const [pendingUploadFile, setPendingUploadFile] = useState<File | null>(null)
    const [pendingUploadField, setPendingUploadField] = useState<string | null>(null)
    const [editingFilename, setEditingFilename] = useState("")
    const [showPermissionsDialog, setShowPermissionsDialog] = useState(false)
    const [pendingUploadFiles, setPendingUploadFiles] = useState<File[]>([])
    const [isMultipleFileUpload, setIsMultipleFileUpload] = useState(false)
    const [permissionsContext, setPermissionsContext] = useState<"files" | "image-create" | "image-update">("files")
    const [pendingImageFieldName, setPendingImageFieldName] = useState<string | null>(null)
    const [pendingImageForUpdate, setPendingImageForUpdate] = useState<{ fieldName: string; file: File } | null>(null)
    const [imageUpdateResolver, setImageUpdateResolver] = useState<null | (() => void)>(null)

    type QueuedUpload = { files: File[]; permissions: FilePermissions; customFilename?: string }
    const [queuedUploads, setQueuedUploads] = useState<QueuedUpload[]>([])
    const [queuedImageUploads, setQueuedImageUploads] = useState<
        Record<string, { file: File; permissions: FilePermissions }>
    >({})

    const computeBasePath = useCallback(
        (targetId: string) => {
            const baseArray = (collectionPath || record?.Collection_Path || path) as string[]
            return `${tenantId}/${baseArray.join("/")}/${targetId}`
        },
        [collectionPath, record, path],
    )

    const getUserRoleAssignment = useCallback(() => {
        const userRole = permissions?.Role
        if (!userRole) return null
        // eslint-disable-next-line security/detect-object-injection
        const assignment = collection.access?.files?.assignment?.[userRole]
        return assignment || null
    }, [collection, permissions])

    const shouldSkipPermissionsDialog = useCallback(() => {
        const assignment = getUserRoleAssignment()
        if (!assignment) return false
        const optional = assignment.optional || {}
        const hasOptional = Boolean(
            (optional.read && optional.read.length) ||
            (optional.update && optional.update.length) ||
            (optional.delete && optional.delete.length),
        )
        return !hasOptional
    }, [getUserRoleAssignment])

    const getDefaultPermissions = useCallback((): FilePermissions => {
        const assignment = getUserRoleAssignment()
        const required = assignment?.required || {}
        return {
            read: (required.read || []).join(","),
            update: (required.update || []).join(","),
            delete: (required.delete || []).join(","),
        }
    }, [getUserRoleAssignment])

    const uploadFilesToRecord = useCallback(
        async (targetId: string, files: File[] | FileList, permissions: FilePermissions, customFilename?: string) => {
            if (!files || !currentUser) return
            const fileArray = Array.from(files)
            const basePath = computeBasePath(targetId)

            const targetRecord = {
                id: targetId,
                Collection_Path: path || [],
                ...record,
            } as StokerRecord

            for (const file of fileArray) {
                const filename = (customFilename || file.name).trim()
                const validationError = validateStorageName(filename)
                if (validationError) {
                    toast({ title: "Invalid file name", description: validationError, variant: "destructive" })
                    continue
                }
                const filePath = `${basePath}/${filename}`
                const storageRef = ref(storage, filePath)
                const metadata = {
                    customMetadata: {
                        read: permissions?.read || "",
                        update: permissions?.update || "",
                        delete: permissions?.delete || "",
                        createdBy: currentUser.uid,
                    },
                }

                try {
                    await runHooks("preFileAdd", globalConfig, customization, {
                        record: targetRecord,
                        fullPath: filePath,
                        filename,
                        permissions: {
                            read: metadata.customMetadata.read,
                            update: metadata.customMetadata.update,
                            delete: metadata.customMetadata.delete,
                        },
                    })
                } catch {
                    continue
                }

                const uploadTask = uploadBytesResumable(storageRef, file, metadata)
                await new Promise<void>((resolve) => {
                    uploadTask.on(
                        "state_changed",
                        undefined,
                        (error) => {
                            void runHooks("postFileAddError", globalConfig, customization, {
                                record: targetRecord,
                                fullPath: filePath,
                                filename,
                                permissions: {
                                    read: metadata.customMetadata.read,
                                    update: metadata.customMetadata.update,
                                    delete: metadata.customMetadata.delete,
                                },
                                error,
                            }).catch(() => {})
                            toast({
                                title: "Upload failed",
                                description: `Failed to upload ${filename}`,
                                variant: "destructive",
                            })
                            resolve()
                        },
                        async () => {
                            toast({ title: "Upload successful", description: `${filename} uploaded successfully` })

                            try {
                                await runHooks("postFileAdd", globalConfig, customization, {
                                    record: targetRecord,
                                    fullPath: filePath,
                                    filename,
                                    permissions: {
                                        read: metadata.customMetadata.read,
                                        update: metadata.customMetadata.update,
                                        delete: metadata.customMetadata.delete,
                                    },
                                })
                            } catch {
                                return
                            }

                            resolve()
                        },
                    )
                })
            }
        },
        [computeBasePath, currentUser, path, record],
    )

    const handlePermissionsConfirm = useCallback(
        async (
            selectedPermissions: FilePermissions,
            contextOverride?: "files" | "image-create" | "image-update",
            imageUpdateOverrides?: { pendingImage: { fieldName: string; file: File }; resolver?: () => void },
        ) => {
            const context = contextOverride ?? permissionsContext
            if (context === "files") {
                if (isMultipleFileUpload) {
                    if (pendingUploadFiles.length > 0) {
                        setQueuedUploads((prev) => [
                            ...prev,
                            { files: pendingUploadFiles, permissions: selectedPermissions },
                        ])
                    }
                } else {
                    if (!pendingUploadFile) return
                    setQueuedUploads((prev) => [
                        ...prev,
                        {
                            files: [pendingUploadFile],
                            permissions: selectedPermissions,
                            customFilename: editingFilename.trim(),
                        },
                    ])
                }
                setShowFilenameDialog(false)
                setShowPermissionsDialog(false)
                setPendingUploadFile(null)
                setPendingUploadField(null)
                setEditingFilename("")
                setPendingUploadFiles([])
                setIsMultipleFileUpload(false)
                setPermissionsContext("files")
                return
            }

            if (context === "image-create") {
                if (!pendingUploadFile || !pendingImageFieldName) return
                setQueuedImageUploads((prev) => ({
                    ...prev,
                    [pendingImageFieldName]: { file: pendingUploadFile, permissions: selectedPermissions },
                }))
                setShowPermissionsDialog(false)
                setPendingUploadFile(null)
                setPendingUploadField(null)
                setEditingFilename("")
                setPendingImageFieldName(null)
                setPermissionsContext("files")
                return
            }

            if (context === "image-update") {
                const effectivePendingImage = imageUpdateOverrides?.pendingImage ?? pendingImageForUpdate
                const effectiveResolver = imageUpdateOverrides?.resolver ?? imageUpdateResolver
                if (!effectivePendingImage || !id || !currentUser) return
                const { fieldName, file } = effectivePendingImage
                const basePath = computeBasePath(id)
                const filename = file.name.trim()
                const validationError = validateStorageName(filename)
                if (validationError) {
                    toast({ title: "Invalid file name", description: validationError, variant: "destructive" })
                    setShowPermissionsDialog(false)
                    setPendingImageForUpdate(null)
                    setPermissionsContext("files")
                    if (effectiveResolver) {
                        setIsUploading((prev) => ({ ...prev, [fieldName]: false }))
                        effectiveResolver()
                    }
                    return
                }
                const filePath = `${basePath}/${filename}`
                const storageRef = ref(storage, filePath)
                const metadata = {
                    customMetadata: {
                        read: selectedPermissions.read || "",
                        update: selectedPermissions.update || "",
                        delete: selectedPermissions.delete || "",
                        createdBy: currentUser.uid,
                    },
                }
                const targetRecord = {
                    id,
                    Collection_Path: path || [],
                    ...record,
                } as StokerRecord
                try {
                    await runHooks("preFileAdd", globalConfig, customization, {
                        record: targetRecord,
                        fullPath: filePath,
                        filename,
                        permissions: {
                            read: metadata.customMetadata.read,
                            update: metadata.customMetadata.update,
                            delete: metadata.customMetadata.delete,
                        },
                    })
                } catch {
                    setShowPermissionsDialog(false)
                    setPendingImageForUpdate(null)
                    setPermissionsContext("files")
                    if (effectiveResolver) {
                        setIsUploading((prev) => ({ ...prev, [fieldName]: false }))
                        effectiveResolver()
                    }
                    return
                }
                await new Promise<void>((resolve) => {
                    const uploadTask = uploadBytesResumable(storageRef, file, metadata)
                    uploadTask.on(
                        "state_changed",
                        undefined,
                        (error) => {
                            void runHooks("postFileAddError", globalConfig, customization, {
                                record: targetRecord,
                                fullPath: filePath,
                                filename,
                                permissions: {
                                    read: metadata.customMetadata.read,
                                    update: metadata.customMetadata.update,
                                    delete: metadata.customMetadata.delete,
                                },
                                error,
                            }).catch(() => {})
                            setIsUploading((prev) => ({ ...prev, [fieldName]: false }))
                            toast({
                                title: "Upload failed",
                                description: `Failed to upload ${filename}`,
                                variant: "destructive",
                            })
                            resolve()
                            if (effectiveResolver) {
                                effectiveResolver()
                            }
                        },
                        async () => {
                            try {
                                await runHooks("postFileAdd", globalConfig, customization, {
                                    record: targetRecord,
                                    fullPath: filePath,
                                    filename,
                                    permissions: {
                                        read: metadata.customMetadata.read,
                                        update: metadata.customMetadata.update,
                                        delete: metadata.customMetadata.delete,
                                    },
                                })
                            } catch {
                                resolve()
                                return
                            }
                            resolve()
                        },
                    )
                })
                const url = await getDownloadURL(storageRef)
                form.setValue(fieldName, url, { shouldDirty: true })
                setShowPermissionsDialog(false)
                setPendingImageForUpdate(null)
                setPermissionsContext("files")
                if (effectiveResolver) {
                    setIsUploading((prev) => ({ ...prev, [fieldName]: false }))
                    effectiveResolver()
                }
                return
            }
        },
        [
            permissionsContext,
            isMultipleFileUpload,
            pendingUploadFiles,
            pendingUploadFile,
            editingFilename,
            id,
            currentUser,
            computeBasePath,
            path,
            record,
            form,
            pendingImageFieldName,
            pendingImageForUpdate,
            imageUpdateResolver,
        ],
    )

    const enqueueImageForCreate = useCallback(
        (fieldName: string, file: File) => {
            if (shouldSkipPermissionsDialog()) {
                setQueuedImageUploads((prev) => ({
                    ...prev,
                    [fieldName]: { file, permissions: getDefaultPermissions() },
                }))
            } else {
                setPermissionsContext("image-create")
                setPendingImageFieldName(fieldName)
                setPendingUploadFile(file)
                setEditingFilename(file.name)
                setIsMultipleFileUpload(false)
                setShowPermissionsDialog(true)
            }
        },
        [shouldSkipPermissionsDialog, getDefaultPermissions],
    )

    const uploadImageForUpdate = useCallback(
        async (fieldName: string, file: File) => {
            setPermissionsContext("image-update")
            setPendingImageForUpdate({ fieldName, file })
            setEditingFilename(file.name)
            setIsMultipleFileUpload(false)

            if (shouldSkipPermissionsDialog()) {
                await handlePermissionsConfirm(getDefaultPermissions(), "image-update", {
                    pendingImage: { fieldName, file },
                })
                return
            }

            await new Promise<void>((resolve) => {
                setImageUpdateResolver(() => resolve)
                setShowPermissionsDialog(true)
            })
        },
        [shouldSkipPermissionsDialog, getDefaultPermissions, handlePermissionsConfirm],
    )

    const handleFormFileUpload = useCallback(
        async (event: React.ChangeEvent<HTMLInputElement>) => {
            const files = event.target.files
            if (!files) return
            if (files.length === 1) {
                const file = files[0]
                setPendingUploadFile(file)
                setPendingUploadField(null)
                setEditingFilename(file.name)
                setIsMultipleFileUpload(false)
                setShowFilenameDialog(true)
            } else {
                const fileList = Array.from(files)
                if (shouldSkipPermissionsDialog()) {
                    setQueuedUploads((prev) => [...prev, { files: fileList, permissions: getDefaultPermissions() }])
                } else {
                    setPendingUploadFiles(fileList)
                    setIsMultipleFileUpload(true)
                    setShowPermissionsDialog(true)
                }
            }
            event.target.value = ""
        },
        [shouldSkipPermissionsDialog, getDefaultPermissions],
    )

    const handleConfirmFilename = useCallback(() => {
        if (!pendingUploadFile) return
        const trimmed = editingFilename.trim()
        const validationError = validateStorageName(trimmed)
        if (validationError) {
            toast({ title: "Invalid file name", description: validationError, variant: "destructive" })
            return
        }
        if (shouldSkipPermissionsDialog()) {
            setQueuedUploads((prev) => [
                ...prev,
                { files: [pendingUploadFile], permissions: getDefaultPermissions(), customFilename: trimmed },
            ])
            setShowFilenameDialog(false)
            setPendingUploadFile(null)
            setPendingUploadField(null)
            setEditingFilename("")
        } else {
            setShowPermissionsDialog(true)
        }
    }, [pendingUploadFile, editingFilename, shouldSkipPermissionsDialog, getDefaultPermissions])

    const handlePermissionsCancel = useCallback(() => {
        if (permissionsContext === "image-create" && pendingImageFieldName) {
            setTimeout(() => {
                form.setValue(pendingImageFieldName, undefined, { shouldDirty: true })
            }, 250)
        }
        if (permissionsContext === "image-update" && imageUpdateResolver) {
            if (pendingUploadField) {
                setIsUploading((prev) => ({ ...prev, [pendingUploadField]: false }))
            }
            imageUpdateResolver()
        }
        setShowPermissionsDialog(false)
        setPendingUploadFiles([])
        setIsMultipleFileUpload(false)
        setPendingUploadFile(null)
        setPendingUploadField(null)
        setPendingImageFieldName(null)
        setPendingImageForUpdate(null)
        setImageUpdateResolver(null)
        setPermissionsContext("files")
    }, [permissionsContext, pendingImageFieldName, form, imageUpdateResolver, pendingUploadField])

    const renderCustomField = (customField: CustomField, index: number) => {
        if (!customField.component) return null

        const CustomComponent = customField.component as React.FC<CustomFieldProps & Record<string, unknown>>
        return (
            <div key={`custom-field-${index}`}>
                <CustomComponent
                    operation={operation}
                    form={form}
                    collection={collection}
                    record={record}
                    isDisabled={isDisabled}
                    isUpdateDisabled={isUpdateDisabled}
                    formResetKey={formResetKey}
                    {...customField.props}
                />
            </div>
        )
    }

    const renderFieldsWithCustomFields = () => {
        if (fieldsInitialized < fields.length || customFields.length === 0) {
            return fields.map((field) => {
                const value = formValues[field.name]
                return (
                    <RecordFormField
                        key={field.name}
                        setIsFormReady={setIsFormReady}
                        setFieldsInitialized={setFieldsInitialized}
                        operation={operation}
                        form={form}
                        collection={collection}
                        field={field}
                        record={record}
                        value={value}
                        isDisabled={isDisabled}
                        isUpdateDisabled={isUpdateDisabled}
                        formResetKey={formResetKey}
                        isUploading={isUploading}
                        setIsUploading={setIsUploading}
                        enqueueImageForCreate={enqueueImageForCreate}
                        uploadImageForUpdate={uploadImageForUpdate}
                        prevState={prevState}
                    />
                )
            })
        }

        const combinedItems: Array<{ type: "field" | "custom"; item: CollectionField | CustomField; index: number }> =
            []
        const currentValues = { ...(form.getValues() as StokerRecord), id: record?.id }
        fields.forEach((field, index) => {
            const fieldCustomization = getFieldCustomization(field, customization)
            const fieldPosition =
                tryFunction(fieldCustomization.admin?.column, [currentValues]) ?? fieldIndexes.get(field.name) ?? index
            combinedItems.push({ type: "field", item: field, index: fieldPosition })
        })

        customFields.forEach((customField, customIndex) => {
            if (customField.condition && !customField.condition(operation, currentValues)) return
            let position = 0
            if (typeof customField.position === "function") {
                position = customField.position(currentValues) ?? fields.length + customIndex
            } else {
                position = customField.position ?? fields.length + customIndex
            }
            combinedItems.push({ type: "custom", item: customField, index: position })
        })

        combinedItems.sort((a, b) => a.index - b.index)

        return combinedItems.map((item, renderIndex) => {
            if (item.type === "field") {
                const field = item.item as CollectionField
                const value = formValues[field.name]
                return (
                    <RecordFormField
                        key={field.name}
                        setIsFormReady={setIsFormReady}
                        setFieldsInitialized={setFieldsInitialized}
                        operation={operation}
                        form={form}
                        collection={collection}
                        field={field}
                        record={record}
                        path={path}
                        value={value}
                        isDisabled={isDisabled}
                        isUpdateDisabled={isUpdateDisabled}
                        formResetKey={formResetKey}
                        isUploading={isUploading}
                        setIsUploading={setIsUploading}
                        enqueueImageForCreate={enqueueImageForCreate}
                        uploadImageForUpdate={uploadImageForUpdate}
                        prevState={prevState}
                    />
                )
            } else {
                const customField = item.item as CustomField
                return renderCustomField(customField, renderIndex)
            }
        })
    }

    const hasOperationAccess = (permissionsCollection: CollectionSchema, operation: string) => {
        const { access } = permissionsCollection
        const roleForAssignability = record?.Role || formValues.Role
        return (access.operations[operation.toLowerCase() as keyof AccessOperations] as string[])?.includes(
            roleForAssignability,
        )
    }

    const isAssignable = (permissionsCollection: CollectionSchema) => {
        const { access } = permissionsCollection
        const roleForAssignability = record?.Role || formValues.Role
        return (
            access.operations.assignable === true ||
            (typeof access.operations.assignable === "object" &&
                access.operations.assignable.includes(roleForAssignability))
        )
    }

    const defaultAccess = useCallback(
        (permissionsCollection: CollectionSchema, operation: string) => {
            const { access } = permissionsCollection
            return !!(
                (access.operations[operation.toLowerCase() as keyof AccessOperations] as string[])?.includes(
                    record?.Role || formValues.Role,
                ) && !isAssignable(permissionsCollection)
            )
        },
        [record, formValues.Role],
    )

    const defaultPermissionsValues = useMemo(() => {
        const defaultValues: Record<StokerCollection, string[]> = {}
        Object.values(schema.collections).forEach((permissionsCollection) => {
            const operations = ["Read", "Create", "Update", "Delete"]
            defaultValues[permissionsCollection.labels.collection] = []
            for (const operation of operations) {
                if (defaultAccess(permissionsCollection, operation)) {
                    defaultValues[permissionsCollection.labels.collection].push(operation)
                }
            }
        })
        return defaultValues
    }, [formValues.Role])

    useEffect(() => {
        if (!formValues.Role && !record?.Role) return
        resetPermissions()
        for (const permissionsCollection of Object.values(schema.collections)) {
            const operations = ["Read", "Create", "Update", "Delete"]
            const defaults: string[] = []
            for (const operation of operations) {
                if (defaultAccess(permissionsCollection, operation)) defaults.push(operation)
            }
            if (
                defaults.length > 0 ||
                form.getValues(`operations-${permissionsCollection.labels.collection}`) !== undefined
            ) {
                form.setValue(`operations-${permissionsCollection.labels.collection}`, defaults, { shouldDirty: true })
            }
        }
    }, [formValues.Role])

    const getOriginalRecord = useCallback(
        async (initial = false) => {
            if (id) {
                if (!initial) {
                    const relationFields = getRelationFields(collection)
                    const getOneOptions = {
                        noEmbeddingFields: true,
                        relations: { fields: relationFields, depth: 1 },
                    }
                    if (serverWriteOnly) {
                        try {
                            record = await getOne(path, id, { ...getOneOptions, only: "server" })
                        } catch {
                            record = await getOne(path, id, getOneOptions)
                        }
                    } else {
                        record = await getOne(path, id, getOneOptions)
                    }
                }
                if (!record) return
                const originalRecord = cloneDeep(record)
                setCollectionPath(record.Collection_Path)
                deserializeTimestamps(originalRecord)
                setOriginalRecord(originalRecord)
                const filteredRecord = Object.fromEntries(
                    Object.entries(originalRecord).filter(
                        ([key]) =>
                            !(
                                systemFields.includes(key as SystemField) ||
                                key.endsWith("_Lowercase") ||
                                key.endsWith("_Array") ||
                                key.endsWith("_Single")
                            ),
                    ),
                )
                const prevState = cloneDeep(filteredRecord)
                const permissionValues = Object.fromEntries(
                    Object.entries(form.getValues()).filter(
                        ([key]) =>
                            key.startsWith("auth-") ||
                            key.startsWith("operations-") ||
                            key.startsWith("attribute-") ||
                            key.startsWith("restrict-") ||
                            key.startsWith("accessible-"),
                    ),
                )
                if (!initial) {
                    const currentValues = form.getValues()
                    for (const [key, value] of Object.entries(filteredRecord)) {
                        if (
                            // eslint-disable-next-line security/detect-object-injection
                            isEqual(currentValues[key], prevStateRef.current?.[key]) &&
                            // eslint-disable-next-line security/detect-object-injection
                            !isEqual(currentValues[key], value)
                        ) {
                            form.setValue(key, value)
                        }
                    }
                }
                setPrevState({ ...prevState, ...permissionValues })
            }
        },
        [id, path, record],
    )

    const originalRecordLoaded = useRef(false)

    const [hideFormFooter, setHideFormFooter] = useState(false)

    useEffect(() => {
        if (operation === "update-many") return
        tryPromise(customization.admin?.hideFormFooter, [operation, record]).then((hide) => setHideFormFooter(!!hide))
    }, [record])

    useEffect(() => {
        const load = async () => {
            const disableUpdate = await tryPromise(customization.admin?.disableUpdate, [operation, record])
            if (operation === "update" && id && record && !originalRecordLoaded.current && !isLoading?.current) {
                originalRecordLoaded.current = true
                await getOriginalRecord(true)
                if (disableUpdate) setIsDisabled(true)
                else setIsDisabled(false)
                if (!onFormOpenCalledRef.current && customization.admin?.onFormOpen) {
                    const recordClone = cloneDeep(record)
                    await customization.admin?.onFormOpen("update", record)
                    const recordKeys = Object.keys(record) as Array<keyof typeof record>
                    for (const key of recordKeys) {
                        // eslint-disable-next-line security/detect-object-injection
                        if (!recordClone[key]) {
                            // eslint-disable-next-line security/detect-object-injection
                            form.setValue(key as string, record[key], { shouldDirty: false })
                        }
                    }
                    onFormOpenCalledRef.current = true
                }
            } else if (operation === "update" && id && record) {
                if (disableUpdate) setIsDisabled(true)
                else setIsDisabled(false)
            }
        }
        load()
    }, [record])

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const prevEntities = useRef<Record<string, any> | undefined>(undefined)

    const resetPermissions = useCallback(() => {
        const formValues = form.getValues()
        prevEntities.current = cloneDeep(formValues)
        for (const collection of Object.values(schema.collections)) {
            if (
                !collectionAccess(
                    "Read",
                    permissions.collections?.[collection.labels.collection] as CollectionPermissions,
                )
            ) {
                continue
            }

            if (formValues[`auth-${collection.labels.collection}`] !== undefined) {
                form.setValue(`auth-${collection.labels.collection}`, false, {
                    shouldDirty: false,
                })
            }
            if (formValues[`operations-${collection.labels.collection}`]) {
                form.setValue(`operations-${collection.labels.collection}`, [], {
                    shouldDirty: false,
                })
            }
            if (formValues[`attribute-${collection.labels.collection}-Record_Owner`] !== undefined) {
                form.setValue(`attribute-${collection.labels.collection}-Record_Owner`, false, {
                    shouldDirty: false,
                })
            }
            if (formValues[`attribute-${collection.labels.collection}-Record_User`] !== undefined) {
                form.setValue(`attribute-${collection.labels.collection}-Record_User`, false, {
                    shouldDirty: false,
                })
            }
            if (formValues[`attribute-${collection.labels.collection}-Record_Property`] !== undefined) {
                form.setValue(`attribute-${collection.labels.collection}-Record_Property`, false, {
                    shouldDirty: false,
                })
            }
            if (formValues[`restrict-${collection.labels.collection}`] !== undefined) {
                form.setValue(`restrict-${collection.labels.collection}`, false, {
                    shouldDirty: false,
                })
            }
            for (const formValue of Object.keys(formValues)) {
                if (formValue.startsWith("accessible-")) {
                    form.setValue(
                        formValue,
                        {},
                        {
                            shouldDirty: false,
                        },
                    )
                }
            }
        }
    }, [form])

    const permissionsLoaded = useRef(false)
    const unsubscribe = useRef<Unsubscribe | undefined>(undefined)

    const role = record?.Role || formValues.Role

    const showPermissions = useMemo(() => {
        return (
            !access.permissionWriteRestrictions?.find((restriction) => restriction.userRole === permissions.Role) ||
            access.permissionWriteRestrictions?.find(
                (restriction) => restriction.userRole === permissions.Role && restriction.recordRole.includes(role),
            )
        )
    }, [permissions, record, form.watch("Role")])

    useEffect(() => {
        const load = async () => {
            if (
                operation === "update" &&
                id &&
                collectionPermissions.auth &&
                originalRecord &&
                record?.User_ID &&
                (!permissionsLoaded.current || record?.User_ID !== originalRecord?.User_ID) &&
                !isLoading?.current &&
                showPermissions
            ) {
                unsubscribe.current?.()
                permissionsLoaded.current = true
                const unsubscribePermissions = onSnapshot(
                    doc(db, "tenants", tenantId, "system_user_permissions", record.User_ID),
                    { includeMetadataChanges: true },
                    (doc) => {
                        if (doc.metadata.fromCache) return
                        const permissionsData = doc.data() as StokerPermissions
                        if (permissionsData) {
                            resetPermissions()

                            for (const collection of Object.values(schema.collections)) {
                                if (permissionsData.collections?.[collection.labels.collection]) {
                                    const collectionPermissions =
                                        permissionsData.collections[collection.labels.collection]
                                    if (collectionPermissions.auth) {
                                        form.setValue(`auth-${collection.labels.collection}`, true, {
                                            shouldDirty: false,
                                        })
                                    }
                                    if (collectionPermissions.operations) {
                                        form.setValue(
                                            `operations-${collection.labels.collection}`,
                                            collectionPermissions.operations,
                                            { shouldDirty: false },
                                        )
                                    }
                                    if (collectionPermissions.restrictEntities) {
                                        form.setValue(`restrict-${collection.labels.collection}`, true, {
                                            shouldDirty: false,
                                        })
                                    }
                                    if (collectionPermissions.recordOwner) {
                                        form.setValue(`attribute-${collection.labels.collection}-Record_Owner`, true, {
                                            shouldDirty: false,
                                        })
                                    }
                                    if (collectionPermissions.recordUser) {
                                        form.setValue(`attribute-${collection.labels.collection}-Record_User`, true, {
                                            shouldDirty: false,
                                        })
                                    }
                                    if (collectionPermissions.recordProperty) {
                                        form.setValue(
                                            `attribute-${collection.labels.collection}-Record_Property`,
                                            true,
                                            { shouldDirty: false },
                                        )
                                    }
                                    if (collectionPermissions.individualEntities) {
                                        const assignment = collection.access.entityRestrictions?.restrictions?.find(
                                            (restriction) =>
                                                restriction.roles.some(
                                                    (role) =>
                                                        role.role === record?.Role && restriction.type === "Individual",
                                                ),
                                        )
                                        if (assignment) {
                                            collectionPermissions.individualEntities.map(async (entity) => {
                                                if (
                                                    // eslint-disable-next-line security/detect-object-injection
                                                    prevEntities.current?.[
                                                        `accessible-${collection.labels.collection}-${collection.labels.collection}`
                                                    ]?.[entity]
                                                ) {
                                                    const currentValue = form.getValues(
                                                        `accessible-${collection.labels.collection}-${collection.labels.collection}`,
                                                    )
                                                    form.setValue(
                                                        `accessible-${collection.labels.collection}-${collection.labels.collection}`,
                                                        {
                                                            ...currentValue,
                                                            [entity]:
                                                                // eslint-disable-next-line security/detect-object-injection
                                                                prevEntities.current?.[
                                                                    `accessible-${collection.labels.collection}-${collection.labels.collection}`
                                                                ]?.[entity],
                                                        },
                                                        { shouldDirty: false },
                                                    )
                                                    return
                                                }
                                                const relationFields = getRelationFields(collection)
                                                // TODO: subcollection support
                                                const record = await getOne([collection.labels.collection], entity, {
                                                    noEmbeddingFields: true,
                                                    relations: { fields: relationFields, depth: 1 },
                                                })
                                                if (record) {
                                                    const currentValue = form.getValues(
                                                        `accessible-${collection.labels.collection}-${collection.labels.collection}`,
                                                    )
                                                    form.setValue(
                                                        `accessible-${collection.labels.collection}-${collection.labels.collection}`,
                                                        { ...currentValue, [record.id]: record },
                                                        { shouldDirty: false },
                                                    )
                                                }
                                            })
                                        }
                                    }
                                    if (collectionPermissions.parentEntities) {
                                        const assignment = collection.access.entityRestrictions?.restrictions?.find(
                                            (restriction) =>
                                                restriction.roles.some(
                                                    (role) =>
                                                        role.role === record?.Role &&
                                                        (restriction.type === "Parent" ||
                                                            restriction.type === "Parent_Property"),
                                                ),
                                        )
                                        if (assignment?.type === "Parent" || assignment?.type === "Parent_Property") {
                                            const collectionField = getField(
                                                collection.fields,
                                                assignment?.collectionField,
                                            ) as RelationFieldType
                                            collectionPermissions.parentEntities.map(async (entity) => {
                                                if (
                                                    // eslint-disable-next-line security/detect-object-injection
                                                    prevEntities.current?.[
                                                        `accessible-${collection.labels.collection}-${collectionField.collection}`
                                                    ]?.[entity]
                                                ) {
                                                    const currentValue = form.getValues(
                                                        `accessible-${collection.labels.collection}-${collectionField.collection}`,
                                                    )
                                                    form.setValue(
                                                        `accessible-${collection.labels.collection}-${collectionField.collection}`,
                                                        {
                                                            ...currentValue,
                                                            [entity]:
                                                                // eslint-disable-next-line security/detect-object-injection
                                                                prevEntities.current?.[
                                                                    `accessible-${collection.labels.collection}-${collectionField.collection}`
                                                                ]?.[entity],
                                                        },
                                                        { shouldDirty: false },
                                                    )
                                                    return
                                                }
                                                const relationCollection =
                                                    schema.collections[collectionField.collection]
                                                const relationFields = getRelationFields(relationCollection)
                                                // TODO: subcollection support
                                                const record = await getOne([collectionField.collection], entity, {
                                                    noEmbeddingFields: true,
                                                    relations: { fields: relationFields, depth: 1 },
                                                })
                                                if (record) {
                                                    const currentValue = form.getValues(
                                                        `accessible-${collection.labels.collection}-${collectionField.collection}`,
                                                    )
                                                    form.setValue(
                                                        `accessible-${collection.labels.collection}-${collectionField.collection}`,
                                                        { ...currentValue, [record.id]: record },
                                                        { shouldDirty: false },
                                                    )
                                                }
                                            })
                                        }
                                    }
                                    if (collectionPermissions.parentPropertyEntities) {
                                        const assignment = collection.access.entityRestrictions?.restrictions?.find(
                                            (restriction) =>
                                                restriction.roles.some(
                                                    (role) =>
                                                        role.role === record?.Role &&
                                                        restriction.type === "Parent_Property",
                                                ),
                                        )
                                        if (assignment?.type === "Parent_Property") {
                                            const collectionField = getField(
                                                collection.fields,
                                                assignment?.collectionField,
                                            ) as RelationFieldType
                                            form.setValue(
                                                `accessible-${collection.labels.collection}-${collectionField.collection}`,
                                                collectionPermissions.parentPropertyEntities,
                                                { shouldDirty: false },
                                            )
                                        }
                                    }
                                }
                            }
                            setPrevState((prev) => ({
                                ...prev,
                                ...Object.fromEntries(
                                    Object.entries(form.getValues()).filter(
                                        ([key]) =>
                                            key.startsWith("auth-") ||
                                            key.startsWith("operations-") ||
                                            key.startsWith("attribute-") ||
                                            key.startsWith("restrict-") ||
                                            key.startsWith("accessible-"),
                                    ),
                                ),
                            }))
                        }
                    },
                )
                unsubscribe.current = unsubscribePermissions
            }
        }
        load()
    }, [record, originalRecord])

    const [isInitialized, setIsInitialized] = useState(false)

    useEffect(() => {
        const collectionAdminPath: ["collections", StokerCollection, "admin"] = [
            "collections",
            labels.collection,
            "admin",
        ]
        const initialize = async () => {
            const auth = getAuth()
            const user = auth.currentUser
            const idToken = await user?.getIdTokenResult()

            const [
                offlinePersistenceType,
                hidden,
                titles,
                meta,
                breadcrumbs,
                formUpload,
                formImages,
                offlineCreateDisabled,
                offlineUpdateDisabled,
                offlineDeleteDisabled,
                enableDuplicate,
                disableCreate,
                convert,
                formButtons,
                formLists,
            ] = await Promise.all([
                getCachedConfigValue(
                    globalConfig,
                    ["global", "auth", "offlinePersistenceType"],
                    [user, idToken?.claims],
                ),
                tryPromise(customization.admin?.hidden),
                getCachedConfigValue(customization, [...collectionAdminPath, "titles"]),
                getCachedConfigValue(customization, [...collectionAdminPath, "meta"]),
                getCachedConfigValue(customization, [...collectionAdminPath, "breadcrumbs"]),
                getCachedConfigValue(customization, [...collectionAdminPath, "formUpload"]),
                getCachedConfigValue(customization, [...collectionAdminPath, "formImages"]),
                getCachedConfigValue(customization, [
                    "collections",
                    labels.collection,
                    "custom",
                    "disableOfflineCreate",
                ]),
                getCachedConfigValue(customization, [
                    "collections",
                    labels.collection,
                    "custom",
                    "disableOfflineUpdate",
                ]),
                getCachedConfigValue(customization, [
                    "collections",
                    labels.collection,
                    "custom",
                    "disableOfflineDelete",
                ]),
                getCachedConfigValue(customization, [...collectionAdminPath, "duplicate"]),
                getCachedConfigValue(customization, [...collectionAdminPath, "hideCreate"], [parentCollection], true),
                getCachedConfigValue(customization, [...collectionAdminPath, "convert"]),
                getCachedConfigValue(customization, [...collectionAdminPath, "formButtons"]),
                getCachedConfigValue(customization, [...collectionAdminPath, "formLists"]),
            ])

            setOfflinePersistenceType(offlinePersistenceType)
            setHidden(!!hidden)
            setCollectionTitle(titles?.collection || labels.collection)
            setRecordTitle(titles?.record || labels.record)
            setMeta(meta)
            setBreadcrumbs(breadcrumbs)
            setFormUploadEnabled(
                Array.isArray(formUpload) ? !!permissions?.Role && formUpload.includes(permissions.Role) : !!formUpload,
            )
            setFormImagesEnabled(!!formImages)
            setIsOfflineCreateDisabled(offlineCreateDisabled)
            setIsOfflineUpdateDisabled(offlineUpdateDisabled)
            setIsOfflineDeleteDisabled(offlineDeleteDisabled)
            setEnableDuplicate(
                Array.isArray(enableDuplicate)
                    ? !!permissions?.Role && enableDuplicate.includes(permissions.Role)
                    : !!enableDuplicate,
            )
            setDisableCreate(!!disableCreate)
            setConvert(convert)

            const formButtonsTyped = formButtons as FormButton[] | undefined
            if (formButtonsTyped && formButtonsTyped.length > 0) {
                formButtonsTyped.forEach((button: FormButton) => {
                    button.setIsLoading = (isLoading: boolean) => {
                        if (!record) return
                        if (isLoading) {
                            setGlobalLoading("+", record.id)
                        } else {
                            setGlobalLoading("-", record.id)
                        }
                    }
                })
            }
            setFormButtons(formButtonsTyped)
            setFormLists(formLists)

            const collectionTitlePromises = Object.values(schema.collections).map(async (collection) => {
                const collectionCustomization = getCollectionConfigModule(collection.labels.collection)
                const collectionTitles = await getCachedConfigValue(collectionCustomization, [
                    "collections",
                    collection.labels.collection,
                    "admin",
                    "titles",
                ])
                return { collection, titles: collectionTitles }
            })
            const permissionTitlePromises = Object.values(schema.collections).map(async (collection) => {
                const collectionCustomization = getCollectionConfigModule(collection.labels.collection)
                const collectionTitles = await tryPromise(collectionCustomization.admin?.titles, ["permissions"])
                return { collection, titles: collectionTitles }
            })

            const collectionTitleResults = await Promise.all(collectionTitlePromises)
            const permissionTitleResults = await Promise.all(permissionTitlePromises)

            collectionTitleResults.forEach(({ collection, titles: collectionTitles }) => {
                setAllTitles((prev) => ({
                    ...prev,
                    [collection.labels.collection]: collectionTitles?.collection || collection.labels.collection,
                }))
                setAllRecordTitles((prev) => ({
                    ...prev,
                    [collection.labels.collection]: collectionTitles?.record || collection.labels.record,
                }))
            })
            permissionTitleResults.forEach(({ collection, titles: collectionTitles }) => {
                setPermissionsTitles((prev) => ({
                    ...prev,
                    [collection.labels.collection]: collectionTitles?.collection || collection.labels.collection,
                }))
            })

            if (operation === "create" && offlinePersistenceType && ["ALL", "WRITE"].includes(offlinePersistenceType)) {
                const draft = localStorage.getItem(draftStorageKey)
                if (draft) {
                    const parsedDraft = JSON.parse(draft)
                    if (parsedDraft && Object.keys(parsedDraft).length > 0) {
                        setDraftData(parsedDraft)
                        setShowDraftDialog(true)
                    }
                }
            }
            setIsInitialized(true)
            if (!onFormOpenCalledRef.current && operation === "create" && customization.admin?.onFormOpen) {
                record ||= {} as StokerRecord
                const recordClone = cloneDeep(record)
                await customization.admin?.onFormOpen("create", record, parentCollection, parentRecord)
                const recordKeys = Object.keys(record) as Array<keyof typeof record>
                for (const key of recordKeys) {
                    // eslint-disable-next-line security/detect-object-injection
                    if (!recordClone[key]) {
                        // eslint-disable-next-line security/detect-object-injection
                        form.setValue(key as string, record[key], { shouldDirty: false })
                    }
                }
                onFormOpenCalledRef.current = true
            }
        }
        initialize()
        return () => unsubscribe.current?.()
    }, [])

    useEffect(() => {
        const loadImages = async () => {
            if (!formImagesEnabled || operation !== "update" || !record || isOffline) return
            const imageFieldUrls = fields
                .filter((field) => {
                    if (field.type !== "String") return false
                    const fieldCustomization = getFieldCustomization(field, customization)
                    return tryFunction(fieldCustomization.admin?.image)
                })
                .map((field) => {
                    return record?.[field.name]
                })
            try {
                const items = await getFiles("", record)
                const imageItems = items.filter((item) => {
                    return !item.isFolder && /\.(png|jpe?g|gif|webp|svg)$/i.test(item.name)
                })
                const urls = await Promise.all(
                    imageItems.map(async (item) => {
                        const url = await getDownloadURL(ref(storage, item.fullPath))
                        return url
                    }),
                )
                setCarouselImages(urls.filter((url) => !imageFieldUrls.includes(url)))
            } finally {
                setCarouselLoading(false)
            }
        }
        loadImages()
    }, [formImagesEnabled, record?.id, isOffline])

    const scrollCarousel = useCallback((direction: "left" | "right") => {
        const el = carouselRef.current
        if (!el) return
        const scrollAmount = el.clientWidth * 0.8
        el.scrollBy({ left: direction === "left" ? -scrollAmount : scrollAmount, behavior: "smooth" })
    }, [])

    const suppressDraftSaveRef = useRef(false)
    const onValidFiredRef = useRef(false)

    const previous = useRef<StokerRecord | undefined>(undefined)
    const autoSave = useRef<() => void>(() => {})
    const autoSaveTimeout = useRef<NodeJS.Timeout>()
    const serverUpdatedFields = useRef(new Set<string>())

    useEffect(() => () => clearTimeout(autoSaveTimeout.current), [])

    useEffect(() => {
        if (!(suppressDraftSaveRef?.current || !isDirty)) {
            if (
                isInitialized &&
                operation === "create" &&
                offlinePersistenceType &&
                ["ALL", "WRITE"].includes(offlinePersistenceType)
            ) {
                const currentTabId = getTabId()
                const existingDraft = localStorage.getItem(draftStorageKey)
                const draftOwner = localStorage.getItem(draftOwnerStorageKey)

                if (!existingDraft || draftOwner === currentTabId) {
                    const valuesClone = cloneDeep(formValues)
                    serializeTimestamps(valuesClone)
                    if (collection.auth) {
                        delete valuesClone.User_ID
                        delete valuesClone.password
                        delete valuesClone.passwordConfirm
                    }
                    localStorage.setItem(draftStorageKey, JSON.stringify(valuesClone))
                    localStorage.setItem(draftOwnerStorageKey, currentTabId)
                }
            }
        }

        setTimeout(() => {
            if (isInitialized && (operation === "create" || operation === "update") && customization.admin?.onChange) {
                tryPromise(customization.admin.onChange, [
                    operation,
                    cloneDeep(form.getValues()) as StokerRecord,
                    previous.current as StokerRecord,
                ]).then((updatedRecord: StokerRecord) => {
                    if (updatedRecord && !isEqual(updatedRecord, formValues)) {
                        Object.entries(updatedRecord).forEach(([key, value]) => {
                            form.setValue(key, value)
                        })
                    }
                })
            }
            if (isInitialized && operation === "update" && previous.current) {
                const values = form.getValues() as StokerRecord
                const autoSaveField = fields.find(
                    (field) =>
                        !serverUpdatedFields.current.has(field.name) &&
                        !isEqual(values[field.name], previous.current?.[field.name]) &&
                        !isEqual(values[field.name], prevState[field.name]) &&
                        !!tryFunction(getFieldCustomization(field, customization).admin?.autoSave, [values]),
                )
                if (autoSaveField) {
                    const isTyped =
                        autoSaveField.type === "Number" || (autoSaveField.type === "String" && !autoSaveField.values)
                    clearTimeout(autoSaveTimeout.current)
                    autoSaveTimeout.current = setTimeout(() => autoSave.current(), isTyped ? 1000 : 0)
                }
            }
            serverUpdatedFields.current.clear()
            previous.current = cloneDeep(form.getValues()) as StokerRecord
        }, 0)
    }, [form.watch()])

    const recordLoaded = useRef(false)
    const lastAppliedRecord = useRef<StokerRecord | undefined>(undefined)

    useEffect(() => {
        ;(async () => {
            if (operation !== "update" || isLoading?.current) return
            if (!record) {
                form.reset({})
                return
            }
            for (const field of fields) {
                if (field.type === "Embedding") continue
                const liveUpdate = await getCachedConfigValue(customization, [
                    "collections",
                    labels.collection,
                    "admin",
                    "live",
                ])
                const fieldCustomization = getFieldCustomization(field, customization)
                const admin = fieldCustomization.admin
                const fieldLiveUpdate = await tryPromise(admin?.live)
                const changedOnServer =
                    !recordLoaded.current || !isEqual(lastAppliedRecord.current?.[field.name], record[field.name])
                const removedOnServer =
                    recordLoaded.current &&
                    (liveUpdate || fieldLiveUpdate) &&
                    record[field.name] === undefined &&
                    lastAppliedRecord.current?.[field.name] !== undefined
                if (
                    ((liveUpdate || fieldLiveUpdate) && changedOnServer) ||
                    (!recordLoaded.current && !(auth && field.name === "User_ID")) ||
                    (softDelete && field.name === softDelete?.archivedField) ||
                    (field.type === "Number" && field.autoIncrement)
                ) {
                    if (record[field.name] === undefined && !removedOnServer) continue
                    if (!isEqual(form.getValues(field.name), record[field.name])) {
                        serverUpdatedFields.current.add(field.name)
                    }
                    form.setValue(field.name, record[field.name])
                    if (recordLoaded.current) {
                        setPrevState((prev) => ({
                            ...prev,
                            [field.name]: record?.[field.name],
                        }))
                        setOriginalRecord((prev) => {
                            if (!prev) return record
                            return {
                                ...prev,
                                [field.name]: record?.[field.name],
                            }
                        })
                    }
                }
            }
            lastAppliedRecord.current = record
            recordLoaded.current = true
        })()
    }, [record])

    useEffect(() => {
        if (isInitialized) {
            const valuesClone = cloneDeep(formValues)
            const prevStateClone = cloneDeep(prevState)
            Object.keys(valuesClone || {}).forEach((key) => {
                if (
                    key.startsWith("operations-") ||
                    key.startsWith("restrict-") ||
                    key.startsWith("auth-") ||
                    key.startsWith("accessible-") ||
                    key.startsWith("attribute-")
                ) {
                    // eslint-disable-next-line security/detect-object-injection
                    delete valuesClone[key]
                }
            })
            delete valuesClone.User_ID
            Object.keys(prevStateClone || {}).forEach((key) => {
                if (
                    key.startsWith("operations-") ||
                    key.startsWith("restrict-") ||
                    key.startsWith("auth-") ||
                    key.startsWith("accessible-") ||
                    key.startsWith("attribute-")
                ) {
                    // eslint-disable-next-line security/detect-object-injection
                    delete prevStateClone[key]
                }
            })
            fields.forEach((field) => {
                if (field.type === "Map" && valuesClone[field.name] instanceof Delta && valuesClone[field.name].ops) {
                    if (
                        isEqual(valuesClone[field.name].ops, prevStateClone[field.name]?.ops) ||
                        (valuesClone[field.name].ops.length === 1 &&
                            valuesClone[field.name].ops[0].insert === "\n" &&
                            !prevStateClone[field.name]?.ops)
                    ) {
                        prevStateClone[field.name] = valuesClone[field.name]
                    }
                }
                if (isRelationField(field)) {
                    if (valuesClone[field.name]) {
                        valuesClone[field.name] = Object.keys(valuesClone[field.name]).sort()
                    }
                    if (prevStateClone[field.name]) {
                        prevStateClone[field.name] = Object.keys(prevStateClone[field.name]).sort()
                    }
                }
                if (field.type === "Computed") {
                    delete valuesClone[field.name]
                    delete prevStateClone[field.name]
                }
            })
            delete prevStateClone.User_ID
            removeEmptyStrings(collection, valuesClone)
            removeEmptyStrings(collection, prevStateClone)
            systemFields.forEach((field) => {
                // eslint-disable-next-line security/detect-object-injection
                delete valuesClone[field]
                // eslint-disable-next-line security/detect-object-injection
                delete prevStateClone[field]
            })
            const dirtyState =
                !isEqual(prevStateClone, valuesClone) &&
                !(Object.keys(valuesClone || {}).length === 0 && Object.keys(prevStateClone || {}).length === 0)
            setIsDirty(dirtyState)
            if (operation === "update") {
                setIsDuplicate(false)
            }
        }
    }, [form, formValues, prevState])

    const handleSubmit = useCallback(
        async (values: z.infer<typeof formSchema>) => {
            const submittedValues: typeof values = {
                ...values,
                ...(auth && originalRecord?.User_ID ? { User_ID: originalRecord.User_ID } : {}),
            }
            for (const field of fields) {
                const fieldCustomization = getFieldCustomization(field, customization)
                const label = tryFunction(fieldCustomization.admin?.label, [submittedValues]) || field.name
                const overrideFormRequiredValidation =
                    operation !== "update-many" &&
                    tryFunction(fieldCustomization.admin?.overrideFormRequiredValidation, [
                        operation,
                        submittedValues,
                        prevState,
                    ])
                const value = submittedValues[field.name]
                let hasValue = false
                switch (field.type) {
                    case "Map":
                        hasValue =
                            value instanceof Delta
                                ? !(value.ops.length === 1 && value.ops[0].insert === "\n")
                                : !!value && Object.keys(value).length > 0
                        break
                    case "Boolean":
                        hasValue = typeof value === "boolean"
                        break
                    default:
                        hasValue = !!value
                }
                if (overrideFormRequiredValidation && !hasValue) {
                    setError(`"${label}" is required`)
                    return
                }

                if (
                    operation !== "update-many" &&
                    hasMapSubFields(field, customization) &&
                    tryFunction(fieldCustomization.admin?.condition?.form, [operation, submittedValues]) !== false
                ) {
                    const subFields = getMapSubFields(field, customization, submittedValues, operation) || []
                    const missingSubFields = subFields.filter((subField) => {
                        const isRequired = tryFunction(subField.admin?.overrideFormRequiredValidation, [
                            operation,
                            submittedValues,
                            prevState,
                        ])
                        const subFieldValue = value?.[subField.name]
                        return isRequired && [undefined, null, ""].includes(subFieldValue)
                    })
                    if (missingSubFields.length > 0) {
                        for (const subField of missingSubFields) {
                            form.setError(`${field.name}.${subField.name}`, { type: "required", message: "Required" })
                        }
                        const subFieldLabel =
                            tryFunction(missingSubFields[0].admin?.label, [submittedValues]) || missingSubFields[0].name
                        setError(
                            missingSubFields.length === 1
                                ? `"${subFieldLabel}" is required`
                                : `"${subFieldLabel}" and ${missingSubFields.length - 1} more required field(s) are missing`,
                        )
                        return
                    }
                }

                if (operation === "create" && tryFunction(fieldCustomization.admin?.image)) {
                    delete values[field.name]
                }

                const userClaims = getCurrentUser()?.token.claims ?? {}
                if (
                    field.access &&
                    permissions?.Role &&
                    !privateFieldAccess(field, permissions, collection, userClaims)
                ) {
                    delete values[field.name]
                }
                if (
                    operation === "create" &&
                    field.restrictCreate &&
                    !restrictCreateAccess(field, permissions, collection.labels.collection, userClaims)
                ) {
                    delete values[field.name]
                }
                if (
                    operation === "update" &&
                    field.restrictUpdate &&
                    !restrictUpdateAccess(field, permissions, collection.labels.collection, userClaims)
                ) {
                    delete values[field.name]
                }

                if (field.name in values && (values[field.name] === null || values[field.name] === undefined)) {
                    if (originalRecord?.[field.name]) {
                        values[field.name] = deleteField()
                    } else {
                        delete values[field.name]
                    }
                }
            }

            let userData: UserData | undefined
            if (values.operation) {
                userData = {
                    operation: values.operation,
                    password: values.password,
                    passwordConfirm: values.passwordConfirm,
                    permissions: {
                        Role: record?.Role || originalRecord?.Role,
                        collections: {},
                    },
                }

                const role = record?.Role || values.Role

                for (const permissionsCollection of Object.values(schema.collections)) {
                    if (!userData.permissions?.collections) continue

                    const permissionWriteRestriction = access.permissionWriteRestrictions?.find(
                        (restriction) =>
                            restriction.userRole === permissions.Role && restriction.recordRole.includes(role),
                    )
                    const collectionPermissionWriteRestrictions = permissionWriteRestriction?.collections.find(
                        (collection) => collection.collection === permissionsCollection.labels.collection,
                    )
                    if (permissionWriteRestriction && !collectionPermissionWriteRestrictions) {
                        delete values[`operations-${permissionsCollection.labels.collection}`]
                        continue
                    }

                    if (
                        !collectionAccess(
                            "Read",
                            permissions.collections?.[permissionsCollection.labels.collection] as CollectionPermissions,
                        )
                    ) {
                        continue
                    }

                    userData.permissions.collections[permissionsCollection.labels.collection] = {
                        operations: [],
                    }
                    if (
                        values[`auth-${permissionsCollection.labels.collection}`] ||
                        (permissionsCollection.access.auth?.roles?.includes(role) &&
                            !permissionsCollection.access.auth?.assignable?.includes(role))
                    ) {
                        userData.permissions.collections[permissionsCollection.labels.collection].auth = true
                    }
                    delete values[`auth-${permissionsCollection.labels.collection}`]
                    if (values[`operations-${permissionsCollection.labels.collection}`]) {
                        userData.permissions.collections[permissionsCollection.labels.collection].operations =
                            values[`operations-${permissionsCollection.labels.collection}`]
                    }
                    delete values[`operations-${permissionsCollection.labels.collection}`]
                    if (
                        values[`restrict-${permissionsCollection.labels.collection}`] === true ||
                        (permissionsCollection.access.entityRestrictions?.restrictions?.some((restriction) =>
                            restriction.roles.some((restrictionRole) => restrictionRole.role === role),
                        ) &&
                            !permissionsCollection.access.entityRestrictions?.assignable?.some(
                                (restrictionRole) => restrictionRole === role,
                            )) ||
                        collectionPermissionWriteRestrictions?.restrictEntities
                    ) {
                        userData.permissions.collections[permissionsCollection.labels.collection].restrictEntities =
                            true
                    }
                    delete values[`restrict-${permissionsCollection.labels.collection}`]
                    permissionsCollection.access.attributeRestrictions?.forEach((restriction) => {
                        if (!userData?.permissions?.collections) return
                        const roleConfig = restriction.roles.find((restrictionRole) => restrictionRole.role === role)
                        if (roleConfig) {
                            if (
                                values[`attribute-${permissionsCollection.labels.collection}-${restriction.type}`] ===
                                    true ||
                                !roleConfig.assignable ||
                                collectionPermissionWriteRestrictions?.attributeRestrictions?.includes(restriction.type)
                            ) {
                                if (restriction.type === "Record_Owner") {
                                    userData.permissions.collections[
                                        permissionsCollection.labels.collection
                                    ].recordOwner = { active: true }
                                } else if (restriction.type === "Record_User") {
                                    userData.permissions.collections[
                                        permissionsCollection.labels.collection
                                    ].recordUser = { active: true }
                                } else if (restriction.type === "Record_Property") {
                                    userData.permissions.collections[
                                        permissionsCollection.labels.collection
                                    ].recordProperty = { active: true }
                                }
                            }
                        }
                        delete values[`attribute-${permissionsCollection.labels.collection}-${restriction.type}`]
                    })
                    permissionsCollection.access.entityRestrictions?.restrictions?.forEach((restriction) => {
                        if (!userData?.permissions?.collections) return
                        if (restriction.roles.some((restrictionRole) => restrictionRole.role === role)) {
                            if (restriction.type === "Individual") {
                                const accessibleKey = `accessible-${permissionsCollection.labels.collection}-${permissionsCollection.labels.collection}`
                                // eslint-disable-next-line security/detect-object-injection
                                const accessibleValue = values[accessibleKey] as string[] | undefined
                                if (accessibleValue) {
                                    userData.permissions.collections[
                                        permissionsCollection.labels.collection
                                    ].individualEntities = Object.keys(accessibleValue)
                                    // eslint-disable-next-line security/detect-object-injection
                                    delete values[accessibleKey]
                                } else {
                                    userData.permissions.collections[
                                        permissionsCollection.labels.collection
                                    ].individualEntities = []
                                }
                            }
                            if (restriction.type === "Parent") {
                                const collectionField = getField(
                                    permissionsCollection.fields,
                                    restriction.collectionField,
                                ) as RelationFieldType
                                const accessibleKey = `accessible-${permissionsCollection.labels.collection}-${collectionField.collection}`
                                // eslint-disable-next-line security/detect-object-injection
                                const accessibleValue = values[accessibleKey] as string[] | undefined
                                if (accessibleValue) {
                                    userData.permissions.collections[
                                        permissionsCollection.labels.collection
                                    ].parentEntities = Object.keys(accessibleValue)
                                    // eslint-disable-next-line security/detect-object-injection
                                    delete values[accessibleKey]
                                } else {
                                    userData.permissions.collections[
                                        permissionsCollection.labels.collection
                                    ].parentEntities = []
                                }
                            }
                            if (restriction.type === "Parent_Property") {
                                const collectionField = getField(
                                    permissionsCollection.fields,
                                    restriction.collectionField,
                                ) as RelationFieldType
                                const accessibleKey = `accessible-${permissionsCollection.labels.collection}-${collectionField.collection}`
                                // eslint-disable-next-line security/detect-object-injection
                                const accessibleValue = values[accessibleKey] as Record<string, string[]> | undefined
                                if (accessibleValue) {
                                    userData.permissions.collections[
                                        permissionsCollection.labels.collection
                                    ].parentPropertyEntities = accessibleValue
                                    // eslint-disable-next-line security/detect-object-injection
                                    delete values[accessibleKey]
                                } else {
                                    userData.permissions.collections[
                                        permissionsCollection.labels.collection
                                    ].parentPropertyEntities = {}
                                }
                            }
                        }
                    })
                }
            } else {
                Object.keys(values).forEach((key) => {
                    if (
                        key.startsWith("operations-") ||
                        key.startsWith("restrict-") ||
                        key.startsWith("auth-") ||
                        key.startsWith("accessible-") ||
                        key.startsWith("attribute-")
                    ) {
                        // eslint-disable-next-line security/detect-object-injection
                        delete values[key]
                    }
                })
            }
            if (values.operation === "delete" && userData?.permissions) {
                delete userData.permissions
            }
            delete values.operation
            delete values.password
            delete values.passwordConfirm
            for (const field of fields) {
                if (field.type === "Number" && field.autoIncrement) {
                    delete values[field.name]
                }
            }

            const recordToSave = cloneDeep(values) as Partial<StokerRecord>
            const prevStateToSave = cloneDeep(prevState)
            for (const key in recordToSave) {
                if (!Object.prototype.hasOwnProperty.call(recordToSave, key)) {
                    continue
                }
                // eslint-disable-next-line security/detect-object-injection
                if (isEqual(recordToSave[key], prevStateToSave?.[key])) {
                    // eslint-disable-next-line security/detect-object-injection
                    delete recordToSave[key]
                }
            }

            const offlineDisabled = await isOfflineDisabledSync(
                operation === "update-many" ? "update" : operation,
                collection,
                operation === "update" || operation === "update-many"
                    ? { ...recordToSave, User_ID: originalRecord?.User_ID ?? values.User_ID }
                    : values,
                userData,
            )
            if (offlineDisabled) {
                alert(`You are offline and cannot ${operation} this record.`)
                return
            }

            if (operation === "create") {
                const serverWrite = isServerCreate(collection, userData)
                const docId = doc(dbCollection(db, "tenants", tenantId, labels.collection)).id
                onValidFiredRef.current = false

                setGlobalLoading("+", docId, serverWrite, !(serverWrite || isServerReadOnly))
                if (serverWrite || isServerReadOnly) {
                    setIsAddingServer(true)
                }

                const onValid = () => {
                    if (!(serverWrite || isServerReadOnly)) {
                        onValidFiredRef.current = true
                        toast({
                            // eslint-disable-next-line security/detect-object-injection
                            description: `${recordTitle} ${values[recordTitleField] ? values[recordTitleField] : ""} created.`,
                        })
                        suppressDraftSaveRef.current = true
                        removeDraft(resolvedDraftKey)
                        if (onSuccess) onSuccess({ ...recordToSave, id: docId, Collection_Path: path } as StokerRecord)
                    }
                }

                addRecord(path, recordToSave, {
                    user: userData as UserData & { password: string; passwordConfirm: string },
                    id: docId,
                    onValid,
                    onAsyncPreWrite,
                })
                    .then((record: Partial<StokerRecord>) => {
                        if (serverWrite || isServerReadOnly) {
                            toast({
                                // eslint-disable-next-line security/detect-object-injection
                                description: `${recordTitle} ${record[recordTitleField] ? record[recordTitleField] : ""} created successfully.`,
                            })
                            suppressDraftSaveRef.current = true
                            removeDraft(resolvedDraftKey)
                        }
                        if (userData) {
                            form.setValue("operation", undefined, { shouldDirty: false })
                            form.setValue("password", "", { shouldDirty: false })
                            form.setValue("passwordConfirm", "", { shouldDirty: false })
                        }

                        if (serverWrite || isServerReadOnly) {
                            if (onSuccess)
                                onSuccess({ ...recordToSave, id: docId, Collection_Path: path } as StokerRecord)
                        }
                        if (onCommit) onCommit({ ...recordToSave, id: docId, Collection_Path: path } as StokerRecord)
                    })
                    .then(async () => {
                        if (queuedUploads.length > 0) {
                            for (const upload of queuedUploads) {
                                await uploadFilesToRecord(
                                    docId,
                                    upload.files,
                                    upload.permissions,
                                    upload.customFilename,
                                )
                            }
                            setQueuedUploads([])
                        }
                        const basePath = computeBasePath(docId)
                        for (const [fieldName, imageInfo] of Object.entries(queuedImageUploads)) {
                            const { file, permissions: imagePermissions } = imageInfo
                            const filename = file.name
                            await uploadFilesToRecord(docId, [file], imagePermissions, filename)
                            const filePath = `${basePath}/${filename}`
                            const storageRef = ref(storage, filePath)
                            const url = await getDownloadURL(storageRef)
                            await updateRecord(path, docId, { [fieldName]: url }, { originalRecord, onAsyncPreWrite })
                        }
                        setQueuedImageUploads({})
                    })
                    .then(() => {
                        setError(null)
                    })
                    .catch((error) => {
                        console.error(error)
                        const message = error.message.replace("VALIDATION_ERROR: ", "")
                        if (!onValidFiredRef.current) {
                            setError(message)
                        } else {
                            toast({
                                description: message,
                                variant: "destructive",
                                ...(error.message.includes("VALIDATION_ERROR") ? { duration: 10000000 } : {}),
                            })
                        }
                    })
                    .finally(() => {
                        if (serverWrite || isServerReadOnly) {
                            setIsAddingServer(false)
                        }
                        setGlobalLoading("-", docId, undefined, !(serverWrite || isServerReadOnly))
                    })
            } else if (operation === "update") {
                if (!id) {
                    setError("No ID provided for update operation")
                    return
                }
                const serverWrite = isServerUpdate(collection, recordToSave, userData, originalRecord)
                const optimisticUpdate = {
                    ...(originalRecord ?? record),
                    ...cloneDeep(recordToSave),
                    id,
                } as StokerRecord
                setOptimisticUpdate(labels.collection, optimisticUpdate)

                setGlobalLoading("+", id, serverWrite, !(serverWrite || isServerReadOnly))
                setIsSaving(true)

                for (const field of fields) {
                    if (isRelationField(field)) {
                        const originalValue = cloneDeep(originalRecord?.[field.name])
                        const newValue = cloneDeep(recordToSave[field.name])
                        if (isEqual(Object.keys(originalValue || {}), Object.keys(newValue || {}))) {
                            delete recordToSave[field.name]
                        }
                    }
                }

                const finalRecord = { ...originalRecord, ...cloneDeep(recordToSave) } as StokerRecord

                updateRecord(path, id, cloneDeep(recordToSave), {
                    user: userData as UserData & { operation: "create" | "update" | "delete" },
                    originalRecord,
                    onAsyncPreWrite,
                })
                    .then(async () => {
                        if (serverWrite || isServerReadOnly) {
                            toast({
                                // eslint-disable-next-line security/detect-object-injection
                                description: `${recordTitle} ${recordTitleField ? finalRecord[recordTitleField] : id} updated successfully.`,
                            })
                        }
                        await getOriginalRecord()
                        setPrevState((prev) => {
                            const newPrevState = { ...prev }
                            for (const [key, value] of Object.entries(recordToSave)) {
                                if (
                                    systemFields.includes(key as SystemField) ||
                                    key.endsWith("_Lowercase") ||
                                    key.endsWith("_Array") ||
                                    key.endsWith("_Single")
                                ) {
                                    continue
                                }
                                if (value instanceof FieldValue) {
                                    // eslint-disable-next-line security/detect-object-injection
                                    delete newPrevState[key]
                                } else {
                                    // eslint-disable-next-line security/detect-object-injection
                                    newPrevState[key] = cloneDeep(value)
                                }
                            }
                            return newPrevState
                        })
                        setFormSavedKey((prev) => prev + 1)
                        setError(null)
                        if (userData) {
                            form.setValue("operation", undefined, { shouldDirty: false })
                            form.setValue("password", "", { shouldDirty: false })
                            form.setValue("passwordConfirm", "", { shouldDirty: false })
                        }
                    })
                    .catch((error) => {
                        console.error(error)
                        setError(error.message.replace("VALIDATION_ERROR: ", ""))
                    })
                    .finally(() => {
                        removeOptimisticUpdate(labels.collection, id)
                        // Prevent disabled button UI flicker
                        setTimeout(() => {
                            setGlobalLoading("-", id, undefined, !(serverWrite || isServerReadOnly))
                            setIsSaving(false)
                        }, 0)
                    })
                if (!serverWrite && !isServerReadOnly) {
                    removeCacheOptimistic(collection, finalRecord)
                    toast({
                        // eslint-disable-next-line security/detect-object-injection
                        description: `${recordTitle} ${recordTitleField ? finalRecord[recordTitleField] : id} updated.`,
                    })
                }
            } else if (operation === "update-many") {
                if (!rowSelection || rowSelection.length === 0) {
                    setError("No records selected for update operation")
                    return
                }

                const recordsToUpdate = rowSelection.filter((selectedRecord) => selectedRecord.id)

                recordsToUpdate.forEach((selectedRecord) => {
                    setOptimisticUpdate(labels.collection, {
                        ...selectedRecord,
                        ...cloneDeep(recordToSave),
                    } as StokerRecord)
                })

                const BATCH_SIZE = 5
                const runUpdates = async () => {
                    for (let i = 0; i < recordsToUpdate.length; i += BATCH_SIZE) {
                        const batch = recordsToUpdate.slice(i, i + BATCH_SIZE)
                        const batchPromises = batch.map((selectedRecord) => {
                            const serverWrite = isServerUpdate(collection, recordToSave, undefined, selectedRecord)
                            setGlobalLoading("+", selectedRecord.id, serverWrite, !(serverWrite || isServerReadOnly))

                            return updateRecord(path, selectedRecord.id, cloneDeep(recordToSave), {
                                originalRecord: selectedRecord,
                                onAsyncPreWrite,
                            })
                                .catch((error) => {
                                    console.error(`Failed to update record ${selectedRecord.id}:`, error)
                                    toast({
                                        // eslint-disable-next-line security/detect-object-injection
                                        description: `${recordTitle} ${recordTitleField ? selectedRecord[recordTitleField] : selectedRecord.id} failed to update.`,
                                        variant: "destructive",
                                    })
                                })
                                .finally(() => {
                                    removeOptimisticUpdate(labels.collection, selectedRecord.id)
                                    setGlobalLoading(
                                        "-",
                                        selectedRecord.id,
                                        undefined,
                                        !(serverWrite || isServerReadOnly),
                                    )
                                    if (serverWrite || isServerReadOnly) {
                                        if (onSaveRecord) onSaveRecord()
                                    }
                                })
                        })
                        await Promise.all(batchPromises)
                    }
                }

                if (isServerReadOnly) {
                    await runUpdates()
                } else {
                    runUpdates()
                }

                rowSelection.forEach((selectedRecord) => {
                    const serverWrite = isServerUpdate(collection, recordToSave, undefined, selectedRecord)
                    if (!serverWrite && !isServerReadOnly) {
                        if (selectedRecord.id) {
                            removeCacheOptimistic(collection, {
                                ...selectedRecord,
                                ...cloneDeep(recordToSave),
                            } as StokerRecord)
                        }
                    }
                })

                toast({
                    description: `${rowSelection.length} ${recordTitle} records updated.`,
                })

                if (onSuccess) onSuccess()
            }
        },
        [
            form,
            formValues,
            prevState,
            originalRecord,
            id,
            isServerReadOnly,
            rowSelection,
            queuedUploads,
            queuedImageUploads,
            uploadFilesToRecord,
            computeBasePath,
            onAsyncPreWrite,
        ],
    )

    autoSave.current = () => {
        if (isUpdateDisabled || isGlobalLoading.has(id)) return
        form.handleSubmit(handleSubmit, (errors) => {
            console.error(errors)
        })()
    }

    const handleDelete = useCallback(async () => {
        if (!formValues) return
        const offlineDisabled = await isOfflineDisabledSync(
            operation === "update-many" ? "update" : operation,
            collection,
            formValues,
        )
        if (offlineDisabled) {
            alert(`You are offline and cannot ${operation} this record.`)
            return
        }

        if (!id) {
            setError("No ID provided for delete operation")
            return
        }
        const serverWrite = isServerDelete(collection, formValues as StokerRecord)

        setOptimisticDelete(labels.collection, id)

        setGlobalLoading("+", id, serverWrite, !(serverWrite || isServerReadOnly))

        deleteRecord(path, id)
            .then(() => {
                if (serverWrite || isServerReadOnly) {
                    toast({
                        // eslint-disable-next-line security/detect-object-injection
                        description: `${recordTitle} ${recordTitleField ? originalRecord?.[recordTitleField] : id} deleted successfully.`,
                    })
                }
            })
            .catch((error) => {
                if (error.message.includes("VALIDATION_ERROR")) {
                    toast({
                        description: error.message.replace("VALIDATION_ERROR: ", ""),
                        variant: "destructive",
                        duration: 10000000,
                    })
                } else {
                    toast({
                        // eslint-disable-next-line security/detect-object-injection
                        description: `${recordTitle} ${recordTitleField ? originalRecord?.[recordTitleField] : id} failed to delete.`,
                        variant: "destructive",
                    })
                }
            })
            .finally(() => {
                if (serverWrite || isServerReadOnly) {
                    removeOptimisticDelete(labels.collection, id)
                }
                setGlobalLoading("-", id, undefined, !(serverWrite || isServerReadOnly))
            })
        if (!serverWrite && !isServerReadOnly) {
            removeOptimisticDelete(labels.collection, id)
            toast({
                // eslint-disable-next-line security/detect-object-injection
                description: `${recordTitle} ${recordTitleField ? originalRecord?.[recordTitleField] : id} deleted.`,
            })
        }
        if (!(hidden && !fromRelationList) && !fromCalendar) {
            navigate(fromRelationList ? fromRelationList : `/${labels.collection?.toLowerCase()}`)
        } else if (fromCalendar) {
            navigate(-1)
        }
    }, [formValues, originalRecord, navigate, hidden, fromCalendar])

    const handleRestore = useCallback(async () => {
        if (!formValues) return
        const offlineDisabled = await isOfflineDisabledSync(
            operation === "update-many" ? "update" : operation,
            collection,
            formValues,
        )
        if (offlineDisabled) {
            alert(`You are offline and cannot ${operation} this record.`)
            return
        }

        if (!id) {
            setError("No ID provided for delete operation")
            return
        }
        const serverWrite = isServerDelete(collection, formValues as StokerRecord)

        setGlobalLoading("+", id, serverWrite, !(serverWrite || isServerReadOnly))

        if (softDeleteField && softDeleteTimestampField) {
            updateRecord(path, id, { [softDeleteField]: false, [softDeleteTimestampField]: deleteField() })
                .then(() => {
                    if (serverWrite || isServerReadOnly) {
                        toast({
                            // eslint-disable-next-line security/detect-object-injection
                            description: `${recordTitle} ${recordTitleField ? originalRecord?.[recordTitleField] : id} restored successfully.`,
                        })
                    }
                    if (isServerReadOnly) {
                        runViewTransition(() => navigate(`/${labels.collection.toLowerCase()}`))
                    }
                })
                .catch(() => {
                    toast({
                        // eslint-disable-next-line security/detect-object-injection
                        description: `${recordTitle} ${recordTitleField ? originalRecord?.[recordTitleField] : id} failed to restore.`,
                        variant: "destructive",
                    })
                })
                .finally(() => {
                    setGlobalLoading("-", id, undefined, !(serverWrite || isServerReadOnly))
                })
        }
        if (!(serverWrite || isServerReadOnly)) {
            toast({
                // eslint-disable-next-line security/detect-object-injection
                description: `${recordTitle} ${recordTitleField ? originalRecord?.[recordTitleField] : id} restored.`,
            })
        }
        if (!isServerReadOnly) {
            if (!(hidden && !fromRelationList) && !fromCalendar) {
                navigate(fromRelationList ? fromRelationList : `/${labels.collection?.toLowerCase()}`)
            } else if (fromCalendar) {
                navigate(-1)
            }
        }
    }, [formValues, originalRecord, navigate, hidden, fromCalendar])

    const revert = useCallback(() => {
        resetPermissions()
        form.reset(prevState)
        setFormResetKey((prev) => prev + 1)
    }, [form, prevState])

    useEffect(() => {
        if (!pendingGoToRecord || showDuplicateModal || showConvertModal) return
        goToRecord(pendingGoToRecord.collection, pendingGoToRecord.record)
        setPendingGoToRecord(undefined)
    }, [pendingGoToRecord, showDuplicateModal, showConvertModal])

    const duplicateRecord = useCallback(async () => {
        if (!formValues) return
        const record = cloneDeep(originalRecord) as Partial<StokerRecord>
        const globalConfig = getGlobalConfigModule()
        await runHooks("preDuplicate", globalConfig, customization, { data: record })
        const recordToDuplicate: Partial<StokerRecord> = {}
        for (const field of fields) {
            const fieldCustomization = getFieldCustomization(field, customization)
            const userClaims = getCurrentUser()?.token.claims ?? {}
            if (
                field.type !== "Computed" &&
                !(field.type === "Number" && field.autoIncrement) &&
                !(collection.auth && field.name === "User_ID") &&
                !tryFunction(fieldCustomization.admin?.image) &&
                restrictCreateAccess(field, permissions, collection.labels.collection, userClaims) &&
                fieldCustomization.custom?.initialValue === undefined
            ) {
                recordToDuplicate[field.name] = record[field.name]
            }
        }
        setDuplicateRecordData(recordToDuplicate)
        setIsDuplicate(true)
        setShowDuplicateModal(true)
    }, [formValues])

    const convertRecord = useCallback(
        async (targetCollection: CollectionSchema) => {
            if (!formValues || !originalRecord) return
            const targetPermissions = permissions?.collections?.[targetCollection.labels.collection] as
                CollectionPermissions | undefined
            if (!collectionAccess("Create", targetPermissions as CollectionPermissions)) return
            const record = cloneDeep(originalRecord) as Partial<StokerRecord>

            const convertConfig = convert?.find((convert) => convert.collection === targetCollection.labels.collection)
            if (!convertConfig) return
            if (convertConfig.roles && convertConfig.roles.length > 0 && permissions?.Role) {
                if (!convertConfig.roles.includes(permissions.Role)) return
            }

            const convertedRecord = await convertConfig.convert(record as StokerRecord)

            setConvertRecordData(convertedRecord)
            setConvertTargetCollection(targetCollection)
            setShowConvertModal(true)
        },
        [formValues, originalRecord, permissions, convert],
    )

    const hasBreadcrumbs = useMemo(() => {
        return !!breadcrumbs?.filter((breadcrumb) => {
            const field = getField(fields, breadcrumb) as RelationFieldType
            return field && record?.[`${field.name}_Array`]?.length
        })?.length
    }, [breadcrumbs, record])

    const saveButtonLabel = useMemo(() => {
        return tryFunction(customization.admin?.modifySaveButton, [operation, { ...formValues, id }]) || "Save"
    }, [customization, operation, formValues, id])

    if (!formValues) return null

    return (
        <>
            {(meta?.title || collectionTitle) && (
                <Helmet>
                    <title>{`${meta?.title || collectionTitle || ""} - Edit`}</title>
                    {meta?.description && <meta name="description" content={meta.description} />}
                </Helmet>
            )}
            {operation === "update" && record && hasBreadcrumbs && (
                <>
                    <Breadcrumbs breadcrumbs={breadcrumbs} collection={collection} record={record} />
                    <Separator className="mt-5 mb-3" />
                </>
            )}
            <Form {...form}>
                <form
                    className="space-y-8 max-w-[750px]"
                    data-testid="record-form"
                    data-collection={collection.labels.collection}
                    data-pending-fields={pendingFields}
                    onSubmit={(e) => e.preventDefault()}
                >
                    {formImagesEnabled && operation === "update" && !isOffline && (
                        <div className="flex flex-col gap-3 mt-2">
                            <Label>Images</Label>
                            {carouselLoading ? (
                                <div className="flex justify-center py-6">
                                    <LoadingSpinner size={7} />
                                </div>
                            ) : carouselImages.length > 0 ? (
                                <div className="relative">
                                    <div className="flex items-center gap-2">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="icon"
                                            onClick={() => scrollCarousel("left")}
                                            className="shrink-0"
                                        >
                                            <ChevronLeftIcon className="w-4 h-4" />
                                        </Button>
                                        <div
                                            ref={carouselRef}
                                            className="flex gap-2 overflow-x-auto scrollbar-hide scroll-smooth w-full"
                                        >
                                            {carouselImages.map((src, idx) => (
                                                <div key={idx} className="border rounded p-2 shrink-0">
                                                    <img
                                                        src={src}
                                                        alt=""
                                                        className="h-40 w-40 object-contain rounded"
                                                    />
                                                </div>
                                            ))}
                                        </div>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="icon"
                                            onClick={() => scrollCarousel("right")}
                                            className="shrink-0"
                                        >
                                            <ChevronRightIcon className="w-4 h-4" />
                                        </Button>
                                    </div>
                                </div>
                            ) : (
                                <div className="text-sm text-muted-foreground">No images found</div>
                            )}
                        </div>
                    )}

                    {renderFieldsWithCustomFields()}

                    {operation !== "update-many" &&
                        isFormReady >= fields.length &&
                        auth &&
                        collectionPermissions.auth &&
                        !isUpdateDisabled &&
                        showPermissions && (
                            <>
                                <FormField
                                    control={form.control}
                                    name="password"
                                    disabled={isDisabled}
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormDescription className="pb-2">
                                                {originalRecord?.User_ID
                                                    ? `Enter a password below to change the password for this ${recordTitle}`
                                                    : `Add system access for this ${recordTitle} by entering a password below`}
                                            </FormDescription>
                                            <FormLabel className="text-primary">
                                                {record?.User_ID ? "New Password" : "Password"}
                                            </FormLabel>
                                            <FormControl>
                                                <Input
                                                    type="password"
                                                    autoComplete="new-password"
                                                    {...field}
                                                    onBlur={(event) => {
                                                        if (event.target.value) {
                                                            if (record?.User_ID) {
                                                                form.setValue("operation", "update")
                                                            } else {
                                                                form.setValue("operation", "create")
                                                            }
                                                        }
                                                    }}
                                                />
                                            </FormControl>
                                            <FormMessage className="bg-destructive p-4 rounded-md text-background dark:text-primary" />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="passwordConfirm"
                                    disabled={isDisabled}
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="text-primary">Confirm Password</FormLabel>
                                            <FormControl>
                                                <Input type="password" autoComplete="new-password" {...field} />
                                            </FormControl>
                                            <FormMessage className="bg-destructive p-4 rounded-md text-background dark:text-primary" />
                                        </FormItem>
                                    )}
                                />
                                {(form.getValues("operation") || record?.User_ID) &&
                                    (operation === "update" || formValues.Role) && (
                                        <>
                                            <div className="text-md font-semibold">Permissions</div>
                                            {Object.values(schema.collections).map((permissionsCollection) => {
                                                const operations = ["Read", "Create", "Update", "Delete"]

                                                if (
                                                    !collectionAccess(
                                                        "Read",
                                                        permissions.collections?.[
                                                            permissionsCollection.labels.collection
                                                        ] as CollectionPermissions,
                                                    )
                                                ) {
                                                    return null
                                                }

                                                const permissionWriteRestriction =
                                                    access.permissionWriteRestrictions?.find(
                                                        (restriction) =>
                                                            restriction.userRole === permissions.Role &&
                                                            restriction.recordRole.includes(role),
                                                    )
                                                const collectionPermissionWriteRestrictions =
                                                    permissionWriteRestriction?.collections.find(
                                                        (collection) =>
                                                            collection.collection ===
                                                            permissionsCollection.labels.collection,
                                                    )
                                                if (
                                                    permissionWriteRestriction &&
                                                    !collectionPermissionWriteRestrictions
                                                ) {
                                                    return null
                                                }

                                                const hasAttributeRestrictions =
                                                    permissionsCollection.access.attributeRestrictions?.some(
                                                        (restriction) =>
                                                            restriction.roles.some(
                                                                (restrictionRole) => restrictionRole.role === role,
                                                            ),
                                                    )

                                                const hasEntityRestrictions =
                                                    permissionsCollection.access.entityRestrictions?.restrictions?.some(
                                                        (restriction) =>
                                                            restriction.roles.some(
                                                                (restrictionRole) => restrictionRole.role === role,
                                                            ),
                                                    )

                                                if (
                                                    !hasEntityRestrictions &&
                                                    operations.every(
                                                        (operation) =>
                                                            !hasOperationAccess(permissionsCollection, operation),
                                                    )
                                                )
                                                    return null

                                                return (
                                                    <div
                                                        key={`permissions-${permissionsCollection.labels.collection}`}
                                                        className={
                                                            record?.User_ID || formValues.password ? "" : "hidden"
                                                        }
                                                    >
                                                        <FormLabel className="text-primary">
                                                            {permissionsTitles[permissionsCollection.labels.collection]}
                                                        </FormLabel>
                                                        <div className="flex flex-row gap-3 mt-2">
                                                            {permissionsCollection.access.auth?.roles?.includes(role) &&
                                                                permissionsCollection.access.auth?.assignable?.includes(
                                                                    role,
                                                                ) &&
                                                                !(
                                                                    collectionPermissionWriteRestrictions &&
                                                                    !collectionPermissionWriteRestrictions.auth
                                                                ) && (
                                                                    <FormField
                                                                        control={form.control}
                                                                        name={`auth-${permissionsCollection.labels.collection}`}
                                                                        disabled={isDisabled}
                                                                        defaultValue={false}
                                                                        render={({ field: formField }) => (
                                                                            <FormItem>
                                                                                <FormControl>
                                                                                    <div className="flex items-center gap-3 mt-2">
                                                                                        <Checkbox
                                                                                            checked={formField.value}
                                                                                            id={`auth-${permissionsCollection.labels.collection}`}
                                                                                            disabled={isDisabled}
                                                                                            onCheckedChange={(
                                                                                                checked,
                                                                                            ) => {
                                                                                                if (record?.User_ID) {
                                                                                                    form.setValue(
                                                                                                        "operation",
                                                                                                        "update",
                                                                                                    )
                                                                                                } else {
                                                                                                    form.setValue(
                                                                                                        "operation",
                                                                                                        "create",
                                                                                                    )
                                                                                                }
                                                                                                return checked
                                                                                                    ? formField.onChange(
                                                                                                          true,
                                                                                                      )
                                                                                                    : formField.onChange(
                                                                                                          false,
                                                                                                      )
                                                                                            }}
                                                                                        />
                                                                                        <Label>
                                                                                            Can create and modify access
                                                                                            permissions
                                                                                        </Label>
                                                                                    </div>
                                                                                </FormControl>
                                                                            </FormItem>
                                                                        )}
                                                                    />
                                                                )}
                                                        </div>
                                                        <div className="flex flex-row gap-3 mt-2">
                                                            {operations.map((operation) => {
                                                                if (
                                                                    !permissionsCollection.access.operations[
                                                                        operation.toLowerCase() as
                                                                            "read" | "create" | "update" | "delete"
                                                                    ]?.includes(role)
                                                                ) {
                                                                    return null
                                                                }
                                                                if (
                                                                    collectionPermissionWriteRestrictions &&
                                                                    !collectionPermissionWriteRestrictions.operations.includes(
                                                                        operation as
                                                                            "Read" | "Create" | "Update" | "Delete",
                                                                    )
                                                                ) {
                                                                    return null
                                                                }
                                                                return (
                                                                    <FormField
                                                                        key={`operations-${permissionsCollection.labels.collection}-${operation}`}
                                                                        control={form.control}
                                                                        name={`operations-${permissionsCollection.labels.collection}`}
                                                                        disabled={isDisabled}
                                                                        defaultValue={
                                                                            defaultPermissionsValues[
                                                                                permissionsCollection.labels.collection
                                                                            ]
                                                                        }
                                                                        render={({ field: formField }) => (
                                                                            <FormItem>
                                                                                <FormControl>
                                                                                    <div className="flex flex-row gap-3 mt-2">
                                                                                        <div className="flex items-center gap-3">
                                                                                            <Checkbox
                                                                                                checked={formField.value?.includes(
                                                                                                    operation,
                                                                                                )}
                                                                                                id={`operations-${permissionsCollection.labels.collection}-${operation}`}
                                                                                                disabled={
                                                                                                    isDisabled ||
                                                                                                    !isAssignable(
                                                                                                        permissionsCollection,
                                                                                                    )
                                                                                                }
                                                                                                onCheckedChange={(
                                                                                                    checked,
                                                                                                ) => {
                                                                                                    if (
                                                                                                        record?.User_ID
                                                                                                    ) {
                                                                                                        form.setValue(
                                                                                                            "operation",
                                                                                                            "update",
                                                                                                        )
                                                                                                    } else {
                                                                                                        form.setValue(
                                                                                                            "operation",
                                                                                                            "create",
                                                                                                        )
                                                                                                    }
                                                                                                    return checked
                                                                                                        ? formField.onChange(
                                                                                                              [
                                                                                                                  ...formField.value,
                                                                                                                  operation,
                                                                                                              ],
                                                                                                          )
                                                                                                        : formField.onChange(
                                                                                                              formField.value?.filter(
                                                                                                                  (
                                                                                                                      value: string,
                                                                                                                  ) =>
                                                                                                                      value !==
                                                                                                                      operation,
                                                                                                              ),
                                                                                                          )
                                                                                                }}
                                                                                            />
                                                                                            <Label
                                                                                                htmlFor={`operations-${permissionsCollection.labels.collection}-${operation}`}
                                                                                            >
                                                                                                {operation}
                                                                                            </Label>
                                                                                        </div>
                                                                                    </div>
                                                                                </FormControl>
                                                                            </FormItem>
                                                                        )}
                                                                    />
                                                                )
                                                            })}
                                                        </div>
                                                        {hasAttributeRestrictions &&
                                                            permissionsCollection.access.attributeRestrictions?.map(
                                                                (restriction) => {
                                                                    const roleConfig = restriction.roles.find(
                                                                        (restrictionRole) =>
                                                                            restrictionRole.role === role,
                                                                    )
                                                                    if (!roleConfig) return null
                                                                    const isMandatory =
                                                                        !roleConfig.assignable ||
                                                                        !!collectionPermissionWriteRestrictions?.attributeRestrictions?.includes(
                                                                            restriction.type,
                                                                        )
                                                                    if (restriction.hidden && isMandatory) return null
                                                                    return (
                                                                        <div
                                                                            key={`attribute-${permissionsCollection.labels.collection}-${restriction.type}`}
                                                                            className="flex flex-col gap-3 mt-4"
                                                                        >
                                                                            <FormField
                                                                                control={form.control}
                                                                                name={`attribute-${permissionsCollection.labels.collection}-${restriction.type}`}
                                                                                render={({ field: formField }) => {
                                                                                    let label: string | undefined
                                                                                    if (
                                                                                        restriction.type ===
                                                                                        "Record_Owner"
                                                                                    ) {
                                                                                        label = `Can only access own ${permissionsTitles[permissionsCollection.labels.collection]}`
                                                                                    } else if (
                                                                                        restriction.type ===
                                                                                        "Record_User"
                                                                                    ) {
                                                                                        label = `Can only access assigned ${permissionsTitles[permissionsCollection.labels.collection]}`
                                                                                    } else if (
                                                                                        restriction.type ===
                                                                                        "Record_Property"
                                                                                    ) {
                                                                                        label = `Only allow access to ${roleConfig.values?.join(", ")}`
                                                                                    }
                                                                                    return (
                                                                                        <FormItem className="flex flex-row items-center gap-2">
                                                                                            <FormControl>
                                                                                                <Checkbox
                                                                                                    checked={
                                                                                                        formField.value ||
                                                                                                        !roleConfig.assignable ||
                                                                                                        !!collectionPermissionWriteRestrictions?.attributeRestrictions?.includes(
                                                                                                            restriction.type,
                                                                                                        )
                                                                                                    }
                                                                                                    onCheckedChange={(
                                                                                                        checked,
                                                                                                    ) => {
                                                                                                        if (
                                                                                                            record?.User_ID
                                                                                                        ) {
                                                                                                            form.setValue(
                                                                                                                "operation",
                                                                                                                "update",
                                                                                                            )
                                                                                                        } else {
                                                                                                            form.setValue(
                                                                                                                "operation",
                                                                                                                "create",
                                                                                                            )
                                                                                                        }
                                                                                                        return checked
                                                                                                            ? formField.onChange(
                                                                                                                  true,
                                                                                                              )
                                                                                                            : formField.onChange(
                                                                                                                  false,
                                                                                                              )
                                                                                                    }}
                                                                                                    disabled={
                                                                                                        isDisabled ||
                                                                                                        !roleConfig.assignable ||
                                                                                                        !!collectionPermissionWriteRestrictions?.attributeRestrictions?.includes(
                                                                                                            restriction.type,
                                                                                                        )
                                                                                                    }
                                                                                                />
                                                                                            </FormControl>
                                                                                            <FormLabel className="text-sm font-normal relative bottom-1 text-primary">
                                                                                                {label}
                                                                                            </FormLabel>
                                                                                            <FormMessage className="bg-destructive p-4 rounded-md text-background dark:text-primary" />
                                                                                        </FormItem>
                                                                                    )
                                                                                }}
                                                                            />
                                                                        </div>
                                                                    )
                                                                },
                                                            )}
                                                        {hasEntityRestrictions && (
                                                            <div className="flex flex-col gap-3 mt-4">
                                                                <FormField
                                                                    control={form.control}
                                                                    name={`restrict-${permissionsCollection.labels.collection}`}
                                                                    render={({ field: formField }) => {
                                                                        return (
                                                                            <FormItem className="flex flex-row items-center gap-2">
                                                                                <FormControl>
                                                                                    <Checkbox
                                                                                        checked={
                                                                                            formField.value ||
                                                                                            !permissionsCollection.access.entityRestrictions?.assignable?.some(
                                                                                                (restrictionRole) =>
                                                                                                    restrictionRole ===
                                                                                                    role,
                                                                                            ) ||
                                                                                            !!collectionPermissionWriteRestrictions?.restrictEntities
                                                                                        }
                                                                                        onCheckedChange={(checked) => {
                                                                                            if (record?.User_ID) {
                                                                                                form.setValue(
                                                                                                    "operation",
                                                                                                    "update",
                                                                                                )
                                                                                            } else {
                                                                                                form.setValue(
                                                                                                    "operation",
                                                                                                    "create",
                                                                                                )
                                                                                            }
                                                                                            return checked
                                                                                                ? formField.onChange(
                                                                                                      true,
                                                                                                  )
                                                                                                : formField.onChange(
                                                                                                      false,
                                                                                                  )
                                                                                        }}
                                                                                        disabled={
                                                                                            isDisabled ||
                                                                                            !permissionsCollection.access.entityRestrictions?.assignable?.some(
                                                                                                (restrictionRole) =>
                                                                                                    restrictionRole ===
                                                                                                    role,
                                                                                            ) ||
                                                                                            !!collectionPermissionWriteRestrictions?.restrictEntities
                                                                                        }
                                                                                    />
                                                                                </FormControl>
                                                                                <FormLabel className="text-sm font-normal relative bottom-1 text-primary">{`Limit accessible ${allTitles[permissionsCollection.labels.collection]}`}</FormLabel>
                                                                                <FormMessage className="bg-destructive p-4 rounded-md text-background dark:text-primary" />
                                                                            </FormItem>
                                                                        )
                                                                    }}
                                                                />
                                                                {(formValues[
                                                                    `restrict-${permissionsCollection.labels.collection}`
                                                                ] === true ||
                                                                    !permissionsCollection.access.entityRestrictions?.assignable?.some(
                                                                        (restrictionRole) => restrictionRole === role,
                                                                    ) ||
                                                                    collectionPermissionWriteRestrictions?.restrictEntities) && (
                                                                    <>
                                                                        {permissionsCollection.access.entityRestrictions?.restrictions?.map(
                                                                            (restriction) => {
                                                                                if (
                                                                                    !restriction.roles.some(
                                                                                        (restrictionRole) =>
                                                                                            restrictionRole.role ===
                                                                                            role,
                                                                                    )
                                                                                )
                                                                                    return null
                                                                                let parentCollection:
                                                                                    CollectionSchema | undefined
                                                                                if (
                                                                                    restriction.type === "Parent" ||
                                                                                    restriction.type ===
                                                                                        "Parent_Property"
                                                                                ) {
                                                                                    const collectionField = getField(
                                                                                        permissionsCollection.fields,
                                                                                        restriction.collectionField,
                                                                                    ) as RelationFieldType
                                                                                    parentCollection =
                                                                                        schema.collections[
                                                                                            collectionField.collection
                                                                                        ]
                                                                                }
                                                                                return (
                                                                                    <div
                                                                                        key={restriction.type}
                                                                                        className="flex flex-row gap-3 mt-2"
                                                                                    >
                                                                                        {restriction.type ===
                                                                                            "Individual" && (
                                                                                            <PermissionPicker
                                                                                                type="Individual"
                                                                                                form={form}
                                                                                                mainCollection={
                                                                                                    permissionsCollection
                                                                                                }
                                                                                                collection={
                                                                                                    permissionsCollection
                                                                                                }
                                                                                                title={
                                                                                                    allTitles[
                                                                                                        permissionsCollection
                                                                                                            .labels
                                                                                                            .collection
                                                                                                    ]
                                                                                                }
                                                                                                constraints={[]}
                                                                                                isDisabled={isDisabled}
                                                                                                hasUser={
                                                                                                    record?.User_ID
                                                                                                }
                                                                                            />
                                                                                        )}
                                                                                        {restriction.type ===
                                                                                            "Parent" &&
                                                                                            parentCollection && (
                                                                                                <PermissionPicker
                                                                                                    type="Parent"
                                                                                                    form={form}
                                                                                                    mainCollection={
                                                                                                        permissionsCollection
                                                                                                    }
                                                                                                    collection={
                                                                                                        parentCollection
                                                                                                    }
                                                                                                    title={
                                                                                                        allTitles[
                                                                                                            parentCollection
                                                                                                                .labels
                                                                                                                .collection
                                                                                                        ]
                                                                                                    }
                                                                                                    constraints={[]}
                                                                                                    isDisabled={
                                                                                                        isDisabled
                                                                                                    }
                                                                                                    hasUser={
                                                                                                        record?.User_ID
                                                                                                    }
                                                                                                />
                                                                                            )}
                                                                                        {restriction.type ===
                                                                                            "Parent_Property" &&
                                                                                            parentCollection && (
                                                                                                <PermissionPicker
                                                                                                    type="Parent_Property"
                                                                                                    form={form}
                                                                                                    mainCollection={
                                                                                                        permissionsCollection
                                                                                                    }
                                                                                                    collection={
                                                                                                        parentCollection
                                                                                                    }
                                                                                                    title={
                                                                                                        allTitles[
                                                                                                            parentCollection
                                                                                                                .labels
                                                                                                                .collection
                                                                                                        ]
                                                                                                    }
                                                                                                    constraints={[]}
                                                                                                    isDisabled={
                                                                                                        isDisabled
                                                                                                    }
                                                                                                    hasUser={
                                                                                                        record?.User_ID
                                                                                                    }
                                                                                                    formResetKey={
                                                                                                        formResetKey
                                                                                                    }
                                                                                                    formSavedKey={
                                                                                                        formSavedKey
                                                                                                    }
                                                                                                    restriction={
                                                                                                        restriction
                                                                                                    }
                                                                                                />
                                                                                            )}
                                                                                    </div>
                                                                                )
                                                                            },
                                                                        )}
                                                                    </>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                )
                                            })}
                                            {record?.User_ID && (
                                                <AlertDialog>
                                                    <AlertDialogTrigger asChild>
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            className="w-full"
                                                            disabled={isDisabled || isPending}
                                                        >
                                                            <XCircle className="w-4 h-4 mr-2" /> Remove Access
                                                        </Button>
                                                    </AlertDialogTrigger>
                                                    <AlertDialogContent>
                                                        <AlertDialogHeader>
                                                            <AlertDialogTitle>
                                                                Are you absolutely sure?
                                                            </AlertDialogTitle>
                                                            <AlertDialogDescription>
                                                                {`This will remove system access for this ${recordTitle}.`}
                                                            </AlertDialogDescription>
                                                        </AlertDialogHeader>
                                                        <AlertDialogFooter>
                                                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                                                            <AlertDialogAction
                                                                onClick={() => {
                                                                    form.setValue("operation", "delete")
                                                                    unsubscribe.current?.()
                                                                    permissionsLoaded.current = false
                                                                    for (const field of fields) {
                                                                        if (
                                                                            field.type === "Number" &&
                                                                            !field.autoIncrement &&
                                                                            form.getValues(field.name) === null
                                                                        ) {
                                                                            form.setValue(field.name, 0)
                                                                        }
                                                                    }
                                                                    form.handleSubmit(handleSubmit, (errors) => {
                                                                        console.error(errors)
                                                                    })()
                                                                }}
                                                            >
                                                                Remove Access
                                                            </AlertDialogAction>
                                                        </AlertDialogFooter>
                                                    </AlertDialogContent>
                                                </AlertDialog>
                                            )}
                                        </>
                                    )}
                            </>
                        )}

                    {formUploadEnabled && operation === "create" && (
                        <>
                            <div className="flex items-center space-x-2 mt-4">
                                <div className="flex flex-col gap-2 space-y-2">
                                    <Label>Upload Files</Label>
                                    <input
                                        type="file"
                                        multiple
                                        className="block flex-1 text-[0px]
                                            file:mr-4 file:py-2 file:px-4
                                            file:rounded-lg file:border-0
                                            file:text-sm file:font-semibold
                                            file:bg-primary/10 file:text-primary
                                            file:cursor-pointer
                                            hover:file:bg-primary/20
                                            cursor-pointer"
                                        onChange={handleFormFileUpload}
                                    />

                                    {queuedUploads.length > 0 && (
                                        <div className="mt-4 p-4 border rounded-lg bg-muted/50">
                                            <h4 className="text-sm font-medium mb-3">
                                                Selected Files ({queuedUploads.length})
                                            </h4>
                                            <div className="space-y-2">
                                                {queuedUploads.map((upload, index) => (
                                                    <div
                                                        key={index}
                                                        className="flex items-center justify-between p-2 bg-background rounded border"
                                                    >
                                                        <div className="flex items-center space-x-2">
                                                            <FileIcon className="h-4 w-4 text-muted-foreground" />
                                                            <div className="flex flex-col">
                                                                <span className="text-sm font-medium">
                                                                    {upload.files.length === 1
                                                                        ? upload.customFilename || upload.files[0].name
                                                                        : `${upload.files.length} files`}
                                                                </span>
                                                                {upload.files.length === 1 && (
                                                                    <span className="text-xs text-muted-foreground">
                                                                        {(upload.files[0].size / 1024 / 1024).toFixed(
                                                                            2,
                                                                        )}{" "}
                                                                        MB
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() => {
                                                                setQueuedUploads((prev) =>
                                                                    prev.filter((_, i) => i !== index),
                                                                )
                                                            }}
                                                        >
                                                            <Trash2 className="h-4 w-4" />
                                                        </Button>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <Dialog open={showFilenameDialog} onOpenChange={setShowFilenameDialog}>
                                <DialogContent>
                                    <DialogHeader>
                                        <DialogTitle>Edit Filename</DialogTitle>
                                        <DialogDescription className="hidden">
                                            You can edit the filename before uploading.
                                        </DialogDescription>
                                    </DialogHeader>
                                    <div className="py-4">
                                        <div>
                                            <Input
                                                id="filename-input"
                                                value={editingFilename}
                                                onChange={(e) => setEditingFilename(e.target.value)}
                                                placeholder="Enter new filename"
                                                className="mt-1"
                                                onKeyDown={(e) => {
                                                    if (e.key === "Enter") {
                                                        handleConfirmFilename()
                                                    } else if (e.key === "Escape") {
                                                        setShowFilenameDialog(false)
                                                        setPendingUploadFile(null)
                                                        setPendingUploadField(null)
                                                        setEditingFilename("")
                                                    }
                                                }}
                                            />
                                        </div>
                                    </div>
                                    <DialogFooter>
                                        <Button
                                            variant="outline"
                                            onClick={() => {
                                                setShowFilenameDialog(false)
                                                setPendingUploadFile(null)
                                                setPendingUploadField(null)
                                                setEditingFilename("")
                                            }}
                                        >
                                            Cancel
                                        </Button>
                                        <Button onClick={handleConfirmFilename} disabled={!editingFilename.trim()}>
                                            Upload
                                        </Button>
                                    </DialogFooter>
                                </DialogContent>
                            </Dialog>
                        </>
                    )}

                    <FilePermissionsDialog
                        open={showPermissionsDialog}
                        onOpenChange={setShowPermissionsDialog}
                        collection={collection}
                        filename={
                            permissionsContext === "files"
                                ? isMultipleFileUpload
                                    ? `${pendingUploadFiles.length} files`
                                    : editingFilename
                                : editingFilename
                        }
                        onConfirm={handlePermissionsConfirm}
                        onCancel={handlePermissionsCancel}
                        isMultipleFileUpload={permissionsContext === "files" && isMultipleFileUpload}
                    />

                    {draft && (
                        <AlertDialog open={showDraftDialog} onOpenChange={setShowDraftDialog}>
                            <AlertDialogContent>
                                <AlertDialogHeader>
                                    <AlertDialogTitle>Draft Found</AlertDialogTitle>
                                    <AlertDialogDescription>
                                        A draft {recordTitle} was found. Would you like to restore it or start fresh?
                                    </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                    <AlertDialogCancel
                                        onClick={() => {
                                            suppressDraftSaveRef.current = true
                                            removeDraft(resolvedDraftKey)
                                            setShowDraftDialog(false)
                                            setDraftData(null)
                                        }}
                                    >
                                        Start Fresh
                                    </AlertDialogCancel>
                                    <AlertDialogAction
                                        onClick={() => {
                                            const valuesClone = cloneDeep(draftData)
                                            deserializeTimestamps(valuesClone)
                                            form.reset(valuesClone)
                                            setShowDraftDialog(false)
                                            setDraftData(null)
                                        }}
                                    >
                                        Restore Draft
                                    </AlertDialogAction>
                                </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                    )}

                    {formLists && formLists.length > 0 && operation === "update" && (
                        <div className="flex flex-col gap-4 mb-2 w-full">
                            {formLists.map((formList) => {
                                const relationList = relationLists?.find(
                                    (relationList) => relationList.collection === formList.collection,
                                )
                                if (!relationList) return null
                                const schemaWithComputedFields = getSchema(true)
                                const relationCollection = schemaWithComputedFields.collections[formList.collection]
                                if (!relationCollection) return null
                                if (
                                    relationList.roles &&
                                    !(permissions?.Role && relationList.roles?.includes(permissions?.Role))
                                )
                                    return null
                                return (
                                    <div
                                        key={`${relationList.collection}-main`}
                                        className="w-full overflow-y-auto border rounded-lg h-[450px]"
                                    >
                                        <FiltersProvider
                                            key={`${relationList.collection}-filters`}
                                            collection={relationCollection}
                                        >
                                            <Collection
                                                key={`${relationList.collection}-collection`}
                                                collection={relationCollection}
                                                relationList={relationList}
                                                formList={formList}
                                                relationCollection={collection}
                                                relationParent={record}
                                                itemsPerPage={5}
                                                defaultSort={{
                                                    field: formList.sortField || relationCollection.recordTitleField,
                                                    direction: formList.sortDirection,
                                                }}
                                                additionalConstraints={relationList.constraints}
                                            />
                                        </FiltersProvider>
                                    </div>
                                )
                            })}
                        </div>
                    )}

                    {error && <div className="bg-destructive p-4 rounded-md text-white">{error}</div>}

                    {formButtons && formButtons.length > 0 && (
                        <div className="flex flex-col md:flex-row flex-wrap gap-2 mb-2">
                            {formButtons.map((button, index) => {
                                if (
                                    button.condition &&
                                    !tryFunction(button.condition, [
                                        operation,
                                        operation === "update" ? originalRecord : undefined,
                                    ])
                                )
                                    return null
                                return (
                                    <Button
                                        key={`form-button-${index}`}
                                        type="button"
                                        variant={button.variant}
                                        onClick={() =>
                                            button.action(
                                                operation,
                                                { ...(formValues as StokerRecord), id: record?.id },
                                                operation === "update" ? originalRecord : undefined,
                                            )
                                        }
                                        disabled={isGlobalLoading.has(record?.id)}
                                    >
                                        {button.icon &&
                                            createElement(button.icon, {
                                                className: "h-4 w-4 mr-2",
                                            })}
                                        {button.title}
                                    </Button>
                                )
                            })}
                        </div>
                    )}

                    <Dialog open={!!(showDuplicateModal && duplicateRecordData)}>
                        <DialogContent
                            hideCloseButton
                            disableDismiss
                            overlayClassName={modalDepth > 0 ? "bg-black/25" : undefined}
                            className={createRecordClassName}
                        >
                            <div className="h-full overflow-y-auto overscroll-contain p-6">
                                <DialogHeader className="flex flex-row items-center justify-between space-y-0 mb-4">
                                    <DialogTitle>Create {recordTitle}</DialogTitle>
                                    <DialogDescription className="hidden">Create {recordTitle}</DialogDescription>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        aria-label="Close"
                                        onClick={() => {
                                            setShowDuplicateModal(false)
                                            setDuplicateRecordData(undefined)
                                            setIsDuplicate(false)
                                        }}
                                    >
                                        <X className="h-4 w-4" />
                                    </Button>
                                </DialogHeader>
                                {duplicateRecordData && (
                                    <ModalDepthContext.Provider value={modalDepth + 1}>
                                        <RecordForm
                                            collection={collection}
                                            operation="create"
                                            path={collectionPath || [labels.collection]}
                                            record={duplicateRecordData as StokerRecord}
                                            onSuccess={() => {
                                                setShowDuplicateModal(false)
                                                setDuplicateRecordData(undefined)
                                                setIsDuplicate(false)
                                            }}
                                            onCommit={(record: StokerRecord) => {
                                                setPendingGoToRecord({ collection, record })
                                            }}
                                        />
                                    </ModalDepthContext.Provider>
                                )}
                            </div>
                        </DialogContent>
                    </Dialog>

                    <Dialog open={!!(showConvertModal && convertRecordData && convertTargetCollection)}>
                        <DialogContent
                            hideCloseButton
                            disableDismiss
                            overlayClassName={modalDepth > 0 ? "bg-black/25" : undefined}
                            className={createRecordClassName}
                        >
                            <div className="h-full overflow-y-auto overscroll-contain p-6">
                                <DialogHeader className="flex flex-row items-center justify-between space-y-0 mb-4">
                                    <DialogTitle>
                                        Convert to{" "}
                                        {convertTargetCollection
                                            ? allRecordTitles[convertTargetCollection.labels.collection]
                                            : ""}
                                    </DialogTitle>
                                    <DialogDescription className="hidden">
                                        Convert to{" "}
                                        {convertTargetCollection
                                            ? allRecordTitles[convertTargetCollection.labels.collection]
                                            : ""}
                                    </DialogDescription>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        aria-label="Close"
                                        onClick={() => {
                                            setShowConvertModal(false)
                                            setConvertRecordData(undefined)
                                            setConvertTargetCollection(undefined)
                                        }}
                                    >
                                        <X className="h-4 w-4" />
                                    </Button>
                                </DialogHeader>
                                {convertRecordData && convertTargetCollection && (
                                    <ModalDepthContext.Provider value={modalDepth + 1}>
                                        <RecordForm
                                            collection={convertTargetCollection}
                                            operation="create"
                                            path={[convertTargetCollection.labels.collection]}
                                            record={convertRecordData as StokerRecord}
                                            onSuccess={() => {
                                                setShowConvertModal(false)
                                                setConvertRecordData(undefined)
                                                setConvertTargetCollection(undefined)
                                            }}
                                            onCommit={(record: StokerRecord) => {
                                                setPendingGoToRecord({
                                                    collection: convertTargetCollection,
                                                    record,
                                                })
                                            }}
                                        />
                                    </ModalDepthContext.Provider>
                                )}
                            </div>
                        </DialogContent>
                    </Dialog>

                    {isFormReady >= fields.length && !hideFormFooter && (
                        <div className="flex flex-col-reverse md:flex-row gap-2 justify-between">
                            <div className="flex flex-col-reverse md:flex-row gap-2">
                                {operation === "update" && hasDeleteAccess && (
                                    <>
                                        {/* eslint-disable-next-line security/detect-object-injection */}
                                        {(!softDeleteField || prevState[softDeleteField] === false) &&
                                            (!softDeleteField ? (
                                                <AlertDialog>
                                                    <AlertDialogTrigger asChild>
                                                        <Button
                                                            type="button"
                                                            variant="destructive"
                                                            disabled={
                                                                isDeleteDisabled ||
                                                                isPendingServer ||
                                                                isGlobalLoading.has(id)
                                                            }
                                                        >
                                                            Delete
                                                        </Button>
                                                    </AlertDialogTrigger>
                                                    <AlertDialogContent>
                                                        <AlertDialogHeader>
                                                            <AlertDialogTitle>
                                                                Are you absolutely sure?
                                                            </AlertDialogTitle>
                                                            <AlertDialogDescription>
                                                                This action cannot be undone. This will permanently
                                                                delete the record.
                                                            </AlertDialogDescription>
                                                        </AlertDialogHeader>
                                                        <AlertDialogFooter>
                                                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                                                            <AlertDialogAction onClick={handleDelete}>
                                                                Permanently Delete
                                                            </AlertDialogAction>
                                                        </AlertDialogFooter>
                                                    </AlertDialogContent>
                                                </AlertDialog>
                                            ) : (
                                                <Button
                                                    type="button"
                                                    variant="destructive"
                                                    onClick={handleDelete}
                                                    disabled={
                                                        isDeleteDisabled || isPendingServer || isGlobalLoading.has(id)
                                                    }
                                                >
                                                    Delete
                                                </Button>
                                            ))}
                                        {/* eslint-disable-next-line security/detect-object-injection */}
                                        {softDeleteField && prevState[softDeleteField] === true && (
                                            <Button
                                                type="button"
                                                variant="outline"
                                                onClick={handleRestore}
                                                disabled={
                                                    isDeleteDisabled || isPendingServer || isGlobalLoading.has(id)
                                                }
                                            >
                                                Restore
                                            </Button>
                                        )}
                                    </>
                                )}
                                {operation === "update" && hasUpdateAccess && (
                                    <Button
                                        type="button"
                                        onClick={revert}
                                        disabled={!isDirty || isGlobalLoading.has(id) || isUpdateDisabled}
                                    >
                                        Revert
                                    </Button>
                                )}
                                {operation === "update" && hasCreateAccess && !disableCreate && (
                                    <>
                                        {enableDuplicate && (
                                            <Button
                                                type="button"
                                                onClick={duplicateRecord}
                                                disabled={isCreateDisabled || pendingFields > 0}
                                            >
                                                Duplicate
                                            </Button>
                                        )}
                                        {convertMenuItems.length > 0 && (
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button
                                                        variant="outline"
                                                        disabled={isCreateDisabled || pendingFields > 0}
                                                    >
                                                        Convert
                                                        <ChevronDown className="ml-2 h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end">
                                                    {convertMenuItems.map((convertConfig) => {
                                                        const targetCollection =
                                                            schema.collections[convertConfig.collection]
                                                        if (!targetCollection) return null
                                                        return (
                                                            <DropdownMenuItem
                                                                key={convertConfig.collection}
                                                                onClick={() => convertRecord(targetCollection)}
                                                            >
                                                                {allRecordTitles[convertConfig.collection]}
                                                            </DropdownMenuItem>
                                                        )
                                                    })}
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        )}
                                    </>
                                )}
                            </div>
                            {((operation === "create" && hasCreateAccess) ||
                                ((operation === "update" || operation === "update-many") && hasUpdateAccess)) && (
                                <div className="flex gap-2 items-center">
                                    <Button
                                        className="w-full md:w-auto"
                                        type="button"
                                        onClick={() => {
                                            for (const field of fields) {
                                                if (
                                                    field.type === "Number" &&
                                                    !field.autoIncrement &&
                                                    form.getValues(field.name) === null
                                                ) {
                                                    form.setValue(field.name, 0)
                                                }
                                            }
                                            form.handleSubmit(handleSubmit, (errors) => {
                                                console.error(errors)
                                            })()
                                        }}
                                        disabled={
                                            (!isDirty && !isDuplicate) ||
                                            (operation === "create" && isCreateDisabled) ||
                                            (operation === "update" && (isUpdateDisabled || isPendingServer)) ||
                                            isGlobalLoading.has(id) ||
                                            isSaving ||
                                            isAddingServer ||
                                            isPreWritePending
                                        }
                                    >
                                        {saveButtonLabel}
                                    </Button>
                                    {((operation === "update" && isPending) ||
                                        isAddingServer ||
                                        showPreWriteSpinner) && <LoadingSpinner size={7} className="inline ml-2" />}
                                </div>
                            )}
                        </div>
                    )}
                </form>
            </Form>
        </>
    )
}

export { RecordForm }
