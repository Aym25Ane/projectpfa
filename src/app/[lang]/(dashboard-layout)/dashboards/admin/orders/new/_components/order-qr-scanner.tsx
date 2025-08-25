"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Scan, RotateCcw, Zap, CheckCircle, AlertCircle, ShoppingCart } from "lucide-react"
import { toast } from "sonner"
import { scanQRCodeForOrder } from "../_lib/actions"
import type { OrderCartItem } from "../types"

interface OrderQRScannerProps {
  warehouseId: number
  onItemScanned: (item: OrderCartItem, isDuplicate: boolean) => void
  cartItems: OrderCartItem[]
  isProcessing: boolean
}

export function OrderQRScanner({
  warehouseId,
  onItemScanned,
  cartItems,
  isProcessing,
}: OrderQRScannerProps) {
  const [scannerInput, setScannerInput] = React.useState("")
  const [lastScan, setLastScan] = React.useState<string>("")
  const [processingQueue, setProcessingQueue] = React.useState<string[]>([])
  const [currentlyProcessing, setCurrentlyProcessing] = React.useState(false)
  const [scanCount, setScanCount] = React.useState(0)
  
  const inputRef = React.useRef<HTMLInputElement>(null)
  const timeoutRef = React.useRef<NodeJS.Timeout | null>(null)
  const queueRef = React.useRef<string[]>([])
  const processedCodesRef = React.useRef<Map<string, number>>(new Map())

  // Auto-focus the input when component mounts
  React.useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus()
    }
  }, [])

  // Handle scanner input processing
  const handleScannerInput = React.useCallback(async (value: string) => {
    if (!value.trim()) {
      return
    }

    // Prevent duplicate processing - allow re-scanning after 2 seconds
    const now = Date.now()
    const lastProcessed = processedCodesRef.current.get(value)
    if (lastProcessed && (now - lastProcessed) < 2000) {
      return
    }

    processedCodesRef.current.set(value, now)
    
    // Clean up old processed codes
    for (const [code, timestamp] of processedCodesRef.current.entries()) {
      if (now - timestamp > 30000) {
        processedCodesRef.current.delete(code)
      }
    }

    try {
      const result = await scanQRCodeForOrder(value, warehouseId)
      
      if (result.success && result.item) {
        // Check if this item is already in the cart
        const existingItem = cartItems.find(item => 
          item.variantAssignmentId === result.item!.variantAssignmentId
        )

        const isDuplicate = !!existingItem
        onItemScanned(result.item, isDuplicate)
        setLastScan(value)
        setScanCount(prev => prev + 1)
        
        if (isDuplicate) {
          toast.success(`Updated quantity for ${result.item.productName}`)
        } else {
          toast.success(`Added ${result.item.productName} to cart`)
        }
      } else {
        const errorMessage = result.error || "Invalid QR code or product not available"
        toast.error(errorMessage)
      }
    } catch (_error) {
      const errorMessage = "Scanning failed"
      toast.error(errorMessage)
    }
  }, [warehouseId, cartItems, onItemScanned])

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

  // Add to queue
  const addToQueue = React.useCallback((qrCode: string) => {
    if (!qrCode.trim() || qrCode === lastScan) {
      return
    }

    if (!queueRef.current.includes(qrCode)) {
      queueRef.current.push(qrCode)
      setProcessingQueue([...queueRef.current])
      
      if (!currentlyProcessing) {
        processQueue()
      }
    }
  }, [lastScan, currentlyProcessing, processQueue])

  // Handle input change with queue
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setScannerInput(value)

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
    }

    // Auto-submit when input matches QR code pattern
    const qrCodePattern = /^.+-\d+-\d+$/
    if (qrCodePattern.test(value)) {
      timeoutRef.current = setTimeout(() => {
        addToQueue(value)
        setScannerInput("")
        
        if (inputRef.current) {
          inputRef.current.focus()
        }
      }, 150)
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
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Scan className="h-5 w-5" />
          QR Code Scanner
          {isActivelyScanning && (
            <Badge variant="secondary" className="ml-auto animate-pulse">
              <Zap className="h-3 w-3 mr-1" />
              Processing
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Scanner Status */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${isActivelyScanning ? 'bg-yellow-500 animate-pulse' : 'bg-green-500'}`} />
            <span className="text-sm text-muted-foreground">
              {isActivelyScanning ? 'Processing scans...' : 'Ready to scan'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline">
              {scanCount} scanned
            </Badge>
            <Badge variant="secondary" className="flex items-center gap-1">
              <ShoppingCart className="h-3 w-3" />
              {cartItems.length} in cart
            </Badge>
          </div>
        </div>

        {/* Queue Status */}
        {processingQueue.length > 0 && (
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              {processingQueue.length} items in queue
            </AlertDescription>
          </Alert>
        )}

        {/* Scanner Input */}
        <form onSubmit={handleManualSubmit} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="scanner-input" className="text-sm font-medium">
              Scan or enter QR code
            </label>
            <div className="flex gap-2">
              <Input
                id="scanner-input"
                ref={inputRef}
                type="text"
                value={scannerInput}
                onChange={handleInputChange}
                placeholder="Point scanner here or type QR code..."
                className="font-mono"
                disabled={isProcessing}
                autoComplete="off"
                autoFocus
              />
              <Button 
                type="submit" 
                disabled={!scannerInput.trim() || isProcessing}
                size="sm"
              >
                <Scan className="h-4 w-4" />
              </Button>
              <Button 
                type="button" 
                variant="outline" 
                onClick={handleClear}
                size="sm"
              >
                <RotateCcw className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </form>

        {/* Last Scan Info */}
        {lastScan && (
          <div className="p-3 bg-muted rounded-lg">
            <div className="flex items-center gap-2 text-sm">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <span className="font-medium">Last scan:</span>
              <code className="text-xs bg-background px-2 py-1 rounded">
                {lastScan}
              </code>
            </div>
          </div>
        )}

        {/* Instructions */}
        <div className="text-xs text-muted-foreground space-y-1">
          <p>• Point your handheld scanner at a QR code</p>
          <p>• Only products from this warehouse will be added</p>
          <p>• Duplicate scans will increase quantity</p>
          <p>• Stock availability is checked in real-time</p>
        </div>
      </CardContent>
    </Card>
  )
}
