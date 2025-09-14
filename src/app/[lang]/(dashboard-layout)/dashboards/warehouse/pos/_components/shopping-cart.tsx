"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Input } from "@/components/ui/input"
import { ShoppingCart, Plus, Minus, Trash2, Package, CreditCard, Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"
import type { CartItem, CartState } from "../types"

interface ShoppingCartProps {
  onCheckout: () => void
  isProcessing?: boolean
  cart: CartState
  removeFromCart: (itemId: string) => void
  updateQuantity: (itemId: string, quantity: number) => void
  updatePrice: (itemId: string, price: number) => void
}

export function ShoppingCartComponent({ 
  onCheckout,
  isProcessing = false,
  cart,
  removeFromCart,
  updateQuantity,
  updatePrice
}: ShoppingCartProps) {
  
  return (
    <div className="h-full flex flex-col">
      {/* Cart Items */}
      <ScrollArea className="flex-1 py-2">
        {cart.items.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center px-4">
            <ShoppingCart className="h-16 w-16 text-gray-300 mb-4" />
            <h3 className="text-lg font-medium text-gray-500 mb-2">
              Your cart is empty
            </h3>
            <p className="text-sm text-gray-400">
              Scan a product or select from the grid to get started
            </p>
          </div>
        ) : (
          <div className="space-y-2 py-2 px-2">
            {cart.items.map((item) => (
              <CartItemCard
                key={item.id}
                item={item}
                onRemove={() => removeFromCart(item.id)}
                onUpdateQuantity={(quantity) => updateQuantity(item.id, quantity)}
                onUpdatePrice={(price) => updatePrice(item.id, price)}
              />
            ))}
          </div>
        )}
      </ScrollArea>

      {/* Cart Summary and Checkout - Touch Optimized */}
      {cart.items.length > 0 && (
        <div className="border-t bg-white p-2 space-y-4">
          {/* Summary */}
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-base font-medium text-gray-700">Items ({cart.totalItems})</span>
              <span className="text-xl font-bold text-gray-900">${cart.totalPrice.toFixed(2)}</span>
            </div>
            
            <Separator />
            
            <div className="flex justify-between items-center">
              <span className="text-lg font-semibold">Total</span>
              <span className="text-2xl font-bold text-primary">${cart.totalPrice.toFixed(2)}</span>
            </div>
          </div>

          {/* Checkout Button - Touch Optimized */}
          <Button
            onClick={onCheckout}
            disabled={cart.items.length === 0 || isProcessing}
            size="lg"
            className="w-full h-14 text-lg font-semibold rounded-xl"
          >
            {isProcessing ? (
              <>
                <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <CreditCard className="h-5 w-5 mr-2" />
                Proceed to Checkout
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  )
}

// Individual Cart Item Component
interface CartItemCardProps {
  item: CartItem
  onRemove: () => void
  onUpdateQuantity: (quantity: number) => void
  onUpdatePrice: (price: number) => void
}

function CartItemCard({ item, onRemove, onUpdateQuantity, onUpdatePrice }: CartItemCardProps) {
  const [isUpdating, setIsUpdating] = React.useState(false)
  const [priceInput, setPriceInput] = React.useState(item.price.toString())
  const [isEditingPrice, setIsEditingPrice] = React.useState(false)

  const handleQuantityChange = React.useCallback(async (newQuantity: number) => {
    if (newQuantity < 1 || newQuantity > item.availableQuantity) return
    
    setIsUpdating(true)
    try {
      onUpdateQuantity(newQuantity)
    } finally {
      // Small delay to show loading state
      setTimeout(() => setIsUpdating(false), 200)
    }
  }, [item.availableQuantity, onUpdateQuantity])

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
      setPriceInput(item.price.toString()) // Reset to original price if invalid
      setIsEditingPrice(false)
    }
  }, [priceInput, onUpdatePrice, item.price])

  const handlePriceKeyDown = React.useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handlePriceSubmit()
    } else if (e.key === 'Escape') {
      setPriceInput(item.price.toString())
      setIsEditingPrice(false)
    }
  }, [handlePriceSubmit, item.price])

  // Update price input when item price changes externally
  React.useEffect(() => {
    setPriceInput(item.price.toString())
  }, [item.price])

  return (
    <Card className="transition-all duration-200 hover:shadow-md w-full">
      <CardContent className="p-3">
        {/* Top Section: Image, Product Info, and Price (flex between) */}
        <div className="flex items-start justify-between gap-2 mb-3">
          {/* Left: Image and Product Info */}
          <div className="flex items-start gap-2 flex-1 min-w-0">
            {/* Product Image */}
            <div className="w-14 h-14 bg-gray-100 rounded-lg overflow-hidden flex items-center justify-center flex-shrink-0 border border-gray-200">
              {item.imageUrl ? (
                <img 
                  src={item.imageUrl} 
                  alt={item.productName}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    console.log('Image failed to load:', item.imageUrl)
                    e.currentTarget.style.display = 'none'
                  }}
                />
              ) : (
                <Package className="h-5 w-5 text-gray-400" />
              )}
            </div>

            {/* Product Details */}
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-gray-900 text-sm leading-tight mb-1 truncate">
                {item.productName}
              </h3>
              <p className="text-xs text-gray-600 truncate">
                {item.variantName}
              </p>
            </div>
          </div>

          {/* Right: Price and Remove Button */}
          <div className="flex items-start gap-1 flex-shrink-0">
            {/* Price Section */}
            <div className="text-right">
              <div className="text-base font-bold text-gray-900">
                ${item.totalPrice.toFixed(2)}
              </div>
              <div className="flex items-center gap-1">
                <span className="text-xs text-gray-500">@</span>
                {isEditingPrice ? (
                  <div className="flex items-center gap-1">
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={priceInput}
                      onChange={(e) => setPriceInput(e.target.value)}
                      onBlur={handlePriceSubmit}
                      onKeyDown={handlePriceKeyDown}
                      className="h-5 w-14 text-xs text-center border border-blue-300 focus:border-blue-500"
                      autoFocus
                    />
                    <Button
                      size="sm"
                      onClick={handlePriceSubmit}
                      className="h-5 w-5 p-0 text-xs bg-green-500 hover:bg-green-600"
                    >
                      ✓
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsEditingPrice(true)}
                    className="h-5 px-1 text-xs border border-dashed border-gray-300 hover:border-blue-400 hover:bg-blue-50"
                  >
                    ${item.price.toFixed(2)}
                  </Button>
                )}
              </div>
            </div>

            {/* Remove Button */}
            <Button
              variant="ghost"
              size="sm"
              onClick={onRemove}
              className="h-7 w-7 p-0 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg flex-shrink-0"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Bottom Section: Quantity Controls and Stock Status */}
        <div className="flex items-center justify-between">
          {/* Quantity Controls */}
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleDecrement}
              disabled={item.quantity <= 1 || isUpdating}
              className="h-8 w-8 p-0 rounded-lg border hover:bg-red-50 hover:border-red-300 disabled:opacity-50"
            >
              <Minus className="h-3 w-3" />
            </Button>
            
            <div className="bg-gray-100 rounded-lg px-3 py-1 min-w-[40px] text-center">
              <span className={cn(
                "text-sm font-bold text-gray-900",
                isUpdating && "opacity-50"
              )}>
                {item.quantity}
              </span>
            </div>
            
            <Button
              variant="outline"
              size="sm"
              onClick={handleIncrement}
              disabled={item.quantity >= item.availableQuantity || isUpdating}
              className="h-8 w-8 p-0 rounded-lg border hover:bg-green-50 hover:border-green-300 disabled:opacity-50"
            >
              <Plus className="h-3 w-3" />
            </Button>
          </div>

          {/* Stock Status */}
          <div className="flex-shrink-0">
            <Badge 
              variant={item.quantity === item.availableQuantity ? "destructive" : "secondary"}
              className="text-xs px-2 py-1"
            >
              {item.quantity === item.availableQuantity 
                ? "Max reached"
                : `${item.availableQuantity - item.quantity} left`
              }
            </Badge>
          </div>
        </div>

        {/* Loading Overlay */}
        {isUpdating && (
          <div className="absolute inset-0 bg-white bg-opacity-75 flex items-center justify-center rounded-lg">
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
          </div>
        )}
      </CardContent>
    </Card>
  )
}
