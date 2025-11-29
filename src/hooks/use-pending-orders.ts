"use client"

/**
 * Pending Orders Hook
 *
 * Manages offline pending orders with real-time updates from IndexedDB.
 */
import * as React from "react"
import { useLiveQuery } from "dexie-react-hooks"

import type { PendingOrder, PendingOrderItem } from "@/lib/offline/pos-database"

import { generateLocalId, posDb } from "@/lib/offline/pos-database"
import { syncService } from "@/lib/offline/sync-service"

// ==================== Types ====================

export interface CreateOfflineOrderInput {
  warehouseId: number
  customerId?: number | null
  customerName: string
  customerPhone: string
  customerCity: string
  items: PendingOrderItem[]
  subtotal: number
  deliveryFee: number
  total: number
  paymentMethod: "CASH" | "CARD" | "BANK_TRANSFER" | "COD"
  notes?: string | null
}

// ==================== Hook: usePendingOrders ====================

interface UsePendingOrdersReturn {
  pendingOrders: PendingOrder[]
  pendingCount: number
  failedCount: number
  syncedCount: number
  isLoading: boolean
  createOrder: (input: CreateOfflineOrderInput) => Promise<string>
  retryOrder: (localId: string) => Promise<boolean>
  deleteOrder: (localId: string) => Promise<void>
  syncAllPending: () => Promise<void>
}

export function usePendingOrders(): UsePendingOrdersReturn {
  // Live query for all pending orders
  const pendingOrders = useLiveQuery(
    () => posDb.pendingOrders.orderBy("createdAt").reverse().toArray(),
    [],
    []
  )

  // Counts by status
  const pendingCount = useLiveQuery(
    () => posDb.pendingOrders.where("status").equals("pending").count(),
    [],
    0
  )

  const failedCount = useLiveQuery(
    () => posDb.pendingOrders.where("status").equals("failed").count(),
    [],
    0
  )

  const syncedCount = useLiveQuery(
    () => posDb.pendingOrders.where("status").equals("synced").count(),
    [],
    0
  )

  // Create a new offline order
  const createOrder = React.useCallback(
    async (input: CreateOfflineOrderInput): Promise<string> => {
      const localId = generateLocalId()

      const pendingOrder: PendingOrder = {
        localId,
        warehouseId: input.warehouseId,
        customerId: input.customerId ?? null,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        customerCity: input.customerCity,
        items: input.items,
        subtotal: input.subtotal,
        deliveryFee: input.deliveryFee,
        total: input.total,
        paymentMethod: input.paymentMethod,
        notes: input.notes ?? null,
        createdAt: Date.now(),
        status: "pending",
        syncAttempts: 0,
        lastSyncAttempt: null,
        syncedOrderId: null,
        error: null,
      }

      // Save to IndexedDB
      await posDb.pendingOrders.add(pendingOrder)

      // Deduct local stock for each item
      for (const item of input.items) {
        if (item.variantAssignmentId) {
          await posDb.deductStock(
            item.variantAssignmentId,
            input.warehouseId,
            item.quantity,
            localId
          )
        }
      }

      return localId
    },
    []
  )

  // Retry a failed order
  const retryOrder = React.useCallback(
    async (localId: string): Promise<boolean> => {
      const result = await syncService.retryFailedOrder(localId)
      return result.success
    },
    []
  )

  // Delete an order
  const deleteOrder = React.useCallback(
    async (localId: string): Promise<void> => {
      await posDb.pendingOrders.delete(localId)
    },
    []
  )

  // Sync all pending orders
  const syncAllPending = React.useCallback(async (): Promise<void> => {
    await syncService.syncPendingOrders()
  }, [])

  return {
    pendingOrders: pendingOrders ?? [],
    pendingCount: pendingCount ?? 0,
    failedCount: failedCount ?? 0,
    syncedCount: syncedCount ?? 0,
    isLoading: pendingOrders === undefined,
    createOrder,
    retryOrder,
    deleteOrder,
    syncAllPending,
  }
}

// ==================== Hook: usePendingOrder ====================

/**
 * Get a single pending order by local ID
 */
export function usePendingOrder(localId: string | null) {
  const order = useLiveQuery(
    async () => {
      if (!localId) return null
      return posDb.pendingOrders.get(localId)
    },
    [localId],
    null
  )

  return {
    order,
    isLoading: order === undefined,
  }
}

// ==================== Hook: useRecentSyncedOrders ====================

/**
 * Get recently synced orders for display
 */
export function useRecentSyncedOrders(limit: number = 10) {
  const orders = useLiveQuery(
    () =>
      posDb.pendingOrders
        .where("status")
        .equals("synced")
        .reverse()
        .limit(limit)
        .toArray(),
    [limit],
    []
  )

  return {
    orders: orders ?? [],
    isLoading: orders === undefined,
  }
}
