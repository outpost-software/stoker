import { useEffect, useRef, useState } from "react"
import { Timestamp } from "firebase/firestore"
import { convertTimestampToTimezone } from "@stoker-platform/web-client"
import SignaturePadLib from "signature_pad"
import { Button } from "./components/ui/button"
import { cn } from "./lib/utils"
import { getSafeSignatureUrl } from "./utils/isSafeUrl"

interface SignatureValue {
    Signature?: string
    Signed_At?: { seconds: number; nanoseconds: number } | null
    Signed_By?: string
}

export function SignatureImage({ value, form }: { value: SignatureValue; form?: boolean }) {
    const src = getSafeSignatureUrl(value?.Signature)
    if (!src) return null
    const signedAt = value.Signed_At
    const formattedDate =
        signedAt && typeof signedAt.seconds === "number"
            ? convertTimestampToTimezone(new Timestamp(signedAt.seconds, signedAt.nanoseconds)).toFormat(
                  "MMMM d, yyyy '@' h:mm a",
              )
            : undefined
    return (
        <div className="flex flex-col gap-1">
            <img
                src={src}
                alt="Signature"
                className={cn(
                    "max-w-full object-contain rounded bg-white",
                    form ? "max-h-[200px] w-fit border border-input" : "max-h-[60px]",
                )}
            />
            {form && formattedDate && <span className="text-xs text-muted-foreground">Signed {formattedDate}</span>}
        </div>
    )
}

interface SignaturePadProps {
    onChange: (dataUrl: string | null) => void
    disabled?: boolean
}

export function SignaturePad({ onChange, disabled }: SignaturePadProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const padRef = useRef<SignaturePadLib | null>(null)
    const onChangeRef = useRef(onChange)
    onChangeRef.current = onChange
    const [isEmpty, setIsEmpty] = useState(true)

    useEffect(() => {
        const canvas = canvasRef.current
        if (!canvas) return
        const pad = new SignaturePadLib(canvas)
        padRef.current = pad

        const handleEndStroke = () => {
            setIsEmpty(pad.isEmpty())
            onChangeRef.current(pad.isEmpty() ? null : pad.toDataURL("image/png"))
        }
        pad.addEventListener("endStroke", handleEndStroke)

        const resize = () => {
            const ratio = Math.max(window.devicePixelRatio || 1, 1)
            const width = Math.round(canvas.offsetWidth * ratio)
            const height = Math.round(canvas.offsetHeight * ratio)
            if (canvas.width === width && canvas.height === height) return
            const data = pad.toData()
            canvas.width = width
            canvas.height = height
            canvas.getContext("2d")?.scale(ratio, ratio)
            pad.clear()
            pad.fromData(data)
        }
        resize()
        const observer = new ResizeObserver(resize)
        observer.observe(canvas)

        return () => {
            observer.disconnect()
            pad.removeEventListener("endStroke", handleEndStroke)
            pad.off()
            padRef.current = null
        }
    }, [])

    useEffect(() => {
        const pad = padRef.current
        if (!pad) return
        if (disabled) pad.off()
        else pad.on()
    }, [disabled])

    const clear = () => {
        padRef.current?.clear()
        setIsEmpty(true)
        onChange(null)
    }

    return (
        <div className="flex flex-col gap-2">
            <div className="relative">
                <canvas
                    ref={canvasRef}
                    className={cn(
                        "w-full h-[200px] rounded-md border border-input bg-white touch-none",
                        disabled ? "cursor-not-allowed opacity-50" : "cursor-crosshair",
                    )}
                />
                {isEmpty && (
                    <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-gray-400">
                        Sign here
                    </span>
                )}
            </div>
            <div>
                <Button type="button" variant="outline" size="sm" onClick={clear} disabled={disabled || isEmpty}>
                    Clear
                </Button>
            </div>
        </div>
    )
}
