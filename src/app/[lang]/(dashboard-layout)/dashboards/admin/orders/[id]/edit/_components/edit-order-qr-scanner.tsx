"use client"

import * as React from "react"
import Image from "next/image"
import { toast } from "sonner"
import { QrCode, Scan } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { scanQRCodeForOrderEdit } from "../_lib/actions"

interface EditOrderQRScannerProps {
  orderId: number
  warehouseId: number
  onAddToCart: (item: any) => void
}

export function EditOrderQRScanner({
  orderId,
  warehouseId,
  onAddToCart,
}: EditOrderQRScannerProps) {
  const [qrCode, setQrCode] = React.useState("")
  const [isScanning, setIsScanning] = React.useState(false)
  const [lastScannedItems, setLastScannedItems] = React.useState<any[]>([])

  const handleQRScan = async () => {
    if (!qrCode.trim()) {
      toast.error("Please enter a QR code")
      return
    }

    setIsScanning(true)
    try {
      const result = await scanQRCodeForOrderEdit({
        code: qrCode.trim(),
        orderId,
      })

      if (result.success && result.data) {
        const scannedItem = {
          ...result.data,
          quantity: 1,
          addMethod: "SCANNER",
        }

        onAddToCart(scannedItem)
        setLastScannedItems((prev) => [scannedItem, ...prev.slice(0, 4)])
        setQrCode("")
        toast.success(`Added ${result.data.productName}`)
      } else {
        toast.error(result.error || "Failed to scan QR code")
      }
    } catch (error) {
      console.error("QR scan error:", error)
      toast.error("An error occurred while scanning")
    } finally {
      setIsScanning(false)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleQRScan()
    }
  }

  return (
    <div className="space-y-6">
      {/* QR Scanner Interface */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <QrCode className="h-5 w-5" />
            QR Code Scanner
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert>
            <Scan className="h-4 w-4" />
            <AlertDescription>
              Scan or manually enter product QR codes to add items to the order.
              Only products from {`warehouse ${warehouseId}`} will be accepted.
            </AlertDescription>
          </Alert>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="qr-input">QR Code</Label>
              <div className="flex gap-2">
                <Input
                  id="qr-input"
                  placeholder="Scan or enter QR code..."
                  value={qrCode}
                  onChange={(e) => setQrCode(e.target.value)}
                  onKeyPress={handleKeyPress}
                  className="flex-1"
                  autoFocus
                />
                <Button
                  onClick={handleQRScan}
                  disabled={isScanning || !qrCode.trim()}
                >
                  {isScanning ? "Scanning..." : "Add"}
                </Button>
              </div>
            </div>

            <div className="text-sm text-muted-foreground">
              Expected format: PRODUCTCODE-VARIANTID-ASSIGNMENTID
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Recently Scanned Items */}
      {lastScannedItems.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Recently Scanned</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {lastScannedItems.map((item, index) => (
                <div
                  key={index}
                  className="flex items-center gap-3 p-3 bg-muted rounded-lg"
                >
                  {item.imageUrl && (
                    <Image
                      src={item.imageUrl}
                      alt={item.productName}
                      className="h-10 w-10 rounded object-cover"
                    />
                  )}
                  <div className="flex-1">
                    <p className="font-medium text-sm">{item.productName}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.productCode} • {item.variantDetails}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onAddToCart({ ...item, quantity: 1 })}
                  >
                    Add Again
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Instructions */}
      <Card>
        <CardHeader>
          <CardTitle>Scanner Instructions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>• Use a handheld QR scanner or manually type the QR code</p>
          <p>• Press Enter or click Add to process each code</p>
          <p>• Duplicate items will increment the quantity automatically</p>
          <p>• Only products from the order`&apos;`s warehouse can be added</p>
          <p>• The scanner will validate stock availability in real-time</p>
        </CardContent>
      </Card>
    </div>
  )
}
