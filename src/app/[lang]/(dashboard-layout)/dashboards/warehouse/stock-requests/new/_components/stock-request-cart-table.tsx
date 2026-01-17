"use client"

import * as React from "react"
import Image from "next/image"
import { Minus, Package, Plus, Trash2 } from "lucide-react"

import type { StockRequestCartItem } from "../types"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

interface StockRequestCartTableProps {
  items: StockRequestCartItem[]
  onRemoveItem: (variantAssignmentId: number) => void
  onUpdateItem: (
    variantAssignmentId: number,
    updates: Partial<StockRequestCartItem>
  ) => void
}

export function StockRequestCartTable({
  items,
  onRemoveItem,
  onUpdateItem,
}: StockRequestCartTableProps) {
  const totalItems = items.reduce(
    (sum, item) => sum + item.requestedQuantity,
    0
  )

  if (items.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            Request Cart
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No items in cart</p>
            <p className="text-sm">Add products to create your stock request</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Package className="h-5 w-5" />
          Request Cart
          <Badge variant="secondary" className="ml-auto">
            {totalItems} items
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {items.map((item) => (
            <div
              key={item.variantAssignmentId}
              className="flex items-center gap-3 p-3 border rounded-lg"
            >
              {/* Product Image */}
              <div className="flex-shrink-0 relative w-12 h-12">
                {item.imageUrl ? (
                  <Image
                    src={item.imageUrl}
                    alt={item.productName}
                    fill
                    className="object-cover rounded"
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <div className="w-12 h-12 bg-muted rounded flex items-center justify-center">
                    <Package className="h-5 w-5 text-muted-foreground" />
                  </div>
                )}
              </div>

              {/* Product Info */}
              <div className="flex-1 min-w-0">
                <h4 className="font-medium text-sm truncate">
                  {item.productName}
                </h4>
                <p className="text-xs text-muted-foreground truncate">
                  {item.variantDetails}
                </p>
                <p className="text-xs text-muted-foreground">
                  Available: {item.availableQuantity}
                </p>
              </div>

              {/* Quantity Controls */}
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const newQuantity = Math.max(1, item.requestedQuantity - 1)
                    onUpdateItem(item.variantAssignmentId, {
                      requestedQuantity: newQuantity,
                    })
                  }}
                  disabled={item.requestedQuantity <= 1}
                >
                  <Minus className="h-3 w-3" />
                </Button>

                <div className="w-16">
                  <Input
                    type="number"
                    value={item.requestedQuantity}
                    onChange={(e) => {
                      const value = parseInt(e.target.value) || 1
                      const newQuantity = Math.max(
                        1,
                        Math.min(value, item.availableQuantity)
                      )
                      onUpdateItem(item.variantAssignmentId, {
                        requestedQuantity: newQuantity,
                      })
                    }}
                    min={1}
                    max={item.availableQuantity}
                    className="text-center text-sm h-8"
                  />
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const newQuantity = Math.min(
                      item.availableQuantity,
                      item.requestedQuantity + 1
                    )
                    onUpdateItem(item.variantAssignmentId, {
                      requestedQuantity: newQuantity,
                    })
                  }}
                  disabled={item.requestedQuantity >= item.availableQuantity}
                >
                  <Plus className="h-3 w-3" />
                </Button>
              </div>

              {/* Remove Button */}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onRemoveItem(item.variantAssignmentId)}
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}

          {/* Cart Summary */}
          <div className="border-t pt-4">
            <div className="flex justify-between items-center">
              <span className="font-medium">Total Items:</span>
              <span className="font-bold">{totalItems}</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
