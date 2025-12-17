"use client"

import * as React from "react"
import {
  AlertCircle,
  CheckCircle,
  QrCode,
  RotateCcw,
  ShoppingCart,
} from "lucide-react"

import type { AddToCartResult, CartItem, CartState } from "../types"

import { cn } from "@/lib/utils"

import { toast } from "@/hooks/use-toast"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { scanBarcode } from "../_lib/actions"

interface QRScannerProps {
  onScanSuccess: () => void
  cart: CartState
  addToCart: (item: Omit<CartItem, "id" | "totalPrice">) => AddToCartResult
  priceMode: "customer" | "bulk"
}

export function QRScanner({
  onScanSuccess,
  cart,
  addToCart,
  priceMode,
}: QRScannerProps) {
  const [scannerInput, setScannerInput] = React.useState("")
  const [lastScan, setLastScan] = React.useState<string>("")
  const [processingQueue, setProcessingQueue] = React.useState<string[]>([])
  const [currentlyProcessing, setCurrentlyProcessing] = React.useState(false)
  const [scanCount, setScanCount] = React.useState(0)

  const inputRef = React.useRef<HTMLInputElement>(null)
  const timeoutRef = React.useRef<NodeJS.Timeout | null>(null)
  const queueRef = React.useRef<string[]>([])
  const processedCodesRef = React.useRef<Map<string, number>>(new Map())
  const isProcessingRef = React.useRef(false) // Extra lock to prevent double processing

  // Auto-focus the input when component mounts
  React.useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus()
    }
  }, [])

  // Handle scanner input processing
  const handleScannerInput = React.useCallback(
    async (value: string) => {
      if (!value.trim()) {
        return
      }

      // Prevent double processing - use ref for immediate check
      if (isProcessingRef.current) {
        return
      }

      // Prevent the exact same scan within 500ms to avoid rapid-fire duplicates from scanner
      const now = Date.now()
      const lastProcessed = processedCodesRef.current.get(value)
      if (lastProcessed && now - lastProcessed < 500) {
        return
      }

      // Set processing lock immediately
      isProcessingRef.current = true
      processedCodesRef.current.set(value, now)

      // Clean up old processed codes
      for (const [code, timestamp] of processedCodesRef.current.entries()) {
        if (now - timestamp > 5000) {
          processedCodesRef.current.delete(code)
        }
      }

      try {
        const result = await scanBarcode(value)

        if (result.success && result.data) {
          // Check if this item is already in the cart
          const existingItem = cart.items.find(
            (item) =>
              item.productVariantAssignmentId ===
              result.data!.productVariantAssignmentId
          )

          // Use the correct price based on priceMode (same as manual selection)
          // customerPrice = posPrice, bulkPrice = sellingPrice
          const basePrice =
            priceMode === "bulk"
              ? result.data.bulkPrice
              : result.data.customerPrice

          // Add product to cart using the returned data structure
          const addResult = addToCart({
            productId: result.data.productId,
            productVariantAssignmentId: result.data.productVariantAssignmentId,
            productName: result.data.productName,
            variantName: result.data.variantName,
            sku: result.data.sku,
            quantity: 1,
            price: basePrice,
            customerPrice: result.data.customerPrice,
            bulkPrice: result.data.bulkPrice,
            availableQuantity: result.data.availableQuantity,
            warehouseStockId: result.data.warehouseStockId,
            imageUrl: result.data.imageUrl,
          })

          setLastScan(value)
          setScanCount((prev) => prev + 1)

          // Show appropriate message based on add result
          if (existingItem) {
            if (addResult.wasMaxReached) {
              toast({
                title: "Maximum Quantity Reached",
                description: `Cannot add more ${result.data.productName}. Maximum available: ${addResult.newQuantity}`,
                variant: "destructive",
              })
            } else if (addResult.wasUpdated) {
              toast({
                title: "Quantity Updated",
                description: `Updated quantity for ${result.data.productName} to ${addResult.newQuantity}`,
              })
            }
          } else {
            toast({
              title: "Product Added",
              description: `${result.data.productName} added to cart`,
            })
          }

          onScanSuccess()
        } else {
          const errorMessage =
            result.error || "Invalid QR code or product not available"
          toast({
            title: "Scan Failed",
            description: errorMessage,
            variant: "destructive",
          })
        }
      } catch (_error) {
        toast({
          title: "Error",
          description: "Scanning failed",
          variant: "destructive",
        })
      } finally {
        // Release processing lock after a short delay to prevent rapid re-processing
        setTimeout(() => {
          isProcessingRef.current = false
        }, 200)
      }
    },
    [cart.items, addToCart, onScanSuccess, priceMode]
  )

  // Process queue continuously
  const processQueue = React.useCallback(async () => {
    if (currentlyProcessing || queueRef.current.length === 0) {
      return
    }

    setCurrentlyProcessing(true)
    const nextCode = queueRef.current.shift()

    if (nextCode) {
      setProcessingQueue([...queueRef.current])
      await handleScannerInput(nextCode)
    }

    setCurrentlyProcessing(false)

    if (queueRef.current.length > 0) {
      setTimeout(processQueue, 100)
    }
  }, [currentlyProcessing, handleScannerInput])

  // Add to queue - Allow duplicate scans for quantity increment
  const addToQueue = React.useCallback(
    (qrCode: string) => {
      if (!qrCode.trim()) {
        return
      }

      // Always add to queue - remove duplicate prevention to allow quantity increment
      queueRef.current.push(qrCode)
      setProcessingQueue([...queueRef.current])

      if (!currentlyProcessing) {
        processQueue()
      }
    },
    [currentlyProcessing, processQueue]
  )

  // Handle input change with queue
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setScannerInput(value)

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
    }

    // Auto-submit when input looks like a barcode/QR code
    // Increased timeout to 300ms to allow scanner to complete sending all characters
    if (value.length >= 6) {
      timeoutRef.current = setTimeout(() => {
        // Only process if we're not already processing
        if (!isProcessingRef.current) {
          addToQueue(value)
          setScannerInput("")
        }

        if (inputRef.current) {
          inputRef.current.focus()
        }
      }, 300)
    }
  }

  // Handle key down for Enter key (scanners often send Enter at the end)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault()

      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
        timeoutRef.current = null
      }

      const value = scannerInput.trim()
      if (value && !isProcessingRef.current) {
        addToQueue(value)
        setScannerInput("")
      }

      if (inputRef.current) {
        inputRef.current.focus()
      }
    }
  }

  // Handle manual submit
  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (scannerInput.trim()) {
      addToQueue(scannerInput.trim())
      setScannerInput("")

      if (inputRef.current) {
        inputRef.current.focus()
      }
    }
  }

  // Clear input and refocus
  const handleClear = () => {
    setScannerInput("")
    setLastScan("")
    queueRef.current = []
    setProcessingQueue([])
    processedCodesRef.current.clear()

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }

    if (inputRef.current) {
      inputRef.current.focus()
    }
  }

  // Cleanup timeout on unmount
  React.useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
        timeoutRef.current = null
      }
    }
  }, [])

  const isActivelyScanning = processingQueue.length > 0 || currentlyProcessing

  return (
    <div className="h-full flex flex-col space-y-4 justify-center max-w-lg mx-auto px-4">
      {/* Scanner Status Card - Enlarged */}
      <Card>
        <CardContent className="p-6">
          {/* Status Indicator */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  "w-3 h-3 rounded-full",
                  isActivelyScanning
                    ? "bg-yellow-500 animate-pulse"
                    : "bg-green-500"
                )}
              />
              <span className="text-sm text-muted-foreground font-medium">
                {isActivelyScanning ? "Processing..." : "Ready"}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant="outline" className="text-sm py-1 px-2">
                {scanCount}
              </Badge>
              <Badge
                variant="secondary"
                className="flex items-center gap-2 text-sm py-1 px-2"
              >
                <ShoppingCart className="h-4 w-4" />
                {cart.items.length}
              </Badge>
            </div>
          </div>

          {/* Enlarged Scanner Visual */}
          <div className="relative h-40 bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-800 dark:to-gray-900 rounded-xl overflow-hidden mb-4 shadow-inner border-2 border-gray-200 dark:border-gray-700">
            {isActivelyScanning ? (
              <div className="w-full h-full flex items-center justify-center relative">
                {/* Enlarged scanning frame */}
                <div className="relative w-24 h-24">
                  {/* Corner indicators */}
                  <div className="absolute top-0 left-0 w-6 h-6">
                    <div className="absolute top-0 left-0 w-full h-1 bg-blue-500 rounded-full" />
                    <div className="absolute top-0 left-0 w-1 h-full bg-blue-500 rounded-full" />
                  </div>
                  <div className="absolute top-0 right-0 w-6 h-6">
                    <div className="absolute top-0 right-0 w-full h-1 bg-blue-500 rounded-full" />
                    <div className="absolute top-0 right-0 w-1 h-full bg-blue-500 rounded-full" />
                  </div>
                  <div className="absolute bottom-0 left-0 w-6 h-6">
                    <div className="absolute bottom-0 left-0 w-full h-1 bg-blue-500 rounded-full" />
                    <div className="absolute bottom-0 left-0 w-1 h-full bg-blue-500 rounded-full" />
                  </div>
                  <div className="absolute bottom-0 right-0 w-6 h-6">
                    <div className="absolute bottom-0 right-0 w-full h-1 bg-blue-500 rounded-full" />
                    <div className="absolute bottom-0 right-0 w-1 h-full bg-blue-500 rounded-full" />
                  </div>

                  {/* Scanning line */}
                  <div
                    className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-blue-400 to-transparent opacity-80"
                    style={{ animation: "scanLine 2s ease-in-out infinite" }}
                  />
                </div>
              </div>
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <div className="text-center">
                  <div className="w-16 h-16 mx-auto bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl shadow-lg flex items-center justify-center mb-3">
                    <QrCode className="h-8 w-8 text-white" />
                  </div>
                  <p className="text-sm text-gray-600 dark:text-gray-300 font-medium">
                    Ready
                  </p>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Queue Status - Only show if items in queue */}
      {processingQueue.length > 0 && (
        <Alert className="py-2">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="text-sm">
            {processingQueue.length} in queue
          </AlertDescription>
        </Alert>
      )}

      {/* Scanner Input - Most Important Part */}
      <Card>
        <CardContent className="p-6">
          <form onSubmit={handleManualSubmit} className="space-y-4">
            <div className="flex gap-3">
              <Input
                id="scanner-input"
                ref={inputRef}
                type="text"
                value={scannerInput}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                placeholder="Point scanner here..."
                className="font-mono text-lg h-12"
                disabled={currentlyProcessing}
                autoComplete="off"
                autoFocus
              />
              <Button
                type="submit"
                disabled={!scannerInput.trim() || currentlyProcessing}
                size="lg"
                className="h-12 px-4"
              >
                <QrCode className="h-5 w-5" />
              </Button>
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={handleClear}
              className="w-full h-10 text-sm"
              size="lg"
            >
              <RotateCcw className="h-4 w-4 mr-2" />
              Clear
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Last Scan Info - Enlarged, only if recent scan */}
      {lastScan && (
        <div className="p-4 bg-green-50 border border-green-200 rounded-lg text-center">
          <div className="flex items-center justify-center gap-2 text-sm">
            <CheckCircle className="h-4 w-4 text-green-600" />
            <span className="font-medium text-green-800">Scanned</span>
          </div>
        </div>
      )}
    </div>
  )
}
