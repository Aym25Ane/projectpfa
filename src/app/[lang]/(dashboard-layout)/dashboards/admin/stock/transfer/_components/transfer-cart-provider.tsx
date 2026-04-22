"use client"

import * as React from "react"

import type { TransferCart, TransferCartItem } from "../types"

interface CartContextType {
  cart: TransferCart
  addToCart: (item: Omit<TransferCartItem, "addedAt">) => void
  addManyToCart: (items: Array<Omit<TransferCartItem, "addedAt">>) => void
  addToCartFromScan: (
    item: Omit<TransferCartItem, "addedAt" | "quantity">
  ) => { isNew: boolean; newQuantity: number; hitLimit: boolean }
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

export function TransferCartProvider({
  children,
}: {
  children: React.ReactNode
}) {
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
      sessionId:
        typeof window !== "undefined"
          ? sessionStorage.getItem(SESSION_KEY) ||
            (() => {
              const newId = Math.random().toString(36).substr(2, 9)
              sessionStorage.setItem(SESSION_KEY, newId)
              return newId
            })()
          : "server",
    }
  })

  const clampToAvailable = (quantity: number, available?: number) => {
    if (!Number.isFinite(available) || available === undefined) {
      return Math.max(quantity, 0)
    }

    return Math.min(Math.max(quantity, 0), Math.max(available, 0))
  }

  const buildUpdatedCart = React.useCallback(
    (
      prevCart: TransferCart,
      incomingItems: Array<Omit<TransferCartItem, "addedAt">>
    ): TransferCart => {
      if (incomingItems.length === 0) {
        return prevCart
      }

      const now = new Date()
      const items = [...prevCart.items]
      const indexByVariantId = new Map<number, number>()

      items.forEach((item, index) => {
        indexByVariantId.set(item.variantAssignmentId, index)
      })

      for (const incoming of incomingItems) {
        const existingIndex = indexByVariantId.get(incoming.variantAssignmentId)

        if (existingIndex !== undefined) {
          const existing = items[existingIndex]
          const maxAvailable = incoming.availableStock ?? existing.availableStock
          const nextQuantity = clampToAvailable(
            existing.quantity + incoming.quantity,
            maxAvailable
          )

          items[existingIndex] = {
            ...existing,
            quantity: nextQuantity,
            availableStock: Number.isFinite(maxAvailable)
              ? (maxAvailable as number)
              : existing.availableStock,
            reservedQuantity: incoming.reservedQuantity,
            addedAt: now,
          }
          continue
        }

        const initialQuantity = clampToAvailable(
          incoming.quantity,
          incoming.availableStock
        )

        if (initialQuantity <= 0) {
          continue
        }

        const nextItem: TransferCartItem = {
          ...incoming,
          quantity: initialQuantity,
          addedAt: now,
        }

        items.push(nextItem)
        indexByVariantId.set(incoming.variantAssignmentId, items.length - 1)
      }

      const sanitizedItems = items.filter((item) => item.quantity > 0)

      return {
        items: sanitizedItems,
        totalItems: sanitizedItems.length,
        totalQuantity: sanitizedItems.reduce((sum, item) => sum + item.quantity, 0),
        lastUpdated: now,
        sessionId: prevCart.sessionId,
      }
    },
    []
  )

  // Save cart to localStorage whenever it changes
  React.useEffect(() => {
    if (typeof window !== "undefined") {
      const timeoutId = window.setTimeout(() => {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(cart))
        } catch (error) {
          console.error("Failed to save cart to localStorage:", error)
        }
      }, 150)

      return () => {
        window.clearTimeout(timeoutId)
      }
    }
  }, [cart])

  const addToCart = React.useCallback(
    (item: Omit<TransferCartItem, "addedAt">) => {
      setCart((prevCart) => buildUpdatedCart(prevCart, [item]))
    },
    [buildUpdatedCart]
  )

  const addManyToCart = React.useCallback(
    (items: Array<Omit<TransferCartItem, "addedAt">>) => {
      if (items.length === 0) {
        return
      }

      setCart((prevCart) => buildUpdatedCart(prevCart, items))
    },
    [buildUpdatedCart]
  )

  /**
   * addToCartFromScan — optimised for barcode scanning:
   *  • always adds exactly +1
   *  • moves the item to the TOP of the list so the user sees it immediately
   *  • returns metadata so the scanner can give instant feedback
   *
   * Uses a ref to reliably communicate values out of the setCart updater,
   * since React batches setState and the callback may run asynchronously.
   */
  const scanResultRef = React.useRef<{
    isNew: boolean
    newQuantity: number
    hitLimit: boolean
  }>({ isNew: true, newQuantity: 1, hitLimit: false })

  const addToCartFromScan = React.useCallback(
    (
      item: Omit<TransferCartItem, "addedAt" | "quantity">
    ): { isNew: boolean; newQuantity: number; hitLimit: boolean } => {
      // Reset ref before the update
      scanResultRef.current = {
        isNew: true,
        newQuantity: 1,
        hitLimit: false,
      }

      setCart((prevCart) => {
        const existingIndex = prevCart.items.findIndex(
          (ci) => ci.variantAssignmentId === item.variantAssignmentId
        )

        let newItems: TransferCartItem[]

        if (existingIndex >= 0) {
          // Existing item → increment by 1, move to top
          const existing = prevCart.items[existingIndex]
          const desiredQty = existing.quantity + 1
          const clampedQty = clampToAvailable(desiredQty, item.availableStock)
          const hitLimit = clampedQty === existing.quantity // couldn't increment

          scanResultRef.current = {
            isNew: false,
            newQuantity: clampedQty,
            hitLimit,
          }

          const updated: TransferCartItem = {
            ...existing,
            quantity: clampedQty,
            availableStock: item.availableStock,
            reservedQuantity: item.reservedQuantity,
            addedAt: new Date(),
          }

          // Remove from old position, prepend to top
          newItems = [
            updated,
            ...prevCart.items.filter((_, idx) => idx !== existingIndex),
          ]
        } else {
          // New item → check if even 1 unit is available
          const clampedQty = clampToAvailable(1, item.availableStock)
          const hitLimit = clampedQty === 0

          scanResultRef.current = {
            isNew: true,
            newQuantity: clampedQty,
            hitLimit,
          }

          if (hitLimit) {
            // Don't add to cart — no stock
            return prevCart
          }

          newItems = [
            { ...item, quantity: 1, addedAt: new Date() },
            ...prevCart.items,
          ]
        }

        const totalItems = newItems.length
        const totalQuantity = newItems.reduce((s, i) => s + i.quantity, 0)

        return {
          items: newItems,
          totalItems,
          totalQuantity,
          lastUpdated: new Date(),
          sessionId: prevCart.sessionId,
        }
      })

      return scanResultRef.current
    },
    []
  )

  const removeFromCart = React.useCallback((variantAssignmentId: number) => {
    setCart((prevCart) => {
      const newItems = prevCart.items.filter(
        (item) => item.variantAssignmentId !== variantAssignmentId
      )

      const totalItems = newItems.length
      const totalQuantity = newItems.reduce(
        (sum, item) => sum + item.quantity,
        0
      )

      return {
        items: newItems,
        totalItems,
        totalQuantity,
        lastUpdated: new Date(),
        sessionId: prevCart.sessionId,
      }
    })
  }, [])

  const updateQuantity = React.useCallback(
    (variantAssignmentId: number, quantity: number) => {
      if (quantity <= 0) {
        removeFromCart(variantAssignmentId)
        return
      }

      setCart((prevCart) => {
        const newItems = prevCart.items.map((item) => {
          if (item.variantAssignmentId !== variantAssignmentId) {
            return item
          }

          const clampedQuantity = clampToAvailable(
            quantity,
            item.availableStock
          )

          return {
            ...item,
            quantity: clampedQuantity,
            addedAt: new Date(),
          }
        })

        const sanitizedItems = newItems.filter((item) => item.quantity > 0)

        const totalItems = sanitizedItems.length
        const totalQuantity = sanitizedItems.reduce(
          (sum, item) => sum + item.quantity,
          0
        )

        return {
          items: sanitizedItems,
          totalItems,
          totalQuantity,
          lastUpdated: new Date(),
          sessionId: prevCart.sessionId,
        }
      })
    },
    [removeFromCart]
  )

  const clearCart = React.useCallback(() => {
    setCart((prevCart) => ({
      items: [],
      totalItems: 0,
      totalQuantity: 0,
      lastUpdated: new Date(),
      sessionId: prevCart.sessionId,
    }))
  }, [])

  const getTotalItems = React.useCallback(
    () => cart.totalItems,
    [cart.totalItems]
  )

  const getTotalQuantity = React.useCallback(
    () => cart.totalQuantity,
    [cart.totalQuantity]
  )

  const cartItemsByVariantId = React.useMemo(() => {
    return new Map(
      cart.items.map((item) => [item.variantAssignmentId, item] as const)
    )
  }, [cart.items])

  const cartItemIds = React.useMemo(() => {
    return new Set(cart.items.map((item) => item.variantAssignmentId))
  }, [cart.items])

  const isInCart = React.useCallback(
    (variantAssignmentId: number) => cartItemIds.has(variantAssignmentId),
    [cartItemIds]
  )

  const getCartItem = React.useCallback(
    (variantAssignmentId: number) => cartItemsByVariantId.get(variantAssignmentId),
    [cartItemsByVariantId]
  )

  const value = React.useMemo(
    () => ({
      cart,
      addToCart,
      addManyToCart,
      addToCartFromScan,
      removeFromCart,
      updateQuantity,
      clearCart,
      getTotalItems,
      getTotalQuantity,
      isInCart,
      getCartItem,
    }),
    [
      cart,
      addToCart,
      addManyToCart,
      addToCartFromScan,
      removeFromCart,
      updateQuantity,
      clearCart,
      getTotalItems,
      getTotalQuantity,
      isInCart,
      getCartItem,
    ]
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useTransferCart() {
  const context = React.useContext(CartContext)
  if (context === undefined) {
    throw new Error(
      "useTransferCart must be used within a TransferCartProvider"
    )
  }
  return context
}
