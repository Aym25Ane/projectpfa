"use client"

import * as React from "react"
import Image from "next/image"
import { toast } from "sonner"
import {
  AlertCircle,
  CheckCircle,
  Loader2,
  Package2,
  RotateCcw,
  Scan,
  Zap,
} from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { scanBarcodeForTransfer } from "../_lib/actions"
import { useTransferCart } from "./transfer-cart-provider"

// ─── Types ───────────────────────────────────────────────────
interface QueueItem {
  id: string
  barcode: string
  timestamp: number
}

interface ScanResult {
  barcode: string
  success: boolean
  productName?: string
  variantName?: string
  image?: string
  isDuplicate: boolean
  hitLimit: boolean
  newQuantity?: number
  error?: string
  timestamp: number
}

/**
 * Transfer Barcode Scanner
 *
 * Design principles:
 * 1. Every scan goes into a queue immediately (input is never blocked)
 * 2. Queue processes items sequentially to avoid race conditions
 * 3. Same barcode scanned again → +1 quantity, item moves to top of cart
 * 4. Every scan verifies stock availability against the database
 * 5. Visual feedback shows queue depth, last result, and scan history
 */
export function TransferBarcodeScanner() {
  const { addToCartFromScan, cart } = useTransferCart()

  const [scannerInput, setScannerInput] = React.useState("")
  const [queue, setQueue] = React.useState<QueueItem[]>([])
  const [isProcessingQueue, setIsProcessingQueue] = React.useState(false)
  const [scanHistory, setScanHistory] = React.useState<ScanResult[]>([])
  const [scanCount, setScanCount] = React.useState(0)

  const inputRef = React.useRef<HTMLInputElement>(null)
  const inputTimeoutRef = React.useRef<NodeJS.Timeout | null>(null)
  const processingRef = React.useRef(false)
  const queueRef = React.useRef<QueueItem[]>([])
  const scanIdCounter = React.useRef(0)

  // Keep ref in sync
  React.useEffect(() => {
    queueRef.current = queue
  }, [queue])

  // Auto-focus on mount
  React.useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus(), 100)
    return () => clearTimeout(timer)
  }, [])

  // ── Process a single barcode against the server ──
  const processBarcode = React.useCallback(
    async (barcode: string): Promise<ScanResult> => {
      try {
        const result = await scanBarcodeForTransfer(barcode)

        if (result.success && result.item) {
          // Add to cart (moves to top if already exists)
          const { isNew, newQuantity, hitLimit } =
            addToCartFromScan(result.item)

          if (hitLimit) {
            return {
              barcode,
              success: false,
              productName: result.item.productName,
              variantName: result.item.variantName,
              image: result.item.image,
              isDuplicate: !isNew,
              hitLimit: true,
              newQuantity,
              error: `Stock limit reached — only ${result.item.availableStock} available in main stock`,
              timestamp: Date.now(),
            }
          }

          return {
            barcode,
            success: true,
            productName: result.item.productName,
            variantName: result.item.variantName,
            image: result.item.image,
            isDuplicate: !isNew,
            hitLimit: false,
            newQuantity,
            timestamp: Date.now(),
          }
        } else {
          return {
            barcode,
            success: false,
            isDuplicate: false,
            hitLimit: false,
            error: result.error || "Unknown error",
            timestamp: Date.now(),
          }
        }
      } catch (error) {
        return {
          barcode,
          success: false,
          isDuplicate: false,
          hitLimit: false,
          error:
            error instanceof Error ? error.message : "Failed to scan barcode",
          timestamp: Date.now(),
        }
      }
    },
    [addToCartFromScan]
  )

  // ── Sequential queue processor ──
  const processQueue = React.useCallback(async () => {
    if (processingRef.current) return

    processingRef.current = true
    setIsProcessingQueue(true)

    while (queueRef.current.length > 0) {
      const item = queueRef.current[0]
      const result = await processBarcode(item.barcode)

      // Update history (keep last 15)
      setScanHistory((prev) => [result, ...prev].slice(0, 15))
      setScanCount((c) => c + 1)

      // Toast feedback
      if (result.success) {
        if (result.isDuplicate) {
          toast.success(`+1 → ${result.productName}`, {
            description: `${result.variantName} • qty ${result.newQuantity}`,
            duration: 1500,
          })
        } else {
          toast.success(`Added ${result.productName}`, {
            description: result.variantName,
            duration: 1500,
          })
        }
      } else if (result.hitLimit) {
        toast.warning(`Stock limit reached — ${result.productName}`, {
          description: `${result.variantName} • max ${result.newQuantity} in main stock`,
          duration: 3500,
        })
      } else {
        toast.error(result.error || "Scan failed", {
          description: result.barcode,
          duration: 2500,
        })
      }

      // Dequeue
      setQueue((prev) => prev.slice(1))
      queueRef.current = queueRef.current.slice(1)

      // Small delay between items to prevent overwhelming the server
      if (queueRef.current.length > 0) {
        await new Promise((r) => setTimeout(r, 50))
      }
    }

    processingRef.current = false
    setIsProcessingQueue(false)
  }, [processBarcode])

  // ── Enqueue a barcode ──
  const addToQueue = React.useCallback(
    (barcode: string) => {
      const trimmed = barcode.trim()
      if (!trimmed) return

      scanIdCounter.current += 1
      const newItem: QueueItem = {
        id: `scan-${scanIdCounter.current}-${Date.now()}`,
        barcode: trimmed,
        timestamp: Date.now(),
      }

      setQueue((prev) => [...prev, newItem])
      queueRef.current = [...queueRef.current, newItem]

      if (!processingRef.current) {
        processQueue()
      }
    },
    [processQueue]
  )

  // ── Input handlers ──
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setScannerInput(value)

    if (inputTimeoutRef.current) clearTimeout(inputTimeoutRef.current)

    // Auto-detect barcode pattern: PRODUCTCODE-VARIANTID-ASSIGNMENTID
    const barcodePattern = /^.+-\d+-\d+$/
    if (barcodePattern.test(value)) {
      inputTimeoutRef.current = setTimeout(() => {
        addToQueue(value)
        setScannerInput("")
        inputRef.current?.focus()
      }, 100)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault()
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

  const handleClear = () => {
    setScannerInput("")
    setScanHistory([])
    setScanCount(0)
    setQueue([])
    queueRef.current = []
    if (inputTimeoutRef.current) clearTimeout(inputTimeoutRef.current)
    inputRef.current?.focus()
    toast.info("Scanner reset")
  }

  // Cleanup
  React.useEffect(() => {
    return () => {
      if (inputTimeoutRef.current) clearTimeout(inputTimeoutRef.current)
    }
  }, [])

  const queueLength = queue.length
  const isActive = isProcessingQueue || queueLength > 0
  const lastResult = scanHistory[0] ?? null

  return (
    <Card className="border-2 border-dashed border-primary/30 bg-primary/[0.02]">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-base">
            <div className="relative">
              <Scan className="h-5 w-5" />
              {isActive && (
                <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-yellow-500 animate-pulse" />
              )}
            </div>
            Barcode Scanner
          </div>
          <div className="flex items-center gap-2">
            {queueLength > 0 && (
              <Badge
                variant="secondary"
                className="tabular-nums animate-pulse"
              >
                <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                {queueLength} in queue
              </Badge>
            )}
            <Badge variant="outline" className="tabular-nums">
              {scanCount} scanned
            </Badge>
            <Badge variant="outline" className="tabular-nums">
              {cart.totalQuantity} in cart
            </Badge>
          </div>
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-3">
        {/* ── Scanner status indicator ── */}
        <div className="flex items-center gap-2">
          <div
            className={`h-2.5 w-2.5 rounded-full transition-colors ${
              isActive
                ? "bg-yellow-500 animate-pulse"
                : "bg-green-500 shadow-[0_0_6px_rgba(34,197,94,0.4)]"
            }`}
          />
          <span className="text-sm font-medium text-muted-foreground">
            {isActive ? "Processing scans..." : "Ready — point scanner here"}
          </span>
        </div>

        {/* ── Scanner input ── */}
        <form onSubmit={handleManualSubmit}>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Scan className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                ref={inputRef}
                type="text"
                value={scannerInput}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                placeholder="Scan barcode or type code..."
                className="pl-10 font-mono text-base h-11 border-primary/20 focus-visible:ring-primary/30"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                autoFocus
              />
            </div>
            <Button
              type="submit"
              disabled={!scannerInput.trim()}
              size="icon"
              className="h-11 w-11"
              title="Submit"
            >
              <Scan className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleClear}
              size="icon"
              className="h-11 w-11"
              title="Reset scanner"
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
          </div>
        </form>

        {/* ── Queue alert ── */}
        {queueLength > 0 && (
          <Alert className="py-2 border-yellow-300 bg-yellow-50 dark:bg-yellow-950/20">
            <Zap className="h-4 w-4 text-yellow-600" />
            <AlertDescription className="flex items-center justify-between text-yellow-700 dark:text-yellow-400">
              <span>
                {queueLength} scan{queueLength > 1 ? "s" : ""} queued
              </span>
              <Loader2 className="h-3 w-3 animate-spin" />
            </AlertDescription>
          </Alert>
        )}

        {/* ── Last scan result (prominent) ── */}
        {lastResult && (
          <div
            className={`rounded-lg border p-3 transition-all ${
              lastResult.success
                ? "bg-green-50 border-green-200 dark:bg-green-950/20 dark:border-green-800"
                : lastResult.hitLimit
                  ? "bg-amber-50 border-amber-200 dark:bg-amber-950/20 dark:border-amber-800"
                  : "bg-red-50 border-red-200 dark:bg-red-950/20 dark:border-red-800"
            }`}
          >
            <div className="flex items-center gap-3">
              {lastResult.success && lastResult.image ? (
                <div className="relative h-10 w-10 overflow-hidden rounded-md bg-gray-100 flex-shrink-0">
                  <Image
                    src={lastResult.image}
                    alt={lastResult.productName || ""}
                    fill
                    className="object-cover"
                    sizes="40px"
                  />
                </div>
              ) : lastResult.success ? (
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-green-100 dark:bg-green-900/30">
                  <Package2 className="h-5 w-5 text-green-600 dark:text-green-400" />
                </div>
              ) : lastResult.hitLimit ? (
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-amber-100 dark:bg-amber-900/30">
                  <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                </div>
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-red-100 dark:bg-red-900/30">
                  <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400" />
                </div>
              )}

              <div className="flex-1 min-w-0">
                {lastResult.success ? (
                  <>
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400 flex-shrink-0" />
                      <span className="font-medium text-sm truncate">
                        {lastResult.isDuplicate ? "+1 →" : "Added:"}{" "}
                        {lastResult.productName}
                      </span>
                      {lastResult.isDuplicate && lastResult.newQuantity && (
                        <Badge
                          variant="secondary"
                          className="text-xs flex-shrink-0"
                        >
                          qty {lastResult.newQuantity}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground truncate mt-0.5">
                      {lastResult.variantName}
                    </p>
                  </>
                ) : lastResult.hitLimit ? (
                  <>
                    <div className="flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400 flex-shrink-0" />
                      <span className="font-medium text-sm text-amber-700 dark:text-amber-400 truncate">
                        Stock limit — {lastResult.productName}
                      </span>
                      {lastResult.newQuantity !== undefined && (
                        <Badge
                          variant="outline"
                          className="text-xs flex-shrink-0 border-amber-300 text-amber-700 dark:text-amber-400"
                        >
                          max {lastResult.newQuantity}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-amber-600 dark:text-amber-400 mt-0.5">
                      {lastResult.variantName} — no more stock available
                    </p>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400 flex-shrink-0" />
                      <span className="font-medium text-sm text-red-700 dark:text-red-400">
                        Error
                      </span>
                    </div>
                    <p className="text-xs text-red-600 dark:text-red-400 mt-0.5">
                      {lastResult.error}
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── Scan history (compact) ── */}
        {scanHistory.length > 1 && (
          <div className="pt-1">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-muted-foreground">
                Recent scans
              </span>
              <span className="text-xs text-muted-foreground">
                {scanHistory.length} total
              </span>
            </div>
            <ScrollArea className="h-[120px]">
              <div className="space-y-1">
                {scanHistory.slice(1).map((result, i) => (
                  <div
                    key={`${result.barcode}-${result.timestamp}-${i}`}
                    className={`flex items-center gap-2 rounded px-2 py-1 text-xs ${
                      result.success
                        ? "text-muted-foreground"
                        : result.hitLimit
                          ? "text-amber-600 bg-amber-50/50 dark:bg-amber-950/10"
                          : "text-red-500 bg-red-50/50 dark:bg-red-950/10"
                    }`}
                  >
                    {result.success ? (
                      <CheckCircle className="h-3 w-3 text-green-500 flex-shrink-0" />
                    ) : result.hitLimit ? (
                      <AlertCircle className="h-3 w-3 text-amber-500 flex-shrink-0" />
                    ) : (
                      <AlertCircle className="h-3 w-3 text-red-500 flex-shrink-0" />
                    )}
                    <span className="truncate flex-1">
                      {result.success
                        ? `${result.isDuplicate ? "+" : ""}${result.productName}`
                        : result.hitLimit
                          ? `⚠ ${result.productName} (max ${result.newQuantity})`
                          : result.error}
                    </span>
                    {result.success && result.variantName && (
                      <span className="text-muted-foreground/60 truncate max-w-[80px]">
                        {result.variantName}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>
        )}

        {/* ── Tip ── */}
        {scanHistory.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-2">
            Point your handheld scanner at the input field. Each scan adds +1 to
            the cart. Duplicate scans increment quantity.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
