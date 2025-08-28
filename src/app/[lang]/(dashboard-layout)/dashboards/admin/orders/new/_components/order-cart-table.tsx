"use client"

import * as React from "react"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Minus, Plus, Trash2, Package } from "lucide-react"
import { formatPrice } from "@/lib/format"

import type { OrderCartItem } from "../types"

interface OrderCartTableProps {
  items: OrderCartItem[]
  deliveryFee?: number
  onRemoveItem: (variantAssignmentId: number) => void
  onUpdateItem: (variantAssignmentId: number, updates: Partial<OrderCartItem>) => void
}

export function OrderCartTable({
  items,
  deliveryFee = 0,
  onRemoveItem,
  onUpdateItem,
}: OrderCartTableProps) {
  // Calculate totals
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0)
  const subtotal = items.reduce((sum, item) => sum + (item.customPrice * item.quantity), 0)
  const finalTotal = subtotal + deliveryFee

  const handleQuantityChange = (variantAssignmentId: number, newQuantity: number) => {
    if (newQuantity < 1) return
    
    const item = items.find(i => i.variantAssignmentId === variantAssignmentId)
    if (!item) return
    
    if (newQuantity > item.availableStock) {
      newQuantity = item.availableStock
    }
    
    onUpdateItem(variantAssignmentId, { quantity: newQuantity })
  }

  const handlePriceChange = (variantAssignmentId: number, newPrice: number) => {
    if (newPrice >= 0) {
      onUpdateItem(variantAssignmentId, { customPrice: newPrice })
    }
  }

  const incrementQuantity = (variantAssignmentId: number) => {
    const item = items.find(i => i.variantAssignmentId === variantAssignmentId)
    if (item && item.quantity < item.availableStock) {
      handleQuantityChange(variantAssignmentId, item.quantity + 1)
    }
  }

  const decrementQuantity = (variantAssignmentId: number) => {
    const item = items.find(i => i.variantAssignmentId === variantAssignmentId)
    if (item && item.quantity > 1) {
      handleQuantityChange(variantAssignmentId, item.quantity - 1)
    }
  }

  if (items.length === 0) {
    return (
      <div className="text-center py-8">
        <Package className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
        <h3 className="text-lg font-medium mb-2">No Items in Cart</h3>
        <p className="text-muted-foreground">
          Add some products to the cart to see them here
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Table - Mobile Responsive with Horizontal Scroll */}
      <div className="border rounded-lg overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="min-w-[80px]">Image</TableHead>
              <TableHead className="min-w-[200px]">Product</TableHead>
              <TableHead className="min-w-[120px]">Admin Price</TableHead>
              <TableHead className="min-w-[140px]">Customer Price</TableHead>
              <TableHead className="min-w-[140px]">Quantity</TableHead>
              <TableHead className="min-w-[120px]">Total</TableHead>
              <TableHead className="min-w-[80px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => {
              const itemTotal = item.customPrice * item.quantity
              const isLowStock = item.availableStock < 10

              return (
                <TableRow key={item.variantAssignmentId}>
                  {/* Product Image */}
                  <TableCell>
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
                  </TableCell>

                  {/* Product Details */}
                  <TableCell>
                    <div className="space-y-1">
                      <h4 className="font-medium text-sm">{item.productName}</h4>
                      <p className="text-xs text-muted-foreground">{item.variantDetails}</p>
                      <p className="text-xs text-muted-foreground">Code: {item.productCode}</p>
                      <div className="flex items-center gap-2">
                        <Badge 
                          variant={isLowStock ? "secondary" : "outline"} 
                          className="text-xs"
                        >
                          {item.availableStock} available
                        </Badge>
                        {isLowStock && (
                          <Badge variant="secondary" className="text-xs text-amber-600">
                            Low Stock
                          </Badge>
                        )}
                      </div>
                    </div>
                  </TableCell>

                  {/* Admin Price */}
                  <TableCell>
                    <span className="text-sm font-medium">
                      {formatPrice(item.sellingPrice)}
                    </span>
                  </TableCell>

                  {/* Customer Price - Direct Edit Input */}
                  <TableCell>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={item.customPrice}
                      onChange={(e) => {
                        const newPrice = parseFloat(e.target.value) || 0
                        handlePriceChange(item.variantAssignmentId, newPrice)
                      }}
                      className="w-24 h-8 text-sm"
                    />
                  </TableCell>

                  {/* Quantity Controls */}
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => decrementQuantity(item.variantAssignmentId)}
                        disabled={item.quantity <= 1}
                        className="h-8 w-8 p-0"
                      >
                        <Minus className="h-3 w-3" />
                      </Button>
                      
                      <Input
                        type="number"
                        min={1}
                        max={item.availableStock}
                        value={item.quantity}
                        onChange={(e) => {
                          const value = parseInt(e.target.value) || 1
                          handleQuantityChange(item.variantAssignmentId, value)
                        }}
                        className="w-16 h-8 text-center text-sm"
                      />
                      
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => incrementQuantity(item.variantAssignmentId)}
                        disabled={item.quantity >= item.availableStock}
                        className="h-8 w-8 p-0"
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>
                  </TableCell>

                  {/* Item Total */}
                  <TableCell>
                    <span className="font-medium">
                      {formatPrice(itemTotal)}
                    </span>
                  </TableCell>

                  {/* Remove Button */}
                  <TableCell>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onRemoveItem(item.variantAssignmentId)}
                      className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>

      {/* Summary with Delivery Fee */}
      <div className="space-y-3">
        <div className="flex justify-between items-center p-4 bg-muted/50 rounded-lg">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">
              Total Items: <span className="font-medium">{totalItems}</span>
            </p>
            <p className="text-sm text-muted-foreground">
              Subtotal: <span className="font-medium">{formatPrice(subtotal)}</span>
            </p>
            {deliveryFee > 0 && (
              <p className="text-sm text-muted-foreground">
                Delivery Fee: <span className="font-medium">{formatPrice(deliveryFee)}</span>
              </p>
            )}
          </div>
          
          <div className="text-right">
            <p className="text-2xl font-bold">
              {formatPrice(finalTotal)}
            </p>
            <p className="text-sm text-muted-foreground">
              Total Amount
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
