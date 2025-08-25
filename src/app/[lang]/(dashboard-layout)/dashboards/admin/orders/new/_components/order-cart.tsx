"use client"

import * as React from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { ShoppingCart, Minus, Plus, Trash2, Package } from "lucide-react"
import Image from "next/image"
import type { OrderCartItem } from "../types"

interface OrderCartProps {
  items: OrderCartItem[]
  totalItems: number
  totalValue: number
  warehouseName: string
  onRemoveItem: (variantAssignmentId: number) => void
  onUpdateQuantity: (variantAssignmentId: number, newQuantity: number) => void
}

export function OrderCart({
  items,
  totalItems,
  totalValue,
  warehouseName,
  onRemoveItem,
  onUpdateQuantity,
}: OrderCartProps) {
  return (
    <Card className="sticky top-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShoppingCart className="h-5 w-5" />
          Order Cart
          {totalItems > 0 && (
            <Badge variant="secondary" className="ml-auto">
              {totalItems} items
            </Badge>
          )}
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          From: <span className="font-medium">{warehouseName}</span>
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {items.length === 0 ? (
          <div className="text-center py-8">
            <Package className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-sm text-muted-foreground">
              No items in cart yet
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Scan QR codes or select products manually
            </p>
          </div>
        ) : (
          <>
            {/* Cart Items */}
            <ScrollArea className="h-96">
              <div className="space-y-3">
                {items.map((item) => (
                  <CartItem
                    key={item.id}
                    item={item}
                    onRemove={() => onRemoveItem(item.variantAssignmentId)}
                    onUpdateQuantity={(newQuantity) => 
                      onUpdateQuantity(item.variantAssignmentId, newQuantity)
                    }
                  />
                ))}
              </div>
            </ScrollArea>

            <Separator />

            {/* Cart Summary */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Total Items:</span>
                <span className="font-medium">{totalItems}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Subtotal:</span>
                <span className="font-medium">${totalValue.toFixed(2)}</span>
              </div>
              <div className="text-xs text-muted-foreground">
                * Delivery fee will be added in the next step
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}

interface CartItemProps {
  item: OrderCartItem
  onRemove: () => void
  onUpdateQuantity: (newQuantity: number) => void
}

function CartItem({ item, onRemove, onUpdateQuantity }: CartItemProps) {
  const handleQuantityChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newQuantity = parseInt(e.target.value) || 1
    if (newQuantity > 0 && newQuantity <= item.availableStock) {
      onUpdateQuantity(newQuantity)
    }
  }

  const incrementQuantity = () => {
    if (item.quantity < item.availableStock) {
      onUpdateQuantity(item.quantity + 1)
    }
  }

  const decrementQuantity = () => {
    if (item.quantity > 1) {
      onUpdateQuantity(item.quantity - 1)
    }
  }

  const itemTotal = item.sellingPrice * item.quantity

  return (
    <div className="flex gap-3 p-3 border rounded-lg">
      {/* Product Image */}
      <div className="flex-shrink-0">
        {item.imageUrl ? (
          <Image
            src={item.imageUrl}
            alt={item.productName}
            width={48}
            height={48}
            className="rounded-md object-cover"
          />
        ) : (
          <div className="w-12 h-12 bg-muted rounded-md flex items-center justify-center">
            <Package className="h-6 w-6 text-muted-foreground" />
          </div>
        )}
      </div>

      {/* Product Details */}
      <div className="flex-1 min-w-0">
        <div className="space-y-1">
          <h4 className="font-medium text-sm line-clamp-1">
            {item.productName}
          </h4>
          <p className="text-xs text-muted-foreground line-clamp-1">
            {item.variantDetails}
          </p>
          <p className="text-xs text-muted-foreground">
            Code: {item.productCode}
          </p>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">
              ${item.sellingPrice.toFixed(2)}
            </span>
            <Badge variant="outline" className="text-xs">
              {item.availableStock} in stock
            </Badge>
          </div>
        </div>

        {/* Quantity Controls */}
        <div className="flex items-center gap-2 mt-2">
          <Button
            size="sm"
            variant="outline"
            onClick={decrementQuantity}
            disabled={item.quantity <= 1}
            className="h-7 w-7 p-0"
          >
            <Minus className="h-3 w-3" />
          </Button>
          
          <Input
            type="number"
            value={item.quantity}
            onChange={handleQuantityChange}
            min={1}
            max={item.availableStock}
            className="h-7 w-16 text-center text-sm"
          />
          
          <Button
            size="sm"
            variant="outline"
            onClick={incrementQuantity}
            disabled={item.quantity >= item.availableStock}
            className="h-7 w-7 p-0"
          >
            <Plus className="h-3 w-3" />
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={onRemove}
            className="h-7 w-7 p-0 ml-auto text-destructive hover:text-destructive"
          >
            <Trash2 className="h-3 w-3" />
          </Button>
        </div>

        {/* Item Total */}
        <div className="flex items-center justify-between mt-2 pt-2 border-t">
          <span className="text-xs text-muted-foreground">
            {item.quantity} × ${item.sellingPrice.toFixed(2)}
          </span>
          <span className="text-sm font-medium">
            ${itemTotal.toFixed(2)}
          </span>
        </div>
      </div>
    </div>
  )
}
