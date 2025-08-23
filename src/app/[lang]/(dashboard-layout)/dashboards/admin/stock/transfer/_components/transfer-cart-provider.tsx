"use client"

import * as React from "react"
import type { TransferCartItem, TransferCart } from "../types"

interface CartContextType {
  cart: TransferCart
  addToCart: (item: Omit<TransferCartItem, "addedAt">) => void
  removeFromCart: (variantAssignmentId: number) => void
  updateQuantity: (variantAssignmentId: number, quantity: number) => void
  clearCart: () => void
  getTotalItems: () => number
  getTotalQuantity: () => number
  isInCart: (variantAssignmentId: number) => boolean
  getCartItem: (variantAssignmentId: number) => TransferCartItem | undefined
}

const CartContext = React.createContext<CartContextType | undefined>(undefined)

const STORAGE_KEY = "transfer-cart"
const SESSION_KEY = "transfer-session"

export function TransferCartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = React.useState<TransferCart>(() => {
    // Initialize cart from localStorage on client side
    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem(STORAGE_KEY)
        if (stored) {
          const parsed = JSON.parse(stored)
          // Convert date strings back to Date objects
          return {
            ...parsed,
            lastUpdated: new Date(parsed.lastUpdated),
            items: parsed.items.map((item: any) => ({
              ...item,
              addedAt: new Date(item.addedAt),
            })),
          }
        }
      } catch (error) {
        console.error("Failed to load cart from localStorage:", error)
      }
    }
    
    return {
      items: [],
      totalItems: 0,
      totalQuantity: 0,
      lastUpdated: new Date(),
      sessionId: typeof window !== "undefined" ? 
        (sessionStorage.getItem(SESSION_KEY) || 
         (() => {
           const newId = Math.random().toString(36).substr(2, 9)
           sessionStorage.setItem(SESSION_KEY, newId)
           return newId
         })()) : 
        "server"
    }
  })

  // Save cart to localStorage whenever it changes
  React.useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cart))
      } catch (error) {
        console.error("Failed to save cart to localStorage:", error)
      }
    }
  }, [cart])

  const addToCart = React.useCallback((item: Omit<TransferCartItem, "addedAt">) => {
    setCart(prevCart => {
      const existingItemIndex = prevCart.items.findIndex(
        cartItem => cartItem.variantAssignmentId === item.variantAssignmentId
      )

      let newItems: TransferCartItem[]

      if (existingItemIndex >= 0) {
        // Update existing item quantity
        newItems = prevCart.items.map((cartItem, index) =>
          index === existingItemIndex
            ? { ...cartItem, quantity: cartItem.quantity + item.quantity, addedAt: new Date() }
            : cartItem
        )
      } else {
        // Add new item
        newItems = [...prevCart.items, { ...item, addedAt: new Date() }]
      }

      const totalItems = newItems.length
      const totalQuantity = newItems.reduce((sum, item) => sum + item.quantity, 0)

      return {
        items: newItems,
        totalItems,
        totalQuantity,
        lastUpdated: new Date(),
        sessionId: prevCart.sessionId,
      }
    })
  }, [])

  const removeFromCart = React.useCallback((variantAssignmentId: number) => {
    setCart(prevCart => {
      const newItems = prevCart.items.filter(
        item => item.variantAssignmentId !== variantAssignmentId
      )
      
      const totalItems = newItems.length
      const totalQuantity = newItems.reduce((sum, item) => sum + item.quantity, 0)

      return {
        items: newItems,
        totalItems,
        totalQuantity,
        lastUpdated: new Date(),
        sessionId: prevCart.sessionId,
      }
    })
  }, [])

  const updateQuantity = React.useCallback((variantAssignmentId: number, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(variantAssignmentId)
      return
    }

    setCart(prevCart => {
      const newItems = prevCart.items.map(item =>
        item.variantAssignmentId === variantAssignmentId
          ? { ...item, quantity, addedAt: new Date() }
          : item
      )
      
      const totalItems = newItems.length
      const totalQuantity = newItems.reduce((sum, item) => sum + item.quantity, 0)

      return {
        items: newItems,
        totalItems,
        totalQuantity,
        lastUpdated: new Date(),
        sessionId: prevCart.sessionId,
      }
    })
  }, [removeFromCart])

  const clearCart = React.useCallback(() => {
    setCart(prevCart => ({
      items: [],
      totalItems: 0,
      totalQuantity: 0,
      lastUpdated: new Date(),
      sessionId: prevCart.sessionId,
    }))
  }, [])

  const getTotalItems = React.useCallback(() => cart.totalItems, [cart.totalItems])
  
  const getTotalQuantity = React.useCallback(() => cart.totalQuantity, [cart.totalQuantity])
  
  const isInCart = React.useCallback((variantAssignmentId: number) => {
    return cart.items.some(item => item.variantAssignmentId === variantAssignmentId)
  }, [cart.items])
  
  const getCartItem = React.useCallback((variantAssignmentId: number) => {
    return cart.items.find(item => item.variantAssignmentId === variantAssignmentId)
  }, [cart.items])

  const value = React.useMemo(() => ({
    cart,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
    getTotalItems,
    getTotalQuantity,
    isInCart,
    getCartItem,
  }), [
    cart,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
    getTotalItems,
    getTotalQuantity,
    isInCart,
    getCartItem,
  ])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useTransferCart() {
  const context = React.useContext(CartContext)
  if (context === undefined) {
    throw new Error("useTransferCart must be used within a TransferCartProvider")
  }
  return context
}
