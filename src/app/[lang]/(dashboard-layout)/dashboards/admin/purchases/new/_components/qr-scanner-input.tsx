"use client"

import * as React from "react"
import { toast } from "sonner"
import {
  AlertCircle,
  CheckCircle,
  Loader2,
  RotateCcw,
  Scan,
  Zap,
} from "lucide-react"

import type { ScannedItem } from "../types"
import type { AdminDashboardDictionary } from "@/types"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { scanQRCode } from "../_lib/actions"

interface QRScannerInputProps {
  onItemScanned: (item: ScannedItem, isDuplicate: boolean) => void
  onError: (error: string) => void
  scanCount: number
  isProcessing: boolean
  cartItems: ScannedItem[]
  dictionary: AdminDashboardDictionary["purchases"]["new"]["scanner"]
}

interface QueueItem {
  id: string // Unique ID for this scan event
  qrCode: string
  timestamp: number
}

interface ProcessingResult {
  qrCode: string
  success: boolean
  productName?: string
  isDuplicate?: boolean
  error?: string
}

/**
 * QR Scanner with proper queue-based processing
 *
 * Design principles:
 * 1. Every scan goes into a queue immediately (no blocking)
 * 2. Queue processes items sequentially to avoid race conditions
 * 3. Same QR code can be scanned multiple times - each scan = +1 quantity
 * 4. Visual feedback shows queue status and processing
 * 5. Scanner input is never blocked - always ready for next scan
 */
export function QRScannerInput({
  onItemScanned,
  onError,
  scanCount,
  isProcessing,
  cartItems,
  dictionary,
}: QRScannerInputProps) {
  const [scannerInput, setScannerInput] = React.useState("")
  const [lastScanResult, setLastScanResult] =
    React.useState<ProcessingResult | null>(null)
  const [queue, setQueue] = React.useState<QueueItem[]>([])
  const [isProcessingQueue, setIsProcessingQueue] = React.useState(false)

  const inputRef = React.useRef<HTMLInputElement>(null)
  const inputTimeoutRef = React.useRef<NodeJS.Timeout | null>(null)
  const processingRef = React.useRef(false)
  const queueRef = React.useRef<QueueItem[]>([])
  const scanIdCounter = React.useRef(0)
  // Keep fresh reference to cartItems for the queue processor
  const cartItemsRef = React.useRef(cartItems)

  // Keep refs in sync with state/props
  React.useEffect(() => {
    queueRef.current = queue
  }, [queue])

  React.useEffect(() => {
    cartItemsRef.current = cartItems
  }, [cartItems])

  // Compute number of items in cart (sum of quantities)
  const inCartCount = React.useMemo(() => {
    return cartItems.reduce((sum, it) => sum + (it.quantity ?? 0), 0)
  }, [cartItems])

  // Auto-focus the input when component mounts
  React.useEffect(() => {
    inputRef.current?.focus()
  }, [])

  // Process a single QR code
  const processQRCode = React.useCallback(
    async (qrCode: string): Promise<ProcessingResult> => {
      try {
        const result = await scanQRCode(qrCode)

        if (result.success && result.item) {
          // Check if this item is already in the cart (use ref for fresh value)
          const existingItem = cartItemsRef.current.find(
            (item) =>
              item.variantAssignmentId === result.item!.variantAssignmentId
          )
          const isDuplicate = !!existingItem

          // Always call onItemScanned - parent handles quantity increment
          onItemScanned(result.item, isDuplicate)

          return {
            qrCode,
            success: true,
            productName: result.item.productName,
            isDuplicate,
          }
        } else {
          const errorMessage = result.error || dictionary.errors.invalidQrCode
          onError(errorMessage)
          return {
            qrCode,
            success: false,
            error: errorMessage,
          }
        }
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : dictionary.errors.scanFailed
        onError(errorMessage)
        return {
          qrCode,
          success: false,
          error: errorMessage,
        }
      }
    },
    [
      onItemScanned,
      onError,
      dictionary.errors.invalidQrCode,
      dictionary.errors.scanFailed,
    ]
  )

  // Process the queue sequentially
  const processQueue = React.useCallback(async () => {
    // Prevent concurrent processing
    if (processingRef.current) {
      return
    }

    processingRef.current = true
    setIsProcessingQueue(true)

    while (queueRef.current.length > 0) {
      const item = queueRef.current[0]

      // Process the item
      const result = await processQRCode(item.qrCode)

      // Update last scan result
      setLastScanResult(result)

      // Show toast notification
      if (result.success) {
        if (result.isDuplicate) {
          toast.success(`+1 ${result.productName}`, {
            description: dictionary.toasts.quantityUpdated,
            duration: 1500,
          })
        } else {
          toast.success(
            dictionary.toasts.addedProduct.replace(
              "{product}",
              result.productName ?? ""
            ),
            {
            duration: 1500,
            }
          )
        }
      } else {
        toast.error(result.error || dictionary.errors.scanFailed, {
          duration: 2000,
        })
      }

      // Remove processed item from queue
      setQueue((prev) => prev.slice(1))
      queueRef.current = queueRef.current.slice(1)

      // Small delay between processing to prevent overwhelming the server
      if (queueRef.current.length > 0) {
        await new Promise((resolve) => setTimeout(resolve, 50))
      }
    }

    processingRef.current = false
    setIsProcessingQueue(false)
  }, [processQRCode, dictionary])

  // Add a scan to the queue
  const addToQueue = React.useCallback(
    (qrCode: string) => {
      const trimmedCode = qrCode.trim()
      if (!trimmedCode) return

      // Generate unique ID for this scan event
      scanIdCounter.current += 1
      const newItem: QueueItem = {
        id: `scan-${scanIdCounter.current}-${Date.now()}`,
        qrCode: trimmedCode,
        timestamp: Date.now(),
      }

      // Add to queue immediately
      setQueue((prev) => [...prev, newItem])
      queueRef.current = [...queueRef.current, newItem]

      // Start processing if not already running
      if (!processingRef.current) {
        processQueue()
      }
    },
    [processQueue]
  )

  // Handle input change - detect complete QR codes
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setScannerInput(value)

    // Clear existing timeout
    if (inputTimeoutRef.current) {
      clearTimeout(inputTimeoutRef.current)
    }

    // QR code pattern: productRef-variantAssignmentId-variantId
    // Example: PROD-001-123-456
    const qrCodePattern = /^.+-\d+-\d+$/

    if (qrCodePattern.test(value)) {
      // Small delay to ensure the scanner has finished sending characters
      // Most barcode scanners send all characters within 50-100ms
      inputTimeoutRef.current = setTimeout(() => {
        addToQueue(value)
        setScannerInput("") // Clear input immediately for next scan
        inputRef.current?.focus()
      }, 100)
    }
  }

  // Handle keyboard events for manual entry and scanner "Enter" key
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault()

      // Clear any pending timeout
      if (inputTimeoutRef.current) {
        clearTimeout(inputTimeoutRef.current)
        inputTimeoutRef.current = null
      }

      if (scannerInput.trim()) {
        addToQueue(scannerInput)
        setScannerInput("")
      }
    }
  }

  // Handle manual submit button
  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    if (inputTimeoutRef.current) {
      clearTimeout(inputTimeoutRef.current)
      inputTimeoutRef.current = null
    }

    if (scannerInput.trim()) {
      addToQueue(scannerInput)
      setScannerInput("")
      inputRef.current?.focus()
    }
  }

  // Clear everything and reset
  const handleClear = () => {
    // Clear input
    setScannerInput("")
    setLastScanResult(null)

    // Clear queue
    setQueue([])
    queueRef.current = []

    // Clear timeout
    if (inputTimeoutRef.current) {
      clearTimeout(inputTimeoutRef.current)
      inputTimeoutRef.current = null
    }

    // Refocus
    inputRef.current?.focus()

    toast.info(dictionary.toasts.scannerCleared)
  }

  // Cleanup on unmount
  React.useEffect(() => {
    return () => {
      if (inputTimeoutRef.current) {
        clearTimeout(inputTimeoutRef.current)
      }
    }
  }, [])

  const queueLength = queue.length
  const isActive = isProcessingQueue || queueLength > 0

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2">
          <Scan className="h-5 w-5" />
          {dictionary.title}
          {isActive && (
            <Badge variant="secondary" className="ml-auto">
              <Loader2 className="h-3 w-3 mr-1 animate-spin" />
              {dictionary.status.processing}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Scanner Status Bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div
              className={`w-2 h-2 rounded-full transition-colors ${
                isActive ? "bg-yellow-500 animate-pulse" : "bg-green-500"
              }`}
            />
            <span className="text-sm text-muted-foreground">
              {isActive
                ? dictionary.status.processingEllipsis
                : dictionary.status.readyToScan}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="tabular-nums">
              {dictionary.counts.inCart.replace(
                "{count}",
                inCartCount.toString()
              )}
            </Badge>
            <Badge variant="secondary" className="tabular-nums">
              {dictionary.counts.scanned.replace(
                "{count}",
                scanCount.toString()
              )}
            </Badge>
          </div>
        </div>

        {/* Queue Status */}
        {queueLength > 0 && (
          <Alert className="py-2">
            <Zap className="h-4 w-4" />
            <AlertDescription className="flex items-center justify-between">
              <span>
                {dictionary.queue.inQueue.replace(
                  "{count}",
                  queueLength.toString()
                )}
              </span>
              <span className="text-xs text-muted-foreground">
                {dictionary.status.processingEllipsis}
              </span>
            </AlertDescription>
          </Alert>
        )}

        {/* Scanner Input */}
        <form onSubmit={handleManualSubmit}>
          <div className="space-y-2">
            <label htmlFor="scanner-input" className="text-sm font-medium">
              {dictionary.input.label}
            </label>
            <div className="flex gap-2">
              <Input
                id="scanner-input"
                ref={inputRef}
                type="text"
                value={scannerInput}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                placeholder={dictionary.input.placeholder}
                className="font-mono text-base"
                disabled={isProcessing}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                autoFocus
              />
              <Button
                type="submit"
                disabled={!scannerInput.trim() || isProcessing}
                size="icon"
                title={dictionary.input.submitTitle}
              >
                <Scan className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleClear}
                size="icon"
                title={dictionary.input.clearTitle}
              >
                <RotateCcw className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </form>

        {/* Last Scan Result */}
        {lastScanResult && (
          <div
            className={`p-3 rounded-lg border ${
              lastScanResult.success
                ? "bg-green-50 border-green-200 dark:bg-green-950/20 dark:border-green-900"
                : "bg-red-50 border-red-200 dark:bg-red-950/20 dark:border-red-900"
            }`}
          >
            <div className="flex items-center gap-2 text-sm">
              {lastScanResult.success ? (
                <>
                  <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
                  <span className="font-medium">
                    {lastScanResult.isDuplicate
                      ? dictionary.result.incremented
                      : dictionary.result.added}
                    :
                  </span>
                  <span>{lastScanResult.productName}</span>
                </>
              ) : (
                <>
                  <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
                  <span className="font-medium">{dictionary.result.error}:</span>
                  <span>{lastScanResult.error}</span>
                </>
              )}
            </div>
            <code className="text-xs text-muted-foreground mt-1 block">
              {lastScanResult.qrCode}
            </code>
          </div>
        )}

        {/* Instructions */}
        <div className="text-xs text-muted-foreground space-y-1 pt-2 border-t">
          <p>
            {dictionary.instructions.rapidScanning}
          </p>
          <p>
            {dictionary.instructions.sameProduct}
          </p>
          <p>
            {dictionary.instructions.queue}
          </p>
          <p>
            {dictionary.instructions.manual}
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
