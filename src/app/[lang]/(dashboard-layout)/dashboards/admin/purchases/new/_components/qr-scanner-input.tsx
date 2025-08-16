"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Scan, RotateCcw, Zap, CheckCircle, AlertCircle } from "lucide-react"
import { toast } from "sonner"
import { scanQRCode } from "../_lib/actions"
import type { ScannedItem } from "../types"

interface QRScannerInputProps {
  onItemScanned: (item: ScannedItem, isDuplicate: boolean) => void
  onError: (error: string) => void
  scanCount: number
  isProcessing: boolean
  cartItems: ScannedItem[] // Add cart items to detect duplicates
}

export function QRScannerInput({
  onItemScanned,
  onError,
  scanCount,
  isProcessing,
  cartItems,
}: QRScannerInputProps) {
  const [scannerInput, setScannerInput] = React.useState("")
  const [lastScan, setLastScan] = React.useState<string>("")
  const [processingQueue, setProcessingQueue] = React.useState<string[]>([])
  const [currentlyProcessing, setCurrentlyProcessing] = React.useState(false)
  
  const inputRef = React.useRef<HTMLInputElement>(null)
  const timeoutRef = React.useRef<NodeJS.Timeout | null>(null)
  const queueRef = React.useRef<string[]>([])
  const processedCodesRef = React.useRef<Map<string, number>>(new Map()) // Track processed codes with timestamps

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
      return // Processed too recently
    }

    // Mark as processed with timestamp
    processedCodesRef.current.set(value, now)
    
    // Clean up old processed codes (older than 30 seconds)
    for (const [code, timestamp] of processedCodesRef.current.entries()) {
      if (now - timestamp > 30000) {
        processedCodesRef.current.delete(code)
      }
    }

    try {
      const result = await scanQRCode(value)
      
      if (result.success && result.item) {
        // Check if this item is already in the cart (duplicate detection)
        // Use variantAssignmentId for precise matching
        const existingItem = cartItems.find(item => 
          item.variantAssignmentId === result.item!.variantAssignmentId
        )

        const isDuplicate = !!existingItem
        onItemScanned(result.item, isDuplicate)
        setLastScan(value)
        
        if (isDuplicate) {
          toast.success(`Updated quantity for ${result.item.productName}`)
        } else {
          toast.success(`Added ${result.item.productName} to cart`)
        }
      } else {
        const errorMessage = result.error || "Invalid QR code"
        onError(errorMessage)
        toast.error(errorMessage)
      }
    } catch (_error) {
      const errorMessage = "Scanning failed"
      onError(errorMessage)
      toast.error(errorMessage)
    }
  }, [cartItems, onItemScanned, onError])

  // Process queue continuously
  const processQueue = React.useCallback(async () => {
    if (currentlyProcessing || queueRef.current.length === 0) {
      return
    }

    setCurrentlyProcessing(true)
    const nextCode = queueRef.current.shift()
    
    if (nextCode) {
      setProcessingQueue([...queueRef.current]) // Update UI
      await handleScannerInput(nextCode)
    }
    
    setCurrentlyProcessing(false)
    
    // Process next item if queue has more
    if (queueRef.current.length > 0) {
      setTimeout(processQueue, 100) // Small delay between processing
    }
  }, [currentlyProcessing, handleScannerInput])

  // Add to queue
  const addToQueue = React.useCallback((qrCode: string) => {
    if (!qrCode.trim() || qrCode === lastScan) {
      return
    }

    // Check if already in queue
    if (!queueRef.current.includes(qrCode)) {
      queueRef.current.push(qrCode)
      setProcessingQueue([...queueRef.current])
      
      // Start processing if not already processing
      if (!currentlyProcessing) {
        processQueue()
      }
    }
  }, [lastScan, currentlyProcessing, processQueue])

  // Handle input change with queue
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setScannerInput(value)

    // Clear existing timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
    }

    // Auto-submit when input matches complete QR code pattern (with small delay)
    const qrCodePattern = /^.+-\d+-\d+$/
    if (qrCodePattern.test(value)) {
      timeoutRef.current = setTimeout(() => {
        addToQueue(value)
        setScannerInput("") // Clear input for next scan
        
        // Keep focus on input for continuous scanning
        if (inputRef.current) {
          inputRef.current.focus()
        }
      }, 150) // 150ms delay to ensure complete input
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
    processedCodesRef.current.clear() // Clear processed codes
    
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
          <Badge variant="outline">
            {scanCount} scanned
          </Badge>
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
          <p>• Scans are processed automatically</p>
          <p>• You can scan multiple items rapidly</p>
          <p>• Duplicate items will increment quantity</p>
        </div>
      </CardContent>
    </Card>
  )
}
