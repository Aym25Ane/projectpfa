"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  BarcodeFormat,
  BrowserMultiFormatReader,
  DecodeHintType,
} from "@zxing/library"
import { toast } from "sonner"
import {
  Camera,
  Flashlight,
  FlashlightOff,
  Keyboard,
  Loader2,
  Search,
} from "lucide-react"

import type { Result } from "@zxing/library"

import { cn } from "@/lib/utils"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useDeliveryDictionary } from "../../_components/delivery-i18n-provider"
import {
  formatDeliveryCopy,
  translateDeliveryError,
} from "../../_lib/delivery-i18n"
import { lookupByBarcode } from "../../_lib/actions"

interface BarcodeScannerClientProps {
  locale: string
  embedded?: boolean
  redirectOnSuccess?: boolean
  onResolved?: (data: {
    order: { orderNumber: string }
    delivery: { id: string; deliveryNumber: string; status: string }
    pickupAction?: string
  }) => void | Promise<void>
}

export function BarcodeScannerClient({
  locale,
  embedded = false,
  redirectOnSuccess = true,
  onResolved,
}: BarcodeScannerClientProps) {
  const t = useDeliveryDictionary()
  const router = useRouter()
  const videoRef = React.useRef<HTMLVideoElement>(null)
  const readerRef = React.useRef<BrowserMultiFormatReader | null>(null)
  const [scanning, setScanning] = React.useState(false)
  const [manualMode, setManualMode] = React.useState(false)
  const [manualCode, setManualCode] = React.useState("")
  const [searching, setSearching] = React.useState(false)
  const [cameraError, setCameraError] = React.useState<string | null>(null)
  const [torchEnabled, setTorchEnabled] = React.useState(false)
  const [torchSupported, setTorchSupported] = React.useState(false)

  const handleLookup = React.useCallback(
    async (code: string) => {
      if (!code.trim() || searching) return

      setSearching(true)
      try {
        const result = await lookupByBarcode(code.trim())

        if (result.error) {
          toast.error(translateDeliveryError(result.error, t))
          return
        }

        if (result.data?.delivery) {
          const toastMessage =
            result.data.pickupAction === "picked-up"
              ? formatDeliveryCopy(t.toasts.parcelPickedUp, {
                  deliveryNumber: result.data.delivery.deliveryNumber,
                })
              : formatDeliveryCopy(t.toasts.foundDelivery, {
                  deliveryNumber: result.data.delivery.deliveryNumber,
                })

          toast.success(toastMessage)
          await onResolved?.(result.data)
          if (redirectOnSuccess) {
            router.push(`/${locale}/delivery/deliver/${result.data.delivery.id}`)
          }
        } else {
          toast.error(t.errors.noBarcodeResult)
        }
      } catch (_error) {
        toast.error(t.errors.barcodeLookup)
      } finally {
        setSearching(false)
        setManualCode("")
      }
    },
    [locale, onResolved, redirectOnSuccess, router, searching, t]
  )

  const startScanning = React.useCallback(async () => {
    if (!videoRef.current) return

    try {
      const hints = new Map<DecodeHintType, any>()
      hints.set(DecodeHintType.POSSIBLE_FORMATS, [
        BarcodeFormat.CODE_128,
        BarcodeFormat.EAN_13,
        BarcodeFormat.EAN_8,
        BarcodeFormat.QR_CODE,
        BarcodeFormat.CODE_39,
      ])

      readerRef.current = new BrowserMultiFormatReader(hints)
      // Use navigator.mediaDevices to get video devices
      const mediaDevices = await navigator.mediaDevices.enumerateDevices()
      const devices = mediaDevices.filter(
        (device) => device.kind === "videoinput"
      )

      if (devices.length === 0) {
        setCameraError(t.errors.cameraNotFound)
        return
      }

      // Prefer back camera
      const backCamera = devices.find(
        (d) =>
          d.label.toLowerCase().includes("back") ||
          d.label.toLowerCase().includes("rear")
      )
      const deviceId = backCamera?.deviceId || devices[0].deviceId

      setScanning(true)
      setCameraError(null)

      await readerRef.current.decodeFromVideoDevice(
        deviceId,
        videoRef.current,
        (result: Result | undefined, _error: Error | undefined) => {
          if (result) {
            const code = result.getText()
            // Stop scanning after successful read
            readerRef.current?.reset()
            setScanning(false)
            handleLookup(code)
          }
        }
      )

      // Check torch support
      const track = videoRef.current?.srcObject as MediaStream
      if (track) {
        const videoTrack = track.getVideoTracks()[0]
        const capabilities = videoTrack.getCapabilities() as any
        setTorchSupported(!!capabilities.torch)
      }
    } catch (error) {
      console.error("Camera error:", error)
      setCameraError(t.errors.cameraAccess)
      setScanning(false)
    }
  }, [handleLookup, t])

  const stopScanning = React.useCallback(() => {
    readerRef.current?.reset()
    setScanning(false)
    setTorchEnabled(false)
  }, [])

  const toggleTorch = async () => {
    if (!videoRef.current?.srcObject) return

    try {
      const track = (
        videoRef.current.srcObject as MediaStream
      ).getVideoTracks()[0]
      const newTorchState = !torchEnabled
      await track.applyConstraints({
        advanced: [{ torch: newTorchState } as any],
      })
      setTorchEnabled(newTorchState)
    } catch (error) {
      console.error("Torch toggle error:", error)
    }
  }

  // Cleanup on unmount
  React.useEffect(() => {
    return () => {
      readerRef.current?.reset()
    }
  }, [])

  return (
    <div
      className={cn(
        "mx-auto flex w-full max-w-md flex-col gap-5",
        embedded ? "p-0" : "p-4 sm:gap-6 sm:p-6"
      )}
    >
      {!embedded && (
        <div className="flex flex-col gap-1 text-center">
          <h1 className="text-2xl font-bold tracking-tight">{t.scan.title}</h1>
          <p className="text-sm text-muted-foreground">{t.scan.description}</p>
        </div>
      )}

      {/* Toggle Mode */}
      <div className="mx-auto flex w-full max-w-[280px] rounded-full border bg-muted/50 p-1 mb-2">
        <button
          onClick={() => {
            setManualMode(false)
            setCameraError(null)
          }}
          className={cn(
            "flex h-8 flex-1 items-center justify-center rounded-full text-xs font-medium transition-all",
            !manualMode
              ? "bg-background text-foreground shadow-sm ring-1 ring-border"
              : "text-muted-foreground hover:bg-background/50 hover:text-foreground"
          )}
        >
          <Camera className="mr-1.5 h-3.5 w-3.5" />
          {t.scan.cameraMode}
        </button>
        <button
          onClick={() => {
            stopScanning()
            setManualMode(true)
          }}
          className={cn(
            "flex h-8 flex-1 items-center justify-center rounded-full text-xs font-medium transition-all",
            manualMode
              ? "bg-background text-foreground shadow-sm ring-1 ring-border"
              : "text-muted-foreground hover:bg-background/50 hover:text-foreground"
          )}
        >
          <Keyboard className="mr-1.5 h-3.5 w-3.5" />
          {t.scan.manualMode}
        </button>
      </div>

      {/* Camera View */}
      {!manualMode && (
        <Card className="overflow-hidden border-0 shadow-lg ring-1 ring-border">
          <CardContent className="relative p-0">
            <div className="aspect-square bg-black relative rounded-lg overflow-hidden">
              <video
                ref={videoRef}
                className="h-full w-full object-cover opacity-90"
                playsInline
              />

              {!scanning && !cameraError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/40 backdrop-blur-sm">
                  <div className="rounded-full bg-background/10 p-4 ring-1 ring-white/20">
                    <Camera className="h-10 w-10 text-white" />
                  </div>
                  <Button
                    onClick={startScanning}
                    size="lg"
                    className="rounded-full px-8 font-medium"
                  >
                    {t.scan.startScanning}
                  </Button>
                </div>
              )}

              {cameraError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/80 p-6 text-center">
                  <div className="rounded-full bg-red-500/20 p-3">
                    <FlashlightOff className="h-6 w-6 text-red-500" />
                  </div>
                  <p className="text-sm font-medium text-white">
                    {cameraError}
                  </p>
                  <Button onClick={startScanning} variant="secondary" size="sm">
                    {t.scan.tryAgain}
                  </Button>
                </div>
              )}

              {scanning && (
                <>
                  {/* Scanner Frame */}
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-12">
                    <div className="relative aspect-square w-full max-w-[240px]">
                      {/* Corners */}
                      <div className="absolute left-0 top-0 h-10 w-10 rounded-tl-xl border-l-[3px] border-t-[3px] border-white shadow-sm" />
                      <div className="absolute right-0 top-0 h-10 w-10 rounded-tr-xl border-r-[3px] border-t-[3px] border-white shadow-sm" />
                      <div className="absolute bottom-0 left-0 h-10 w-10 rounded-bl-xl border-b-[3px] border-l-[3px] border-white shadow-sm" />
                      <div className="absolute bottom-0 right-0 h-10 w-10 rounded-br-xl border-b-[3px] border-r-[3px] border-white shadow-sm" />

                      {/* Scan Line Animation */}
                      <div className="absolute left-0 right-0 top-0 h-0.5 animate-scan bg-primary shadow-[0_0_8px_rgba(var(--primary),0.8)]" />
                    </div>
                  </div>

                  {/* Overlay Dimmer */}
                  <div className="absolute inset-0 pointer-events-none border-[40px] border-black/50" />
                </>
              )}
            </div>

            {scanning && (
              <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-4 z-20">
                {torchSupported && (
                  <Button
                    variant="secondary"
                    size="icon"
                    className="h-10 w-10 rounded-full bg-black/40 text-white hover:bg-black/60 backdrop-blur-md border-0"
                    onClick={toggleTorch}
                  >
                    {torchEnabled ? (
                      <Flashlight className="h-5 w-5 text-yellow-400" />
                    ) : (
                      <FlashlightOff className="h-5 w-5" />
                    )}
                  </Button>
                )}
                <Button
                  variant="destructive"
                  size="sm"
                  className="rounded-full px-6 font-medium shadow-lg"
                  onClick={stopScanning}
                >
                  {t.scan.stop}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Manual Entry */}
      {manualMode && (
        <Card className="border-dashed shadow-sm">
          <CardHeader className="text-center pb-2">
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <Keyboard className="h-6 w-6 text-primary" />
            </div>
            <CardTitle className="text-lg">{t.scan.manualEntry}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Input
                placeholder={t.scan.manualPlaceholder}
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleLookup(manualCode)
                }}
                className="text-center font-mono text-lg tracking-wider"
                autoFocus
              />
              <p className="text-center text-xs text-muted-foreground">
                {t.scan.manualHint}
              </p>
            </div>
            <Button
              className="w-full"
              size="lg"
              disabled={!manualCode.trim() || searching}
              onClick={() => handleLookup(manualCode)}
            >
              {searching ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t.scan.searching}
                </>
              ) : (
                <>
                  <Search className="mr-2 h-4 w-4" />
                  {t.scan.searchPackage}
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
