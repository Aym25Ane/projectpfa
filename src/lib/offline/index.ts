/**
 * Offline Module Exports
 *
 * Central export point for all offline-related functionality
 */

// Database
export {
  posDb,
  POSOfflineDatabase,
  generateLocalId,
  isDatabaseReady,
} from "./pos-database"

// Sync Service
export { syncService } from "./sync-service"

// Types
export type {
  OfflineProduct,
  OfflineVariant,
  OfflineCategory,
  OfflineCustomer,
  PendingOrder,
  PendingOrderItem,
  SyncMeta,
  OfflineStockUpdate,
} from "./pos-database"

export type { SyncResult, OrderSyncResult } from "./sync-service"
