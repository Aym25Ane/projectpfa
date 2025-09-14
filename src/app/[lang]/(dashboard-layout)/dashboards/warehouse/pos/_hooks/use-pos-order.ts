"use client"

import * as React from "react"
import { toast } from "@/hooks/use-toast"
import { createPOSOrder } from "../_lib/actions"
import type { CreatePOSOrderData, POSOrderWithDetails } from "../types"

export function usePOSOrder() {
  const [isCreating, setIsCreating] = React.useState(false)
  const [createdOrder, setCreatedOrder] = React.useState<POSOrderWithDetails | null>(null)

  const createOrder = React.useCallback(async (orderData: CreatePOSOrderData) => {
    setIsCreating(true)
    
    try {
      const result = await createPOSOrder(orderData)
      
      if (result.success && result.data) {
        setCreatedOrder(result.data)
        toast({
          title: "Order created successfully",
          description: `Order #${result.data.orderNumber} has been created`,
        })
        return { success: true, order: result.data }
      } else {
        toast({
          title: "Failed to create order",
          description: result.error || "An unexpected error occurred",
          variant: "destructive",
        })
        return { success: false, error: result.error }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Failed to create order"
      toast({
        title: "Order creation failed",
        description: errorMessage,
        variant: "destructive",
      })
      return { success: false, error: errorMessage }
    } finally {
      setIsCreating(false)
    }
  }, [])

  const resetOrder = React.useCallback(() => {
    setCreatedOrder(null)
  }, [])

  return {
    createOrder,
    isCreating,
    createdOrder,
    resetOrder
  }
}
