"use client"

import * as React from "react"
import Image from "next/image"
import { Minus, Package, Plus, Trash2 } from "lucide-react"

import type { StockRequestCartItem } from "../types"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

interface StockRequestCartProps {
  items: StockRequestCartItem[]
  onRemoveItem: (variantAssignmentId: number) => void
  onUpdateItem: (
    variantAssignmentId: number,
    updates: Partial<StockRequestCartItem>
  ) => void
}

export function StockRequestCart({
  items,
  onRemoveItem,
  onUpdateItem,
}: StockRequestCartProps) {
  const handleQuantityChange = (
    variantAssignmentId: number,
    newQuantity: number
  ) => {
    if (newQuantity <= 0) {
      onRemoveItem(variantAssignmentId)
      return
    }

    const item = items.find(
      (item) => item.variantAssignmentId === variantAssignmentId
    )
    if (!item) return

    // Don't allow requesting more than available
    const maxQuantity = item.availableQuantity
    const clampedQuantity = Math.min(newQuantity, maxQuantity)

    onUpdateItem(variantAssignmentId, {
      requestedQuantity: clampedQuantity,
    })
  }

  const handleIncrement = (variantAssignmentId: number) => {
    const item = items.find(
      (item) => item.variantAssignmentId === variantAssignmentId
    )
    if (!item) return

    const newQuantity = item.requestedQuantity + 1
    handleQuantityChange(variantAssignmentId, newQuantity)
  }

  const handleDecrement = (variantAssignmentId: number) => {
    const item = items.find(
      (item) => item.variantAssignmentId === variantAssignmentId
    )
    if (!item) return

    const newQuantity = item.requestedQuantity - 1
    handleQuantityChange(variantAssignmentId, newQuantity)
  }

  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center py-8 text-muted-foreground">
            <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No items in request yet</p>
            <p className="text-sm">Add products to get started</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {items.map((item) => (
        <Card key={item.variantAssignmentId} className="overflow-hidden">
          <CardContent className="p-4">
            <div className="flex items-start gap-4">
              {/* Product Image */}
              <div className="relative w-16 h-16 rounded-lg overflow-hidden bg-muted flex-shrink-0">
                {item.imageUrl ? (
                  <Image
                    src={item.imageUrl}
                    alt={item.productName}
                    fill
                    className="object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Package className="h-6 w-6 text-muted-foreground" />
                  </div>
                )}
              </div>

              {/* Product Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="font-medium text-sm truncate">
                      {item.productName}
                    </h4>
                    <p className="text-sm text-muted-foreground truncate">
                      {item.variantDetails}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Code: {item.productCode}
                    </p>

                    {/* Stock availability */}
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="outline" className="text-xs">
                        Available: {item.availableQuantity}
                      </Badge>
                      <Badge
                        variant={
                          item.addMethod === "SCANNER" ? "default" : "secondary"
                        }
                        className="text-xs"
                      >
                        {item.addMethod === "SCANNER" ? "Scanned" : "Manual"}
                      </Badge>
                    </div>
                  </div>

                  {/* Remove button */}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onRemoveItem(item.variantAssignmentId)}
                    className="text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>

                {/* Quantity controls */}
                <div className="flex items-center gap-2 mt-3">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDecrement(item.variantAssignmentId)}
                    disabled={item.requestedQuantity <= 1}
                  >
                    <Minus className="h-3 w-3" />
                  </Button>

                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min="1"
                      max={item.availableQuantity}
                      value={item.requestedQuantity}
                      onChange={(e) => {
                        const value = parseInt(e.target.value) || 1
                        handleQuantityChange(item.variantAssignmentId, value)
                      }}
                      className="w-20 text-center"
                    />
                    <span className="text-sm text-muted-foreground">
                      / {item.availableQuantity}
                    </span>
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleIncrement(item.variantAssignmentId)}
                    disabled={item.requestedQuantity >= item.availableQuantity}
                  >
                    <Plus className="h-3 w-3" />
                  </Button>
                </div>

                {/* Warning if requesting at max */}
                {item.requestedQuantity >= item.availableQuantity && (
                  <p className="text-xs text-amber-600 mt-1">
                    Requesting maximum available quantity
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      ))}

      {/* Summary */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <p className="font-medium">Request Summary</p>
              <p className="text-sm text-muted-foreground">
                {items.length} products •{" "}
                {items.reduce((sum, item) => sum + item.requestedQuantity, 0)}{" "}
                total items
              </p>
            </div>
            <Badge variant="secondary" className="ml-auto">
              {items.reduce((sum, item) => sum + item.requestedQuantity, 0)}{" "}
              items
            </Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
