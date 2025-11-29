"use client"

import * as React from "react"

import type { PendingOrderItem } from "@/lib/offline/pos-database"
import type { CreatePOSOrderData, POSOrderWithDetails } from "../types"

import { usePendingOrders } from "@/hooks/use-pending-orders"
import { toast } from "@/hooks/use-toast"
import { useOffline } from "@/contexts/offline-context"
import { createPOSOrder } from "../_lib/actions"

interface OfflineOrderResult {
  success: boolean
  isOffline: true
  localId: string
  orderNumber: string
}

interface OnlineOrderResult {
  success: boolean
  isOffline: false
  order?: POSOrderWithDetails
  error?: string
}

type OrderResult = OfflineOrderResult | OnlineOrderResult

export function usePOSOrder(warehouseId?: number) {
  const { isOnline, isDatabaseReady } = useOffline()
  const { createOrder: createOfflineOrder } = usePendingOrders()

  const [isCreating, setIsCreating] = React.useState(false)
  const [createdOrder, setCreatedOrder] =
    React.useState<POSOrderWithDetails | null>(null)
  const [offlineOrderId, setOfflineOrderId] = React.useState<string | null>(
    null
  )

  // Helper function to save order offline
  const saveOrderOffline = React.useCallback(
    async (
      orderData: CreatePOSOrderData,
      wId: number
    ): Promise<OfflineOrderResult> => {
      // Convert order items to pending order format
      const pendingItems: PendingOrderItem[] = orderData.items.map((item) => ({
        productId: 0, // Will be resolved from variant assignment
        productName: "Product", // Will be updated from cart data
        variantAssignmentId: item.productVariantAssignmentId,
        variantSku: null,
        variantDetails: null,
        quantity: item.quantity,
        unitPrice: item.price,
        total: item.price * item.quantity,
      }))

      // Map payment method to offline format
      const paymentMethodMap: Record<
        string,
        "CASH" | "CARD" | "BANK_TRANSFER" | "COD"
      > = {
        CASH_ON_DELIVERY: "CASH",
        CASH: "CASH",
        CREDIT_CARD: "CARD",
        DEBIT_CARD: "CARD",
        BANK_TRANSFER: "BANK_TRANSFER",
        MOBILE_PAYMENT: "CARD",
        CHEQUE: "BANK_TRANSFER",
      }

      const localId = await createOfflineOrder({
        warehouseId: wId,
        customerId: orderData.customer.id || null,
        customerName: orderData.customer.name || "Walk-in Customer",
        customerPhone: orderData.customer.phone,
        customerCity: orderData.address || "",
        items: pendingItems,
        subtotal: pendingItems.reduce((sum, item) => sum + item.total, 0),
        deliveryFee: 0,
        total: pendingItems.reduce((sum, item) => sum + item.total, 0),
        paymentMethod: paymentMethodMap[orderData.paymentMethod] || "CASH",
        notes: orderData.notes,
      })

      const offlineOrderNumber = `OFFLINE-${localId.slice(0, 8).toUpperCase()}`
      setOfflineOrderId(localId)
      setCreatedOrder(null)

      toast({
        title: "Order saved offline",
        description: `Order ${offlineOrderNumber} will sync when online`,
      })

      return {
        success: true,
        isOffline: true,
        localId,
        orderNumber: offlineOrderNumber,
      }
    },
    [createOfflineOrder]
  )

  const createOrder = React.useCallback(
    async (orderData: CreatePOSOrderData): Promise<OrderResult> => {
      setIsCreating(true)

      try {
        // If online, try to create order on server
        if (isOnline) {
          const result = await createPOSOrder(orderData)

          if (result.success && result.data) {
            setCreatedOrder(result.data)
            setOfflineOrderId(null)
            toast({
              title: "Order created successfully",
              description: `Order #${result.data.orderNumber} has been created`,
            })
            return { success: true, isOffline: false, order: result.data }
          } else {
            // Server failed, but we might still be "online" - try offline fallback
            console.warn("Server order creation failed:", result.error)

            // If server fails and we have offline capability, save offline
            if (isDatabaseReady && warehouseId) {
              return await saveOrderOffline(orderData, warehouseId)
            }

            toast({
              title: "Failed to create order",
              description: result.error || "An unexpected error occurred",
              variant: "destructive",
            })
            return { success: false, isOffline: false, error: result.error }
          }
        }

        // Offline mode - save locally
        if (isDatabaseReady && warehouseId) {
          return await saveOrderOffline(orderData, warehouseId)
        }

        // No offline support available
        toast({
          title: "Cannot create order",
          description: "You are offline and offline mode is not available",
          variant: "destructive",
        })
        return {
          success: false,
          isOffline: false,
          error: "Offline mode not available",
        }
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : "Failed to create order"

        // On network error, try offline fallback
        if (isDatabaseReady && warehouseId) {
          console.warn("Network error, falling back to offline:", errorMessage)
          return await saveOrderOffline(orderData, warehouseId)
        }

        toast({
          title: "Order creation failed",
          description: errorMessage,
          variant: "destructive",
        })
        return { success: false, isOffline: false, error: errorMessage }
      } finally {
        setIsCreating(false)
      }
    },
    [isOnline, isDatabaseReady, warehouseId, saveOrderOffline]
  )

  const resetOrder = React.useCallback(() => {
    setCreatedOrder(null)
    setOfflineOrderId(null)
  }, [])

  return {
    createOrder,
    isCreating,
    createdOrder,
    offlineOrderId,
    resetOrder,
    isOfflineMode: !isOnline,
  }
}
