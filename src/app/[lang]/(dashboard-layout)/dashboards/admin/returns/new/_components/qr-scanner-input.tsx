"use client"

import * as React from "react"
import { toast } from "sonner"
import { AlertCircle, CheckCircle, RotateCcw, Scan, Zap } from "lucide-react"

import type { ReturnItem } from "../types"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { scanQRCodeForReturn } from "../_lib/actions"

interface QRScannerInputProps {
  onItemScanned: (item: ReturnItem) => void
  cart: ReturnItem[]
}

export function QRScannerInput({ onItemScanned, cart }: QRScannerInputProps) {
  const [scannerInput, setScannerInput] = React.useState("")
  const [lastScan, setLastScan] = React.useState<string>("")
  const [processingQueue, setProcessingQueue] = React.useState<string[]>([])
  const [currentlyProcessing, setCurrentlyProcessing] = React.useState(false)
  const [scanHistory, setScanHistory] = React.useState<
    Array<{
      code: string
      timestamp: number
      success: boolean
      message: string
    }>
  >([])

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
  const handleScannerInput = React.useCallback(
    async (value: string) => {
      if (!value.trim()) {
        return
      }

      // Prevent duplicate processing - allow re-scanning after 2 seconds
      const now = Date.now()
      const lastProcessed = processedCodesRef.current.get(value)
      if (lastProcessed && now - lastProcessed < 2000) {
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
        const result = await scanQRCodeForReturn(value)

        setScanHistory((prev) => [
          {
            code: value,
            timestamp: Date.now(),
            success: result.success,
            message: result.message,
          },
          ...prev.slice(0, 9), // Keep last 10 scans
        ])

        if (result.success && result.returnItem) {
          const existingItem = cart.find(
            (item) =>
              item.productVariantAssignmentId ===
              result.returnItem!.productVariantAssignmentId
          )

          onItemScanned(result.returnItem)
          setLastScan(value)

          if (existingItem) {
            toast.info(
              `Quantity increased for: ${result.returnItem.productName}`
            )
          } else {
            toast.success(`Added: ${result.returnItem.productName}`)
          }
        } else {
          const errorMessage = result.message || "Invalid QR code"
          toast.error(errorMessage)
        }

        // Always refocus input after processing
        setTimeout(() => {
          if (inputRef.current) {
            inputRef.current.focus()
          }
        }, 100)
      } catch (_error) {
        setScanHistory((prev) => [
          {
            code: value,
            timestamp: Date.now(),
            success: false,
            message: "Error processing scan",
          },
          ...prev.slice(0, 9),
        ])
        const errorMessage = "Scanning failed"
        toast.error(errorMessage)
      }
    },
    [cart, onItemScanned]
  )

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
  const addToQueue = React.useCallback(
    (qrCode: string) => {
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
    },
    [lastScan, currentlyProcessing, processQueue]
  )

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
  const handleManualSubmit = (e?: React.FormEvent) => {
    e?.preventDefault()
    if (scannerInput.trim()) {
      addToQueue(scannerInput.trim())
      setScannerInput("")

      if (inputRef.current) {
        inputRef.current.focus()
      }
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault()
      handleManualSubmit()
    }
  }

  const clearHistory = () => {
    setScanHistory([])
    processedCodesRef.current.clear()
    toast.info("Scan history cleared")
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Scan className="h-5 w-5" />
            QR Scanner - Returns
          </div>
          <div className="flex items-center gap-2">
            {processingQueue.length > 0 && (
              <Badge variant="secondary" className="flex items-center gap-1">
                <Zap className="h-3 w-3" />
                Processing {processingQueue.length}
              </Badge>
            )}
            {currentlyProcessing && (
              <Badge variant="default" className="flex items-center gap-1">
                <div className="animate-spin h-3 w-3 border border-white border-t-transparent rounded-full" />
                Scanning
              </Badge>
            )}
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <div className="flex gap-2">
            <Input
              ref={inputRef}
              value={scannerInput}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              placeholder="Scan QR code or type manually..."
              className="flex-1 font-mono"
              disabled={currentlyProcessing}
              autoComplete="off"
              autoFocus
            />
            <Button
              onClick={() => handleManualSubmit()}
              disabled={!scannerInput.trim() || currentlyProcessing}
              variant="outline"
            >
              <Scan className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {processingQueue.length > 0 && (
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Processing {processingQueue.length} QR code(s)...
            </AlertDescription>
          </Alert>
        )}

        {scanHistory.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Recent Scans</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={clearHistory}
                className="h-6 px-2"
              >
                <RotateCcw className="h-3 w-3 mr-1" />
                Clear
              </Button>
            </div>
            <div className="space-y-1 max-h-48 overflow-y-auto">
              {scanHistory.map((scan, index) => (
                <div
                  key={index}
                  className={`flex items-center justify-between text-xs p-2 rounded transition-colors ${
                    scan.success
                      ? "bg-green-50 dark:bg-green-950"
                      : "bg-red-50 dark:bg-red-950"
                  }`}
                >
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    {scan.success ? (
                      <CheckCircle className="h-3 w-3 text-green-600 dark:text-green-400 flex-shrink-0" />
                    ) : (
                      <AlertCircle className="h-3 w-3 text-red-600 dark:text-red-400 flex-shrink-0" />
                    )}
                    <span className="font-mono text-xs truncate">
                      {scan.code}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="text-xs text-muted-foreground">
                      {new Date(scan.timestamp).toLocaleTimeString()}
                    </span>
                    <Badge
                      variant={scan.success ? "default" : "destructive"}
                      className="text-xs"
                    >
                      {scan.success ? "Success" : "Failed"}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="text-xs text-muted-foreground space-y-1">
          <p>• Scan QR codes of items you want to return</p>
          <p>• Only items from confirmed purchases can be returned</p>
          <p>• Scanning the same item will increase quantity if available</p>
          <p>• Last scan: {lastScan || "None"}</p>
        </div>
      </CardContent>
    </Card>
  )
}
