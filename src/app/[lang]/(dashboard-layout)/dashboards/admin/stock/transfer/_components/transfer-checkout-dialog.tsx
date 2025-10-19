"use client"

import * as React from "react"
import { useState } from "react"
import Image from "next/image"
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  MapPin,
  Package2,
  User,
} from "lucide-react"

import type { TransferCartItem } from "../types"

import { formatCurrency } from "@/lib/utils"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { executeTransfer } from "../_lib/actions"

interface Warehouse {
  id: number
  name: string
  address: string
  city: string
  managerName: string
  isActive: boolean
}

interface TransferCheckoutDialogProps {
  isOpen: boolean
  onClose: () => void
  cartItems: TransferCartItem[]
  warehouses: Warehouse[]
  onSuccess: () => void
}

export function TransferCheckoutDialog({
  isOpen,
  onClose,
  cartItems,
  warehouses,
  onSuccess,
}: TransferCheckoutDialogProps) {
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<number>()
  const [notes, setNotes] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [success, setSuccess] = useState<string>()

  React.useEffect(() => {
    if (isOpen) {
      setError(undefined)
      setSuccess(undefined)
      setIsLoading(false)
    }
  }, [isOpen])

  const formatPrice = (amount: number) =>
    formatCurrency(amount, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat("en-US").format(num)
  }

  const selectedWarehouse = warehouses.find((w) => w.id === selectedWarehouseId)
  const totalQuantity = cartItems.reduce((sum, item) => sum + item.quantity, 0)
  const totalValue = cartItems.reduce(
    (sum, item) => sum + item.buyPrice * item.quantity,
    0
  )

  const handleTransfer = async () => {
    if (!selectedWarehouseId) {
      setError("Please select a warehouse")
      return
    }

    setIsLoading(true)
    setError(undefined)

    try {
      const result = await executeTransfer({
        warehouseId: selectedWarehouseId,
        items: cartItems.map((item) => ({
          variantAssignmentId: item.variantAssignmentId,
          quantity: item.quantity,
        })),
        notes: notes || undefined,
      })

      if (result.success) {
        setSuccess(result.message || "Transfer completed successfully!")
        setTimeout(() => {
          onSuccess()
        }, 2000)
      } else {
        setError(result.error || "Transfer failed")
      }
    } catch (err) {
      console.error("Transfer error:", err)
      setError("An unexpected error occurred")
    } finally {
      setIsLoading(false)
    }
  }

  if (success) {
    return (
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-md">
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <CheckCircle2 className="h-16 w-16 text-green-500 mb-4" />
            <div className="text-lg font-semibold mb-2">
              Transfer Successful!
            </div>
            <div className="text-muted-foreground mb-4">{success}</div>
            <Button onClick={onSuccess}>Continue</Button>
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent
        className="flex w-full max-w-[95vw] flex-col overflow-hidden p-0 sm:max-w-4xl lg:max-w-5xl"
        style={{ maxHeight: "90vh" }}
      >
        <div className="flex flex-1 flex-col">
          <DialogHeader className="px-6 pt-6">
            <DialogTitle className="flex items-center gap-2 text-lg sm:text-xl">
              <ArrowRight className="h-5 w-5" />
              Complete Transfer
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              Review your transfer details and select a destination warehouse
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 min-h-0 overflow-y-auto px-6 pb-6">
            <div className="grid h-full gap-6 lg:grid-cols-[1.1fr_0.9fr]">
              {/* Transfer Summary */}
              <div className="flex flex-col gap-4">
                <div>
                  <h3 className="mb-3 text-base font-semibold">
                    Transfer Summary
                  </h3>

                  {/* Summary Stats */}
                  <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <Card>
                      <CardContent className="pt-4">
                        <div className="text-center">
                          <div className="text-xl font-bold">
                            {cartItems.length}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            Items
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardContent className="pt-4">
                        <div className="text-center">
                          <div className="text-xl font-bold">
                            {formatNumber(totalQuantity)}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            Quantity
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardContent className="pt-4">
                        <div className="text-center">
                          <div className="text-lg font-bold">
                            {formatPrice(totalValue)}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            Value
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </div>

                {/* Items List */}
                <div>
                  <h4 className="mb-2 text-sm font-medium">
                    Items to Transfer
                  </h4>
                  <ScrollArea className="h-60 max-h-[45vh] rounded-lg border p-3 sm:h-56">
                    <div className="space-y-3">
                      {cartItems.map((item) => (
                        <div
                          key={item.variantAssignmentId}
                          className="flex items-start gap-3"
                        >
                          <div className="relative h-10 w-10 flex-shrink-0 overflow-hidden rounded bg-gray-100">
                            {item.image ? (
                              <Image
                                src={item.image}
                                alt={item.productName}
                                fill
                                className="object-cover"
                                sizes="40px"
                              />
                            ) : (
                              <div className="flex h-full items-center justify-center">
                                <Package2 className="h-3 w-3 text-muted-foreground" />
                              </div>
                            )}
                          </div>

                          <div className="flex-1 space-y-1">
                            <div className="line-clamp-1 text-sm font-medium">
                              {item.productName}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {item.variantName}
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className="text-xs">
                                Qty: {formatNumber(item.quantity)}
                              </Badge>
                              <span className="text-xs text-muted-foreground">
                                {formatPrice(item.buyPrice * item.quantity)}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </div>
              </div>

              {/* Warehouse Selection */}
              <div className="flex flex-col gap-4">
                <div>
                  <h3 className="mb-3 text-base font-semibold">
                    Destination Warehouse
                  </h3>

                  {/* Warehouse Selector */}
                  <div className="space-y-2">
                    <Label>Select Warehouse *</Label>
                    <Select
                      value={selectedWarehouseId?.toString()}
                      onValueChange={(value) =>
                        setSelectedWarehouseId(parseInt(value))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Choose a warehouse" />
                      </SelectTrigger>
                      <SelectContent>
                        {warehouses.map((warehouse) => (
                          <SelectItem
                            key={warehouse.id}
                            value={warehouse.id.toString()}
                          >
                            <div className="flex items-center gap-2">
                              <MapPin className="h-4 w-4 text-muted-foreground" />
                              <div>
                                <div className="font-medium">
                                  {warehouse.name}
                                </div>
                                <div className="text-sm text-muted-foreground">
                                  {warehouse.city} • {warehouse.managerName}
                                </div>
                              </div>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Selected Warehouse Details */}
                  {selectedWarehouse && (
                    <Card className="mt-3">
                      <CardContent className="pt-4">
                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <MapPin className="h-4 w-4 text-muted-foreground" />
                            <span className="font-medium">
                              {selectedWarehouse.name}
                            </span>
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {selectedWarehouse.address}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {selectedWarehouse.city}
                          </div>
                          <div className="flex items-center gap-2 text-sm">
                            <User className="h-3 w-3" />
                            <span>
                              Manager: {selectedWarehouse.managerName}
                            </span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>

                {/* Transfer Notes */}
                <div className="space-y-2">
                  <Label>Transfer Notes (Optional)</Label>
                  <Textarea
                    placeholder="Add any notes about this transfer..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={3}
                  />
                </div>

                {/* Error Display */}
                {error && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 border-t bg-background px-6 py-4">
            <Button variant="outline" onClick={onClose} disabled={isLoading}>
              Cancel
            </Button>
            <Button
              onClick={handleTransfer}
              disabled={!selectedWarehouseId || isLoading}
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Processing Transfer...
                </>
              ) : (
                <>
                  <ArrowRight className="mr-2 h-4 w-4" />
                  Execute Transfer
                </>
              )}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}
