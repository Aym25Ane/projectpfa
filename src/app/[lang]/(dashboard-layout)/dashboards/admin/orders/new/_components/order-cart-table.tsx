"use client"

import * as React from "react"
import Image from "next/image"
import { Minus, Package, Plus, Trash2 } from "lucide-react"

import type { OrderCartItem } from "../types"

import { formatPrice } from "@/lib/format"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

interface CartTableDictionary {
  emptyState?: {
    title?: string
    description?: string
  }
  mobile?: {
    code?: string
    available?: string
    lowStock?: string
    adminPrice?: string
    customerPrice?: string
    quantity?: string
    total?: string
  }
  table?: {
    image?: string
    product?: string
    adminPrice?: string
    customerPrice?: string
    quantity?: string
    total?: string
    actions?: string
  }
  summary?: {
    totalItems?: string
    totalAmount?: string
  }
}

interface OrderCartTableProps {
  items: OrderCartItem[]
  deliveryFee?: number
  onRemoveItem: (variantAssignmentId: number) => void
  onUpdateItem: (
    variantAssignmentId: number,
    updates: Partial<OrderCartItem>
  ) => void
  dictionary?: CartTableDictionary
}

export function OrderCartTable({
  items,
  onRemoveItem,
  onUpdateItem,
  dictionary,
}: OrderCartTableProps) {
  // Calculate totals
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0)
  const finalTotal = items.reduce(
    (sum, item) => sum + item.customPrice * item.quantity,
    0
  )

  const handleQuantityChange = (
    variantAssignmentId: number,
    newQuantity: number
  ) => {
    if (newQuantity < 1) return

    const item = items.find(
      (i) => i.variantAssignmentId === variantAssignmentId
    )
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
    const item = items.find(
      (i) => i.variantAssignmentId === variantAssignmentId
    )
    if (item && item.quantity < item.availableStock) {
      handleQuantityChange(variantAssignmentId, item.quantity + 1)
    }
  }

  const decrementQuantity = (variantAssignmentId: number) => {
    const item = items.find(
      (i) => i.variantAssignmentId === variantAssignmentId
    )
    if (item && item.quantity > 1) {
      handleQuantityChange(variantAssignmentId, item.quantity - 1)
    }
  }

  if (items.length === 0) {
    return (
      <div className="text-center py-8">
        <Package className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
        <h3 className="text-lg font-medium mb-2">
          {dictionary?.emptyState?.title ?? "No Items in Cart"}
        </h3>
        <p className="text-muted-foreground">
          {dictionary?.emptyState?.description ??
            "Add some products to the cart to see them here"}
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Mobile layout */}
      <div className="space-y-3 md:hidden">
        {items.map((item) => {
          const itemTotal = item.customPrice * item.quantity
          const isLowStock = item.availableStock < 10

          return (
            <div
              key={item.variantAssignmentId}
              className="rounded-lg border bg-card text-card-foreground shadow-sm"
            >
              <div className="flex items-start gap-3 p-4">
                {item.imageUrl ? (
                  <Image
                    src={item.imageUrl}
                    alt={item.productName}
                    width={72}
                    height={72}
                    className="size-16 rounded-md object-cover"
                  />
                ) : (
                  <div className="flex size-16 items-center justify-center rounded-md bg-muted">
                    <Package className="h-6 w-6 text-muted-foreground" />
                  </div>
                )}
                <div className="flex-1 space-y-2">
                  <div className="space-y-1">
                    <h4 className="text-sm font-semibold leading-tight">
                      {item.productName}
                    </h4>
                    <p className="text-xs text-muted-foreground">
                      {item.variantDetails}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {dictionary?.mobile?.code ?? "Code:"} {item.productCode}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge
                      variant={isLowStock ? "secondary" : "outline"}
                      className="text-xs"
                    >
                      {item.availableStock}{" "}
                      {dictionary?.mobile?.available ?? "available"}
                    </Badge>
                    {isLowStock && (
                      <Badge
                        variant="secondary"
                        className="text-xs text-amber-600"
                      >
                        {dictionary?.mobile?.lowStock ?? "Low Stock"}
                      </Badge>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid gap-3 border-t p-4 text-sm">
                <div className="grid gap-1">
                  <span className="text-muted-foreground">
                    {dictionary?.mobile?.adminPrice ?? "Admin Price"}
                  </span>
                  <span className="font-medium">
                    {formatPrice(item.sellingPrice)}
                  </span>
                </div>
                <div className="grid gap-1">
                  <span className="text-muted-foreground">
                    {dictionary?.mobile?.customerPrice ?? "Customer Price"}
                  </span>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={item.customPrice}
                    onChange={(e) => {
                      const newPrice = parseFloat(e.target.value) || 0
                      handlePriceChange(item.variantAssignmentId, newPrice)
                    }}
                    className="h-10 text-base"
                  />
                </div>
                <div className="grid gap-2">
                  <span className="text-muted-foreground">
                    {dictionary?.mobile?.quantity ?? "Quantity"}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      size="icon"
                      variant="outline"
                      onClick={() =>
                        decrementQuantity(item.variantAssignmentId)
                      }
                      disabled={item.quantity <= 1}
                      className="size-9"
                    >
                      <Minus className="h-4 w-4" />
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
                      className="h-10 w-20 text-center text-base"
                    />
                    <Button
                      size="icon"
                      variant="outline"
                      onClick={() =>
                        incrementQuantity(item.variantAssignmentId)
                      }
                      disabled={item.quantity >= item.availableStock}
                      className="size-9"
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <span className="text-muted-foreground">
                      {dictionary?.mobile?.total ?? "Total"}
                    </span>
                    <p className="text-lg font-semibold">
                      {formatPrice(itemTotal)}
                    </p>
                  </div>
                  <Button
                    size="icon"
                    variant="outline"
                    onClick={() => onRemoveItem(item.variantAssignmentId)}
                    className="size-9 text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Table - Mobile Responsive with Horizontal Scroll */}
      <div className="hidden overflow-x-auto rounded-lg border md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="min-w-[80px]">
                {dictionary?.table?.image ?? "Image"}
              </TableHead>
              <TableHead className="min-w-[200px]">
                {dictionary?.table?.product ?? "Product"}
              </TableHead>
              <TableHead className="min-w-[120px]">
                {dictionary?.table?.adminPrice ?? "Admin Price"}
              </TableHead>
              <TableHead className="min-w-[140px]">
                {dictionary?.table?.customerPrice ?? "Customer Price"}
              </TableHead>
              <TableHead className="min-w-[140px]">
                {dictionary?.table?.quantity ?? "Quantity"}
              </TableHead>
              <TableHead className="min-w-[120px]">
                {dictionary?.table?.total ?? "Total"}
              </TableHead>
              <TableHead className="min-w-[80px]">
                {dictionary?.table?.actions ?? "Actions"}
              </TableHead>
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
                      <h4 className="font-medium text-sm">
                        {item.productName}
                      </h4>
                      <p className="text-xs text-muted-foreground">
                        {item.variantDetails}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {dictionary?.table?.product
                          ? (dictionary?.mobile?.code ?? "Code:")
                          : "Code:"}{" "}
                        {item.productCode}
                      </p>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={isLowStock ? "secondary" : "outline"}
                          className="text-xs"
                        >
                          {item.availableStock}{" "}
                          {dictionary?.mobile?.available ?? "available"}
                        </Badge>
                        {isLowStock && (
                          <Badge
                            variant="secondary"
                            className="text-xs text-amber-600"
                          >
                            {dictionary?.mobile?.lowStock ?? "Low Stock"}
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
                        onClick={() =>
                          decrementQuantity(item.variantAssignmentId)
                        }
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
                        onClick={() =>
                          incrementQuantity(item.variantAssignmentId)
                        }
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
        <div className="flex flex-col gap-3 rounded-lg bg-muted/50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">
              {dictionary?.summary?.totalItems ?? "Total Items:"}{" "}
              <span className="font-medium">{totalItems}</span>
            </p>
          </div>

          <div className="text-left sm:text-right">
            <p className="text-2xl font-bold">{formatPrice(finalTotal)}</p>
            <p className="text-sm text-muted-foreground">
              {dictionary?.summary?.totalAmount ?? "Total Amount"}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
