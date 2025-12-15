"use client"

import * as React from "react"

import type { CartItem, CartState, POSPriceMode } from "../types"

const CART_STORAGE_KEY = "pos-cart"

export function useCart() {
  const [cart, setCart] = React.useState<CartState>({
    items: [],
    totalItems: 0,
    totalPrice: 0,
  })

  const hydrateCart = React.useCallback(
    (incomingCart: CartState): CartState => {
      const normalizedItems = incomingCart.items.map((item) => {
        const customerPrice =
          typeof item.customerPrice === "number"
            ? item.customerPrice
            : item.price
        const bulkPrice =
          typeof item.bulkPrice === "number" ? item.bulkPrice : item.price

        return {
          ...item,
          customerPrice,
          bulkPrice,
          price: item.price ?? customerPrice,
          totalPrice:
            typeof item.totalPrice === "number"
              ? item.totalPrice
              : (item.price ?? customerPrice) * item.quantity,
        }
      })

      const totalItems = normalizedItems.reduce(
        (sum, item) => sum + item.quantity,
        0
      )
      const totalPrice = normalizedItems.reduce(
        (sum, item) => sum + item.totalPrice,
        0
      )

      return {
        items: normalizedItems,
        totalItems,
        totalPrice,
      }
    },
    []
  )

  // Load cart from localStorage on mount
  React.useEffect(() => {
    try {
      const savedCart = localStorage.getItem(CART_STORAGE_KEY)
      if (savedCart) {
        const parsedCart = JSON.parse(savedCart) as CartState
        setCart(hydrateCart(parsedCart))
      }
    } catch (error) {
      console.error("Failed to load cart from localStorage:", error)
    }
  }, [hydrateCart])

  // Save cart to localStorage whenever cart changes
  React.useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart))
    } catch (error) {
      console.error("Failed to save cart to localStorage:", error)
    }
  }, [cart])

  const addToCart = React.useCallback(
    (item: Omit<CartItem, "id" | "totalPrice">) => {
      const addResult = {
        success: false,
        wasUpdated: false,
        wasMaxReached: false,
        newQuantity: 0,
      }

      setCart((currentCart) => {
        const existingItemIndex = currentCart.items.findIndex(
          (cartItem) =>
            cartItem.productVariantAssignmentId ===
              item.productVariantAssignmentId &&
            cartItem.warehouseStockId === item.warehouseStockId
        )

        let newItems: CartItem[]

        if (existingItemIndex >= 0) {
          // Update existing item quantity
          const existingItem = currentCart.items[existingItemIndex]
          const requestedQuantity = existingItem.quantity + item.quantity
          const finalQuantity = Math.min(
            requestedQuantity,
            existingItem.availableQuantity
          )

          // Set result information
          addResult.wasUpdated = finalQuantity > existingItem.quantity
          addResult.wasMaxReached =
            requestedQuantity > existingItem.availableQuantity
          addResult.newQuantity = finalQuantity
          addResult.success = true

          newItems = currentCart.items.map((cartItem, index) =>
            index === existingItemIndex
              ? {
                  ...cartItem,
                  quantity: finalQuantity,
                  customerPrice: item.customerPrice,
                  bulkPrice: item.bulkPrice,
                  totalPrice: finalQuantity * cartItem.price,
                }
              : cartItem
          )
        } else {
          // Add new item
          addResult.success = true
          addResult.wasUpdated = true
          addResult.newQuantity = item.quantity

          const newItem: CartItem = {
            ...item,
            id: `${item.productVariantAssignmentId}-${item.warehouseStockId}-${Date.now()}`,
            totalPrice: item.quantity * item.price,
          }
          newItems = [...currentCart.items, newItem]
        }

        const totalItems = newItems.reduce(
          (sum, item) => sum + item.quantity,
          0
        )
        const totalPrice = newItems.reduce(
          (sum, item) => sum + item.totalPrice,
          0
        )

        return {
          items: newItems,
          totalItems,
          totalPrice,
        }
      })

      return addResult
    },
    []
  )

  const removeFromCart = React.useCallback((itemId: string) => {
    setCart((currentCart) => {
      const newItems = currentCart.items.filter((item) => item.id !== itemId)
      const totalItems = newItems.reduce((sum, item) => sum + item.quantity, 0)
      const totalPrice = newItems.reduce(
        (sum, item) => sum + item.totalPrice,
        0
      )

      return {
        items: newItems,
        totalItems,
        totalPrice,
      }
    })
  }, [])

  const updateQuantity = React.useCallback(
    (itemId: string, newQuantity: number) => {
      setCart((currentCart) => {
        const newItems = currentCart.items.map((item) =>
          item.id === itemId
            ? {
                ...item,
                quantity: Math.min(
                  Math.max(newQuantity, 1),
                  item.availableQuantity
                ),
                totalPrice:
                  Math.min(Math.max(newQuantity, 1), item.availableQuantity) *
                  item.price,
              }
            : item
        )

        const totalItems = newItems.reduce(
          (sum, item) => sum + item.quantity,
          0
        )
        const totalPrice = newItems.reduce(
          (sum, item) => sum + item.totalPrice,
          0
        )

        return {
          items: newItems,
          totalItems,
          totalPrice,
        }
      })
    },
    []
  )

  const updatePrice = React.useCallback((itemId: string, newPrice: number) => {
    setCart((currentCart) => {
      const newItems = currentCart.items.map((item) =>
        item.id === itemId
          ? {
              ...item,
              price: Math.max(newPrice, 0), // Ensure price is not negative
              customerPrice: item.customerPrice,
              bulkPrice: item.bulkPrice,
              totalPrice: item.quantity * Math.max(newPrice, 0),
            }
          : item
      )

      const totalItems = newItems.reduce((sum, item) => sum + item.quantity, 0)
      const totalPrice = newItems.reduce(
        (sum, item) => sum + item.totalPrice,
        0
      )

      return {
        items: newItems,
        totalItems,
        totalPrice,
      }
    })
  }, [])

  const applyPriceMode = React.useCallback((mode: POSPriceMode) => {
    setCart((currentCart) => {
      const newItems = currentCart.items.map((item) => {
        const baseCustomerPrice =
          typeof item.customerPrice === "number"
            ? item.customerPrice
            : item.price
        const baseBulkPrice =
          typeof item.bulkPrice === "number" ? item.bulkPrice : item.price
        const nextPrice = mode === "bulk" ? baseBulkPrice : baseCustomerPrice
        return {
          ...item,
          price: nextPrice,
          customerPrice: baseCustomerPrice,
          bulkPrice: baseBulkPrice,
          totalPrice: nextPrice * item.quantity,
        }
      })

      const totalItems = newItems.reduce((sum, item) => sum + item.quantity, 0)
      const totalPrice = newItems.reduce(
        (sum, item) => sum + item.totalPrice,
        0
      )

      return {
        items: newItems,
        totalItems,
        totalPrice,
      }
    })
  }, [])

  const clearCart = React.useCallback(() => {
    setCart({
      items: [],
      totalItems: 0,
      totalPrice: 0,
    })
  }, [])

  const replaceCart = React.useCallback(
    (items: CartItem[]) => {
      setCart(
        hydrateCart({
          items,
          totalItems: 0,
          totalPrice: 0,
        })
      )
    },
    [hydrateCart]
  )

  return {
    cart,
    addToCart,
    removeFromCart,
    updateQuantity,
    updatePrice,
    clearCart,
    applyPriceMode,
    replaceCart,
  }
}
