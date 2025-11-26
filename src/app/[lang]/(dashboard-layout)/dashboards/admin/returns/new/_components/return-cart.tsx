"use client"

import * as React from "react"
import { Minus, Plus, ShoppingCart, Trash2 } from "lucide-react"

import type { ReturnItem } from "../types"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

interface ReturnCartProps {
  items: ReturnItem[]
  onUpdateQuantity: (
    productVariantAssignmentId: number,
    quantity: number
  ) => void
  onUpdateReason: (productVariantAssignmentId: number, reason: string) => void
  onRemoveItem: (productVariantAssignmentId: number) => void
  notes: string
  onNotesChange: (notes: string) => void
  onProcessReturn: () => void
  isProcessing?: boolean
}

export function ReturnCart({
  items,
  onUpdateQuantity,
  onUpdateReason,
  onRemoveItem,
  notes,
  onNotesChange,
  onProcessReturn,
  isProcessing = false,
}: ReturnCartProps) {
  const totalPrice = items.reduce((sum, item) => sum + item.totalPrice, 0)
  const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0)

  return (
    <Card className="h-fit">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShoppingCart className="h-5 w-5" />
          Return Cart
          <Badge variant="secondary" className="ml-auto">
            {items.length} {items.length === 1 ? "item" : "items"}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {items.length === 0 ? (
          <div className="text-center text-muted-foreground py-8">
            <ShoppingCart className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
            <p className="font-medium">No items to return</p>
            <p className="text-sm">
              Use QR scanner or manual selection to add items
            </p>
          </div>
        ) : (
          <>
            {/* Cart Items */}
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {items.map((item) => (
                <div
                  key={item.productVariantAssignmentId}
                  className="border rounded-lg p-4 space-y-3"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h4 className="font-medium text-sm leading-tight">
                        {item.productName}
                      </h4>
                      <p className="text-xs text-muted-foreground mb-2">
                        {item.variantName}
                      </p>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">
                          ${item.unitPrice.toFixed(2)} each
                        </span>
                        <Badge variant="outline" className="text-xs">
                          Available: {item.availableQuantity}
                        </Badge>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        onRemoveItem(item.productVariantAssignmentId)
                      }
                      className="text-destructive hover:text-destructive hover:bg-destructive/10 ml-2"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>

                  {/* Quantity Controls */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          onUpdateQuantity(
                            item.productVariantAssignmentId,
                            Math.max(1, item.quantity - 1)
                          )
                        }
                        disabled={item.quantity <= 1}
                      >
                        <Minus className="h-3 w-3" />
                      </Button>
                      <span className="w-8 text-center font-medium">
                        {item.quantity}
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          onUpdateQuantity(
                            item.productVariantAssignmentId,
                            Math.min(item.availableQuantity, item.quantity + 1)
                          )
                        }
                        disabled={item.quantity >= item.availableQuantity}
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold">
                        ${item.totalPrice.toFixed(2)}
                      </div>
                    </div>
                  </div>

                  {/* Return Reason */}
                  <div className="space-y-2">
                    <Label className="text-xs">Return Reason (Optional)</Label>
                    <Input
                      value={item.reason || ""}
                      onChange={(e) =>
                        onUpdateReason(
                          item.productVariantAssignmentId,
                          e.target.value
                        )
                      }
                      placeholder="e.g., damaged, defective, wrong item..."
                      className="h-8 text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Batch Notes */}
            <div className="space-y-2 pt-3 border-t">
              <Label htmlFor="notes" className="text-sm">
                Batch Notes (Optional)
              </Label>
              <Textarea
                id="notes"
                value={notes}
                onChange={(e) => onNotesChange(e.target.value)}
                placeholder="Add notes for this return batch..."
                rows={2}
                className="text-sm"
              />
            </div>

            {/* Total Summary */}
            <div className="space-y-3 pt-3 border-t">
              <div className="flex justify-between text-sm">
                <span>Total Items:</span>
                <span className="font-medium">{totalQuantity}</span>
              </div>
              <div className="flex justify-between text-lg font-semibold">
                <span>Total Return Amount:</span>
                <span>${totalPrice.toFixed(2)}</span>
              </div>
            </div>

            {/* Process Button */}
            <Button
              onClick={onProcessReturn}
              disabled={items.length === 0 || isProcessing}
              className="w-full"
              size="lg"
            >
              {isProcessing
                ? "Processing Return..."
                : `Process Return ($${totalPrice.toFixed(2)})`}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  )
}
