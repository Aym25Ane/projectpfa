/**
 * POS Sync Service
 *
 * Coordinates synchronization between IndexedDB and the server using server actions.
 * This is a singleton service that handles all sync operations.
 */

import type { PendingOrder } from "./pos-database"

import { posDb } from "./pos-database"

// ==================== Types ====================

export interface SyncResult {
  success: boolean
  synced: number
  failed: number
  errors: string[]
}

export interface OrderSyncResult {
  localId: string
  success: boolean
  serverId?: number
  orderNumber?: string
  error?: string
}

type ProgressCallback = (progress: number) => void

// ==================== Sync Service Class ====================

class POSSyncService {
  private static instance: POSSyncService
  private isSyncing = false

  private constructor() {}

  static getInstance(): POSSyncService {
    if (!POSSyncService.instance) {
      POSSyncService.instance = new POSSyncService()
    }
    return POSSyncService.instance
  }

  // ==================== Product Sync ====================

  /**
   * Sync products and variants from server to IndexedDB
   */
  async syncProducts(
    warehouseId: number,
    onProgress?: ProgressCallback
  ): Promise<SyncResult> {
    const errors: string[] = []

    try {
      onProgress?.(0)

      // Import server action dynamically to avoid bundling issues
      const { syncProductsForWarehouse } = await import(
        "@/app/[lang]/(dashboard-layout)/dashboards/warehouse/pos/_lib/sync-actions"
      )

      // Get last sync time for incremental sync
      const lastSyncTime = await posDb.getLastSyncTime("products")

      onProgress?.(10)

      // Fetch data from server
      const result = await syncProductsForWarehouse(
        warehouseId,
        lastSyncTime || undefined
      )

      if (!result.success || !result.data) {
        return {
          success: false,
          synced: 0,
          failed: 0,
          errors: [result.error || "Failed to fetch products"],
        }
      }

      onProgress?.(50)

      // Clear existing data if this is a full sync (no lastSyncTime)
      if (!lastSyncTime) {
        await posDb.products.clear()
        await posDb.variants.clear()
      }

      onProgress?.(60)

      // Bulk insert products
      await posDb.products.bulkPut(result.data.products)

      onProgress?.(80)

      // Bulk insert variants
      await posDb.variants.bulkPut(result.data.variants)

      // Update sync timestamp
      await posDb.setLastSyncTime("products")

      onProgress?.(100)

      return {
        success: true,
        synced: result.data.totalProducts + result.data.totalVariants,
        failed: 0,
        errors: [],
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Unknown error during product sync"
      errors.push(errorMessage)
      console.error("Product sync error:", error)

      return {
        success: false,
        synced: 0,
        failed: 1,
        errors,
      }
    }
  }

  // ==================== Category Sync ====================

  /**
   * Sync categories from server to IndexedDB
   */
  async syncCategories(): Promise<SyncResult> {
    const errors: string[] = []

    try {
      const { syncCategories: syncCategoriesAction } = await import(
        "@/app/[lang]/(dashboard-layout)/dashboards/warehouse/pos/_lib/sync-actions"
      )

      const result = await syncCategoriesAction()

      if (!result.success || !result.data) {
        return {
          success: false,
          synced: 0,
          failed: 0,
          errors: [result.error || "Failed to fetch categories"],
        }
      }

      // Replace all categories
      await posDb.categories.clear()
      await posDb.categories.bulkPut(result.data)

      return {
        success: true,
        synced: result.data.length,
        failed: 0,
        errors: [],
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Unknown error during category sync"
      errors.push(errorMessage)
      console.error("Category sync error:", error)

      return {
        success: false,
        synced: 0,
        failed: 1,
        errors,
      }
    }
  }

  // ==================== Customer Sync ====================

  /**
   * Sync recent customers from server to IndexedDB
   */
  async syncCustomers(limit: number = 100): Promise<SyncResult> {
    const errors: string[] = []

    try {
      const { syncRecentCustomers } = await import(
        "@/app/[lang]/(dashboard-layout)/dashboards/warehouse/pos/_lib/sync-actions"
      )

      const result = await syncRecentCustomers(limit)

      if (!result.success || !result.data) {
        return {
          success: false,
          synced: 0,
          failed: 0,
          errors: [result.error || "Failed to fetch customers"],
        }
      }

      // Merge customers (don't clear - we might have offline-created ones)
      await posDb.customers.bulkPut(result.data)

      return {
        success: true,
        synced: result.data.length,
        failed: 0,
        errors: [],
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Unknown error during customer sync"
      errors.push(errorMessage)
      console.error("Customer sync error:", error)

      return {
        success: false,
        synced: 0,
        failed: 1,
        errors,
      }
    }
  }

  // ==================== Order Sync ====================

  /**
   * Sync all pending offline orders to the server
   */
  async syncPendingOrders(): Promise<{
    success: boolean
    synced: number
    failed: number
    results: OrderSyncResult[]
  }> {
    const results: OrderSyncResult[] = []
    let synced = 0
    let failed = 0

    try {
      // Get all pending orders
      const pendingOrders = await posDb.getPendingOrdersToSync()

      if (pendingOrders.length === 0) {
        return { success: true, synced: 0, failed: 0, results: [] }
      }

      const { syncOfflineOrder } = await import(
        "@/app/[lang]/(dashboard-layout)/dashboards/warehouse/pos/_lib/sync-actions"
      )

      // Process each order
      for (const order of pendingOrders) {
        // Mark as syncing
        await posDb.pendingOrders.update(order.localId, { status: "syncing" })

        try {
          const result = await syncOfflineOrder(order)

          if (result.success && result.orderId) {
            // Mark as synced
            await posDb.markOrderSynced(order.localId, result.orderId)
            synced++
            results.push({
              localId: order.localId,
              success: true,
              serverId: result.orderId,
              orderNumber: result.orderNumber,
            })
          } else {
            // Mark as failed
            await posDb.markOrderFailed(
              order.localId,
              result.error || "Unknown error"
            )
            failed++
            results.push({
              localId: order.localId,
              success: false,
              error: result.error,
            })
          }
        } catch (error) {
          const errorMessage =
            error instanceof Error ? error.message : "Unknown error"
          await posDb.markOrderFailed(order.localId, errorMessage)
          failed++
          results.push({
            localId: order.localId,
            success: false,
            error: errorMessage,
          })
        }

        // Small delay between orders to avoid overwhelming the server
        await new Promise((resolve) => setTimeout(resolve, 100))
      }

      // Update sync timestamp
      await posDb.setLastSyncTime("orders")

      return {
        success: failed === 0,
        synced,
        failed,
        results,
      }
    } catch (error) {
      console.error("Order sync error:", error)
      return {
        success: false,
        synced,
        failed: failed + 1,
        results,
      }
    }
  }

  /**
   * Sync a single pending order
   */
  async syncSingleOrder(localId: string): Promise<OrderSyncResult> {
    try {
      const order = await posDb.pendingOrders.get(localId)

      if (!order) {
        return { localId, success: false, error: "Order not found" }
      }

      await posDb.pendingOrders.update(localId, { status: "syncing" })

      const { syncOfflineOrder } = await import(
        "@/app/[lang]/(dashboard-layout)/dashboards/warehouse/pos/_lib/sync-actions"
      )

      const result = await syncOfflineOrder(order)

      if (result.success && result.orderId) {
        await posDb.markOrderSynced(localId, result.orderId)
        return {
          localId,
          success: true,
          serverId: result.orderId,
          orderNumber: result.orderNumber,
        }
      } else {
        await posDb.markOrderFailed(localId, result.error || "Unknown error")
        return {
          localId,
          success: false,
          error: result.error,
        }
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error"
      await posDb.markOrderFailed(localId, errorMessage)
      return {
        localId,
        success: false,
        error: errorMessage,
      }
    }
  }

  // ==================== Full Sync ====================

  /**
   * Perform a full sync of all data
   */
  async fullSync(
    warehouseId: number,
    onProgress?: (stage: string, progress: number) => void
  ): Promise<{
    success: boolean
    results: {
      products: SyncResult
      categories: SyncResult
      customers: SyncResult
      orders: { success: boolean; synced: number; failed: number }
    }
  }> {
    if (this.isSyncing) {
      return {
        success: false,
        results: {
          products: {
            success: false,
            synced: 0,
            failed: 0,
            errors: ["Sync already in progress"],
          },
          categories: { success: false, synced: 0, failed: 0, errors: [] },
          customers: { success: false, synced: 0, failed: 0, errors: [] },
          orders: { success: false, synced: 0, failed: 0 },
        },
      }
    }

    this.isSyncing = true

    try {
      // Sync products
      onProgress?.("products", 0)
      const productsResult = await this.syncProducts(warehouseId, (p) =>
        onProgress?.("products", p)
      )

      // Sync categories
      onProgress?.("categories", 0)
      const categoriesResult = await this.syncCategories()
      onProgress?.("categories", 100)

      // Sync customers
      onProgress?.("customers", 0)
      const customersResult = await this.syncCustomers()
      onProgress?.("customers", 100)

      // Sync pending orders to server
      onProgress?.("orders", 0)
      const ordersResult = await this.syncPendingOrders()
      onProgress?.("orders", 100)

      const success =
        productsResult.success &&
        categoriesResult.success &&
        customersResult.success &&
        ordersResult.success

      return {
        success,
        results: {
          products: productsResult,
          categories: categoriesResult,
          customers: customersResult,
          orders: ordersResult,
        },
      }
    } finally {
      this.isSyncing = false
    }
  }

  // ==================== Offline Order Creation ====================

  /**
   * Create an order locally (for offline use)
   */
  async createOfflineOrder(
    order: Omit<
      PendingOrder,
      | "localId"
      | "status"
      | "syncAttempts"
      | "lastSyncAttempt"
      | "syncedOrderId"
      | "error"
    >
  ): Promise<string> {
    const localId = crypto.randomUUID()

    const pendingOrder: PendingOrder = {
      ...order,
      localId,
      status: "pending",
      syncAttempts: 0,
      lastSyncAttempt: null,
      syncedOrderId: null,
      error: null,
    }

    // Save to IndexedDB
    await posDb.pendingOrders.add(pendingOrder)

    // Deduct stock locally for each item
    for (const item of order.items) {
      if (item.variantAssignmentId) {
        await posDb.deductStock(
          item.variantAssignmentId,
          order.warehouseId,
          item.quantity,
          localId
        )
      }
    }

    return localId
  }

  // ==================== Utilities ====================

  /**
   * Check if sync is in progress
   */
  isSyncInProgress(): boolean {
    return this.isSyncing
  }

  /**
   * Get pending orders count
   */
  async getPendingOrdersCount(): Promise<number> {
    return posDb.pendingOrders
      .where("status")
      .anyOf(["pending", "failed"])
      .count()
  }

  /**
   * Get failed orders
   */
  async getFailedOrders(): Promise<PendingOrder[]> {
    return posDb.pendingOrders.where("status").equals("failed").toArray()
  }

  /**
   * Retry a failed order
   */
  async retryFailedOrder(localId: string): Promise<OrderSyncResult> {
    // Reset status to pending
    await posDb.pendingOrders.update(localId, {
      status: "pending",
      error: null,
    })
    return this.syncSingleOrder(localId)
  }

  /**
   * Delete a failed order (abandon)
   */
  async deleteFailedOrder(localId: string): Promise<void> {
    // TODO: Consider restoring stock if needed
    await posDb.pendingOrders.delete(localId)
  }
}

// ==================== Export Singleton ====================

export const syncService = POSSyncService.getInstance()
