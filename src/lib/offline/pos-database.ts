/**
 * POS Offline Database Schema using Dexie (IndexedDB wrapper)
 *
 * This module defines the local database structure for offline POS operations.
 * Data is synced with the server when online and used locally when offline.
 */

import Dexie from "dexie"

import type { Table } from "dexie"

// ==================== Type Definitions ====================

/**
 * Offline Product - Cached product data for offline browsing
 */
export interface OfflineProduct {
  id: number
  name: string
  code: string
  categoryId: number
  categoryName: string
  sellingPrice: number
  posPrice: number
  wareHousePrice: number
  images: string[]
  description: string | null
  variantType: "COLOR_SIZE" | "CUSTOM" | "NONE"
  status: "DRAFT" | "AVAILABLE" | "SOLD_OUT"
  lastSynced: number // Unix timestamp
}

/**
 * Offline Variant - Product variant assignments with stock info
 */
export interface OfflineVariant {
  assignmentId: number
  productId: number
  variantId: number
  variantSku: string
  colorId: number | null
  colorName: string | null
  colorHex: string | null
  sizeId: number | null
  sizeName: string | null
  customTypeId: number | null
  customTypeName: string | null
  customValue: string | null
  warehouseId: number
  warehouseStock: number
  barcodes: string[]
  lastSynced: number
}

/**
 * Offline Category - Product categories for filtering
 */
export interface OfflineCategory {
  id: number
  name: string
  slug: string
  lastSynced: number
}

/**
 * Offline Customer - Cached customer data for quick lookup
 */
export interface OfflineCustomer {
  id: number
  fullName: string | null
  phone: string
  lastSynced: number
}

/**
 * Pending Order - Orders created offline waiting to sync
 */
export interface PendingOrder {
  localId: string // UUID for local identification
  warehouseId: number
  customerId: number | null
  customerName: string
  customerPhone: string
  customerCity: string
  items: PendingOrderItem[]
  subtotal: number
  deliveryFee: number
  total: number
  paymentMethod: "CASH" | "CARD" | "BANK_TRANSFER" | "COD"
  notes: string | null
  createdAt: number // Unix timestamp
  status: "pending" | "syncing" | "synced" | "failed"
  syncAttempts: number
  lastSyncAttempt: number | null
  syncedOrderId: number | null // Server order ID after sync
  error: string | null
}

export interface PendingOrderItem {
  productId: number
  productName: string
  variantAssignmentId: number | null
  variantSku: string | null
  variantDetails: string | null
  quantity: number
  unitPrice: number
  total: number
}

/**
 * Sync Metadata - Track sync state and timestamps
 */
export interface SyncMeta {
  key: string
  value: string | number | boolean
  updatedAt: number
}

/**
 * Offline Stock Update - Track stock changes made offline
 */
export interface OfflineStockUpdate {
  id?: number
  variantAssignmentId: number
  warehouseId: number
  quantityChange: number // Negative for deductions
  reason: "order" | "manual"
  referenceId: string // localId of pending order or manual reference
  createdAt: number
  synced: boolean
}

// ==================== Database Class ====================

export class POSOfflineDatabase extends Dexie {
  products!: Table<OfflineProduct, number>
  variants!: Table<OfflineVariant, number>
  categories!: Table<OfflineCategory, number>
  customers!: Table<OfflineCustomer, number>
  pendingOrders!: Table<PendingOrder, string>
  syncMeta!: Table<SyncMeta, string>
  stockUpdates!: Table<OfflineStockUpdate, number>

  constructor() {
    super("POSOfflineDB")

    // Define schema with indexes
    this.version(1).stores({
      // Products indexed by id, code, categoryId, status for filtering
      products: "id, code, categoryId, status, name",

      // Variants indexed by assignmentId, productId, warehouseId for lookups
      // Barcodes are indexed as a multi-entry for barcode scanning
      variants: "assignmentId, productId, warehouseId, *barcodes, variantSku",

      // Categories indexed by id and slug
      categories: "id, slug, name",

      // Customers indexed by id and phone for quick lookup
      customers: "id, phone, fullName",

      // Pending orders indexed by localId and status for queue management
      pendingOrders: "localId, status, createdAt",

      // Sync metadata indexed by key
      syncMeta: "key",

      // Stock updates indexed by auto-increment id and synced status
      stockUpdates: "++id, variantAssignmentId, warehouseId, synced",
    })
  }

  // ==================== Helper Methods ====================

  /**
   * Get a sync metadata value
   */
  async getSyncMeta(key: string): Promise<string | number | boolean | null> {
    const meta = await this.syncMeta.get(key)
    return meta?.value ?? null
  }

  /**
   * Set a sync metadata value
   */
  async setSyncMeta(
    key: string,
    value: string | number | boolean
  ): Promise<void> {
    await this.syncMeta.put({
      key,
      value,
      updatedAt: Date.now(),
    })
  }

  /**
   * Get last sync timestamp for a specific data type
   */
  async getLastSyncTime(dataType: string): Promise<number> {
    const meta = await this.syncMeta.get(`lastSync_${dataType}`)
    return (meta?.value as number) ?? 0
  }

  /**
   * Set last sync timestamp for a specific data type
   */
  async setLastSyncTime(dataType: string): Promise<void> {
    await this.setSyncMeta(`lastSync_${dataType}`, Date.now())
  }

  /**
   * Clear all data and reset sync state
   */
  async clearAllData(): Promise<void> {
    await this.transaction(
      "rw",
      [
        this.products,
        this.variants,
        this.categories,
        this.customers,
        this.syncMeta,
        this.stockUpdates,
      ],
      async () => {
        await this.products.clear()
        await this.variants.clear()
        await this.categories.clear()
        await this.customers.clear()
        await this.syncMeta.clear()
        await this.stockUpdates.clear()
        // Note: We don't clear pendingOrders to avoid losing unsynced orders
      }
    )
  }

  /**
   * Get database statistics for debugging
   */
  async getStats(): Promise<{
    products: number
    variants: number
    categories: number
    customers: number
    pendingOrders: number
    stockUpdates: number
  }> {
    return {
      products: await this.products.count(),
      variants: await this.variants.count(),
      categories: await this.categories.count(),
      customers: await this.customers.count(),
      pendingOrders: await this.pendingOrders.count(),
      stockUpdates: await this.stockUpdates.where("synced").equals(0).count(),
    }
  }

  /**
   * Search products by name or code
   */
  async searchProducts(query: string): Promise<OfflineProduct[]> {
    const lowerQuery = query.toLowerCase()
    return this.products
      .filter(
        (product) =>
          product.name.toLowerCase().includes(lowerQuery) ||
          product.code.toLowerCase().includes(lowerQuery)
      )
      .toArray()
  }

  /**
   * Get products by category
   */
  async getProductsByCategory(categoryId: number): Promise<OfflineProduct[]> {
    return this.products.where("categoryId").equals(categoryId).toArray()
  }

  /**
   * Find variant by barcode
   */
  async findVariantByBarcode(barcode: string): Promise<OfflineVariant | null> {
    const variant = await this.variants
      .where("barcodes")
      .equals(barcode)
      .first()
    return variant ?? null
  }

  /**
   * Get all variants for a product in a specific warehouse
   */
  async getProductVariants(
    productId: number,
    warehouseId: number
  ): Promise<OfflineVariant[]> {
    return this.variants
      .where("[productId+warehouseId]")
      .equals([productId, warehouseId])
      .toArray()
  }

  /**
   * Update local stock after an offline order
   */
  async deductStock(
    variantAssignmentId: number,
    warehouseId: number,
    quantity: number,
    orderLocalId: string
  ): Promise<void> {
    await this.transaction(
      "rw",
      [this.variants, this.stockUpdates],
      async () => {
        // Update variant stock
        const variant = await this.variants.get(variantAssignmentId)
        if (variant) {
          await this.variants.update(variantAssignmentId, {
            warehouseStock: Math.max(0, variant.warehouseStock - quantity),
          })
        }

        // Record stock update for sync
        await this.stockUpdates.add({
          variantAssignmentId,
          warehouseId,
          quantityChange: -quantity,
          reason: "order",
          referenceId: orderLocalId,
          createdAt: Date.now(),
          synced: false,
        })
      }
    )
  }

  /**
   * Get pending orders that need to be synced
   */
  async getPendingOrdersToSync(): Promise<PendingOrder[]> {
    return this.pendingOrders
      .where("status")
      .anyOf(["pending", "failed"])
      .toArray()
  }

  /**
   * Mark an order as synced
   */
  async markOrderSynced(localId: string, serverOrderId: number): Promise<void> {
    await this.pendingOrders.update(localId, {
      status: "synced",
      syncedOrderId: serverOrderId,
      error: null,
    })
  }

  /**
   * Mark an order sync as failed
   */
  async markOrderFailed(localId: string, error: string): Promise<void> {
    const order = await this.pendingOrders.get(localId)
    if (order) {
      await this.pendingOrders.update(localId, {
        status: "failed",
        syncAttempts: order.syncAttempts + 1,
        lastSyncAttempt: Date.now(),
        error,
      })
    }
  }
}

// ==================== Singleton Instance ====================

export const posDb = new POSOfflineDatabase()

// ==================== Utility Functions ====================

/**
 * Generate a UUID for local order identification
 */
export function generateLocalId(): string {
  return crypto.randomUUID()
}

/**
 * Check if the database is ready
 */
export async function isDatabaseReady(): Promise<boolean> {
  try {
    await posDb.open()
    return true
  } catch {
    return false
  }
}
