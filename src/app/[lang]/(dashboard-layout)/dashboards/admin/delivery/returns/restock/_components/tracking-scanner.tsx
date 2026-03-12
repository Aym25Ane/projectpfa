"use client"

import * as React from "react"
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Package,
  RotateCcw,
  ScanBarcode,
} from "lucide-react"

import type { RestockCopy } from "../_lib/copy"
import type { ScannedOrderData } from "../_lib/queries"

import { cn } from "@/lib/utils"

import { toast } from "@/hooks/use-toast"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { scanTrackingNumber } from "../_lib/actions"

interface TrackingScannerProps {
  onScanSuccess: (data: ScannedOrderData) => void
  disabled?: boolean
  scopeWarehouseId?: number
  copy: RestockCopy
}

export function TrackingScanner({
  onScanSuccess,
  disabled = false,
  scopeWarehouseId,
  copy,
}: TrackingScannerProps) {
  const [scannerInput, setScannerInput] = React.useState("")
  const [isProcessing, setIsProcessing] = React.useState(false)
  const [lastScanResult, setLastScanResult] = React.useState<{
    success: boolean
    message: string
  } | null>(null)
  const [scanCount, setScanCount] = React.useState(0)

  const inputRef = React.useRef<HTMLInputElement>(null)
  const timeoutRef = React.useRef<NodeJS.Timeout | null>(null)
  const processedCodesRef = React.useRef<Map<string, number>>(new Map())

  // Auto-focus the input
  React.useEffect(() => {
    if (inputRef.current && !disabled) {
      inputRef.current.focus()
    }
  }, [disabled])

  // Clean up timeout on unmount
  React.useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
    }
  }, [])

  const processTrackingNumber = React.useCallback(
    async (value: string) => {
      if (!value.trim() || isProcessing || disabled) {
        return
      }

      // Prevent processing the same code within 2 seconds
      const now = Date.now()
      const lastProcessed = processedCodesRef.current.get(value)
      if (lastProcessed && now - lastProcessed < 2000) {
        return
      }

      processedCodesRef.current.set(value, now)

      // Clean up old processed codes
      for (const [code, timestamp] of processedCodesRef.current.entries()) {
        if (now - timestamp > 10000) {
          processedCodesRef.current.delete(code)
        }
      }

      setIsProcessing(true)
      setLastScanResult(null)

      try {
        const result = await scanTrackingNumber({
          trackingNumber: value,
          scopeWarehouseId,
        })

        if (result.success && result.data) {
          setScanCount((prev) => prev + 1)
          setLastScanResult({
            success: true,
            message: `Found order ${result.data.orderNumber}`,
          })

          toast({
            title: copy.scanner.orderFoundTitle,
            description: copy.scanner.orderFoundDescription
              .replace("{orderNumber}", result.data.orderNumber)
              .replace("{count}", String(result.data.items.length)),
          })

          onScanSuccess(result.data)
        } else {
          setLastScanResult({
            success: false,
            message: result.error || "Failed to scan tracking number",
          })

          toast({
            title: copy.scanner.scanFailedTitle,
            description: result.error || copy.scanner.scanFailedDescription,
            variant: "destructive",
          })
        }
      } catch (_error) {
        setLastScanResult({
          success: false,
          message: "An error occurred while scanning",
        })

        toast({
          title: copy.scanner.scanErrorTitle,
          description: copy.scanner.scanErrorDescription,
          variant: "destructive",
        })
      } finally {
        setIsProcessing(false)
        setScannerInput("")
        if (inputRef.current) {
          inputRef.current.focus()
        }
      }
    },
    [isProcessing, disabled, onScanSuccess, scopeWarehouseId, copy]
  )

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setScannerInput(value)

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
    }

    // Auto-submit after scanner stops inputting (300ms delay)
    if (value.length >= 4) {
      timeoutRef.current = setTimeout(() => {
        processTrackingNumber(value)
      }, 300)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault()

      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
        timeoutRef.current = null
      }

      const value = scannerInput.trim()
      if (value) {
        processTrackingNumber(value)
      }
    }
  }

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (scannerInput.trim()) {
      processTrackingNumber(scannerInput.trim())
    }
  }

  const handleClear = () => {
    setScannerInput("")
    setLastScanResult(null)
    processedCodesRef.current.clear()

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }

    if (inputRef.current) {
      inputRef.current.focus()
    }
  }

  return (
    <div className="space-y-4">
      {/* Scanner Status Card */}
      <Card className="border-2 border-dashed">
        <CardContent className="p-6">
          {/* Status Header */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  "flex h-10 w-10 items-center justify-center rounded-lg",
                  isProcessing
                    ? "bg-amber-100 dark:bg-amber-900/30"
                    : disabled
                      ? "bg-muted"
                      : "bg-primary/10"
                )}
              >
                {isProcessing ? (
                  <Loader2 className="h-5 w-5 text-amber-600 animate-spin" />
                ) : (
                  <ScanBarcode
                    className={cn(
                      "h-5 w-5",
                      disabled ? "text-muted-foreground" : "text-primary"
                    )}
                  />
                )}
              </div>
              <div>
                <p className="font-medium">
                  {isProcessing
                    ? copy.scanner.processing
                    : disabled
                      ? copy.scanner.disabled
                      : copy.scanner.ready}
                </p>
                <p className="text-sm text-muted-foreground">
                  {copy.scanner.helper}
                </p>
              </div>
            </div>

            <Badge variant="outline" className="h-8 px-3">
              <Package className="mr-1.5 h-3.5 w-3.5" />
              {copy.scanner.scannedCount.replace("{count}", String(scanCount))}
            </Badge>
          </div>

          {/* Scanner Input */}
          <form onSubmit={handleManualSubmit} className="space-y-4">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <ScanBarcode className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  ref={inputRef}
                  type="text"
                  value={scannerInput}
                  onChange={handleInputChange}
                  onKeyDown={handleKeyDown}
                  placeholder={copy.scanner.placeholder}
                  className="pl-10 h-12 text-lg font-mono"
                  disabled={isProcessing || disabled}
                  autoComplete="off"
                  autoFocus
                />
              </div>
              <Button
                type="submit"
                size="lg"
                className="h-12 px-6"
                disabled={!scannerInput.trim() || isProcessing || disabled}
              >
                {isProcessing ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  copy.scanner.scanButton
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="h-12"
                onClick={handleClear}
                disabled={disabled}
              >
                <RotateCcw className="h-4 w-4" />
              </Button>
            </div>
          </form>

          {/* Last Scan Result */}
          {lastScanResult && (
            <Alert
              variant={lastScanResult.success ? "default" : "destructive"}
              className="mt-4"
            >
              {lastScanResult.success ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <AlertCircle className="h-4 w-4" />
              )}
              <AlertTitle>
                {lastScanResult.success
                  ? copy.scanner.successLabel
                  : copy.scanner.errorLabel}
              </AlertTitle>
              <AlertDescription>{lastScanResult.message}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
