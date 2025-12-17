"use client"

import type { CartState } from "../types"

import { CartActionPanel, CartItemList, EmptyCartState } from "./cart"

interface ShoppingCartProps {
  onCheckout: () => void
  onQuickSale: () => void
  onOpenDrawer: () => void
  isProcessing?: boolean
  isQuickSaleProcessing?: boolean
  isSavingHold?: boolean
  cart: CartState
  removeFromCart: (itemId: string) => void
  updateQuantity: (itemId: string, quantity: number) => void
  updatePrice: (itemId: string, price: number) => void
  onClearCart: () => void
  onHoldCart: () => void
  onOpenHoldDrawer: () => void
  holdCount: number
}

export function ShoppingCartComponent({
  onCheckout,
  onQuickSale,
  onOpenDrawer,
  isProcessing = false,
  isQuickSaleProcessing = false,
  isSavingHold = false,
  cart,
  removeFromCart,
  updateQuantity,
  updatePrice,
  onClearCart,
  onHoldCart,
  onOpenHoldDrawer,
  holdCount,
}: ShoppingCartProps) {
  const hasItems = cart.items.length > 0

  return (
    <div className="h-full flex flex-col">
      {/* Cart Items - Scrollable area */}
      {hasItems ? (
        <CartItemList
          items={cart.items}
          onRemove={removeFromCart}
          onUpdateQuantity={updateQuantity}
          onUpdatePrice={updatePrice}
        />
      ) : (
        <EmptyCartState />
      )}

      {/* Action Panel - Always visible at bottom */}
      <CartActionPanel
        totalItems={cart.totalItems}
        totalPrice={cart.totalPrice}
        onQuickSale={onQuickSale}
        onCheckout={onCheckout}
        onHoldCart={onHoldCart}
        onOpenHoldDrawer={onOpenHoldDrawer}
        onClearCart={onClearCart}
        onOpenDrawer={onOpenDrawer}
        holdCount={holdCount}
        isProcessing={isProcessing}
        isQuickSaleProcessing={isQuickSaleProcessing}
        isSavingHold={isSavingHold}
        hasItems={hasItems}
      />
    </div>
  )
}
