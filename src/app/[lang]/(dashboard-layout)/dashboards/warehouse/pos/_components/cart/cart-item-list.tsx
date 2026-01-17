"use client"

import * as React from "react"
import Image from "next/image"
import { Loader2, Minus, Package, Plus, Trash2 } from "lucide-react"

import type { CartItem } from "../../types"

import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"

interface CartItemListProps {
  items: CartItem[]
  onRemove: (itemId: string) => void
  onUpdateQuantity: (itemId: string, quantity: number) => void
  onUpdatePrice: (itemId: string, price: number) => void
}

export function CartItemList({
  items,
  onRemove,
  onUpdateQuantity,
  onUpdatePrice,
}: CartItemListProps) {
  if (items.length === 0) {
    return null
  }

  return (
    <ScrollArea className="flex-1">
      <div className="space-y-2 py-2 px-2">
        {items.map((item) => (
          <CartItemCard
            key={item.id}
            item={item}
            onRemove={() => onRemove(item.id)}
            onUpdateQuantity={(quantity) => onUpdateQuantity(item.id, quantity)}
            onUpdatePrice={(price) => onUpdatePrice(item.id, price)}
          />
        ))}
      </div>
    </ScrollArea>
  )
}

// Individual Cart Item Component
interface CartItemCardProps {
  item: CartItem
  onRemove: () => void
  onUpdateQuantity: (quantity: number) => void
  onUpdatePrice: (price: number) => void
}

function CartItemCard({
  item,
  onRemove,
  onUpdateQuantity,
  onUpdatePrice,
}: CartItemCardProps) {
  const [isUpdating, setIsUpdating] = React.useState(false)
  const [priceInput, setPriceInput] = React.useState(item.price.toString())
  const [isEditingPrice, setIsEditingPrice] = React.useState(false)

  const handleQuantityChange = React.useCallback(
    async (newQuantity: number) => {
      if (newQuantity < 1 || newQuantity > item.availableQuantity) return

      setIsUpdating(true)
      try {
        onUpdateQuantity(newQuantity)
      } finally {
        setTimeout(() => setIsUpdating(false), 200)
      }
    },
    [item.availableQuantity, onUpdateQuantity]
  )

  const handleIncrement = React.useCallback(() => {
    if (item.quantity < item.availableQuantity) {
      handleQuantityChange(item.quantity + 1)
    }
  }, [item.quantity, item.availableQuantity, handleQuantityChange])

  const handleDecrement = React.useCallback(() => {
    if (item.quantity > 1) {
      handleQuantityChange(item.quantity - 1)
    }
  }, [item.quantity, handleQuantityChange])

  const handlePriceSubmit = React.useCallback(() => {
    const newPrice = parseFloat(priceInput)
    if (!isNaN(newPrice) && newPrice >= 0) {
      onUpdatePrice(newPrice)
      setIsEditingPrice(false)
    } else {
      setPriceInput(item.price.toString())
      setIsEditingPrice(false)
    }
  }, [priceInput, onUpdatePrice, item.price])

  const handlePriceKeyDown = React.useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter") {
        handlePriceSubmit()
      } else if (e.key === "Escape") {
        setPriceInput(item.price.toString())
        setIsEditingPrice(false)
      }
    },
    [handlePriceSubmit, item.price]
  )

  React.useEffect(() => {
    setPriceInput(item.price.toString())
  }, [item.price])

  return (
    <Card className="transition-all duration-200 hover:shadow-md w-full relative">
      <CardContent className="p-4">
        {/* Top Section: Image, Product Info, and Price */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            {/* Product Image */}
            <div className="w-20 h-20 bg-gray-100 rounded-lg overflow-hidden flex items-center justify-center flex-shrink-0 border border-gray-200 relative">
              {item.imageUrl ? (
                <Image
                  src={item.imageUrl}
                  alt={item.productName}
                  fill
                  className="object-cover"
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <Package className="h-8 w-8 text-gray-400" />
              )}
            </div>

            {/* Product Details */}
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-gray-900 text-lg leading-tight mb-2 line-clamp-2">
                {item.productName}
              </h3>
              <p className="text-sm text-gray-600 mb-1">{item.variantName}</p>
            </div>
          </div>

          {/* Remove Button */}
          <div className="flex items-start gap-2 flex-shrink-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={onRemove}
              className="h-10 w-10 p-0 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg flex-shrink-0"
            >
              <Trash2 className="h-5 w-5" />
            </Button>
          </div>
        </div>

        {/* Price Section */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-lg font-bold text-gray-900">
              Total: {item.totalPrice.toFixed(2)} DH
            </span>
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-500">Prix unitaire:</span>
              {isEditingPrice ? (
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={priceInput}
                    onChange={(e) => setPriceInput(e.target.value)}
                    onBlur={handlePriceSubmit}
                    onKeyDown={handlePriceKeyDown}
                    className="h-12 w-24 text-base text-center border-2 border-blue-300 focus:border-blue-500 rounded-lg font-bold"
                    autoFocus
                  />
                  <Button
                    size="sm"
                    onClick={handlePriceSubmit}
                    className="h-12 w-12 p-0 text-base bg-green-500 hover:bg-green-600 rounded-lg"
                  >
                    ✓
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setPriceInput(item.price.toString())
                      setIsEditingPrice(false)
                    }}
                    className="h-12 w-12 p-0 text-base hover:bg-red-50 rounded-lg"
                  >
                    ✕
                  </Button>
                </div>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditingPrice(true)}
                  className="h-12 px-4 text-base border-2 border-dashed border-gray-300 hover:border-blue-400 hover:bg-blue-50 rounded-lg font-bold"
                >
                  {item.price.toFixed(2)} DH
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Section: Quantity Controls and Stock Status */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={handleDecrement}
              disabled={item.quantity <= 1 || isUpdating}
              className="h-12 w-12 p-0 rounded-xl border-2 hover:bg-red-50 hover:border-red-300 disabled:opacity-50 text-lg font-bold"
            >
              <Minus className="h-6 w-6" />
            </Button>

            <div className="bg-gray-100 rounded-xl px-6 py-3 min-w-[60px] text-center border-2">
              <span
                className={cn(
                  "text-xl font-bold text-gray-900",
                  isUpdating && "opacity-50"
                )}
              >
                {item.quantity}
              </span>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={handleIncrement}
              disabled={item.quantity >= item.availableQuantity || isUpdating}
              className="h-12 w-12 p-0 rounded-xl border-2 hover:bg-green-50 hover:border-green-300 disabled:opacity-50 text-lg font-bold"
            >
              <Plus className="h-6 w-6" />
            </Button>
          </div>

          <div className="flex-shrink-0">
            <Badge
              variant={
                item.quantity === item.availableQuantity
                  ? "destructive"
                  : "secondary"
              }
              className="text-sm px-4 py-2 font-semibold"
            >
              {item.quantity === item.availableQuantity
                ? "Max atteint"
                : `${item.availableQuantity - item.quantity} restant`}
            </Badge>
          </div>
        </div>

        {/* Loading Overlay */}
        {isUpdating && (
          <div className="absolute inset-0 bg-white bg-opacity-75 flex items-center justify-center rounded-lg">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        )}
      </CardContent>
    </Card>
  )
}
