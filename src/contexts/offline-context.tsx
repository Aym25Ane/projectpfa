"use client"

/**
 * Offline Context Provider
 *
 * Provides global offline state management for the POS system.
 * Manages sync status, pending operations, and data freshness.
 */
import * as React from "react"

import type { NetworkStatus } from "@/hooks/use-network-status"

import { posDb } from "@/lib/offline/pos-database"

import { useNetworkStatus } from "@/hooks/use-network-status"

// ==================== Types ====================

export type SyncStatus = "idle" | "syncing" | "success" | "error" | "partial"

export interface SyncProgress {
  current: number
  total: number
  stage: "products" | "variants" | "categories" | "customers" | "orders"
}

export interface OfflineStats {
  productsCount: number
  variantsCount: number
  categoriesCount: number
  customersCount: number
  pendingOrdersCount: number
  lastProductSync: number | null
  lastOrderSync: number | null
}

export interface OfflineContextValue {
  // Network status
  isOnline: boolean
  networkStatus: NetworkStatus

  // Sync state
  syncStatus: SyncStatus
  syncProgress: SyncProgress | null
  syncError: string | null
  lastSyncTime: number | null

  // Data stats
  stats: OfflineStats

  // Actions
  triggerSync: () => Promise<void>
  clearOfflineData: () => Promise<void>
  refreshStats: () => Promise<void>

  // Database ready state
  isDatabaseReady: boolean
}

// ==================== Context ====================

const OfflineContext = React.createContext<OfflineContextValue | null>(null)

// ==================== Provider ====================

interface OfflineProviderProps {
  children: React.ReactNode
  warehouseId: number
  onSyncComplete?: () => void
  onSyncError?: (error: string) => void
}

export function OfflineProvider({
  children,
  warehouseId,
  onSyncComplete,
  onSyncError,
}: OfflineProviderProps) {
  const networkStatus = useNetworkStatus()

  // State
  const [isDatabaseReady, setIsDatabaseReady] = React.useState(false)
  const [syncStatus, setSyncStatus] = React.useState<SyncStatus>("idle")
  const [syncProgress, setSyncProgress] = React.useState<SyncProgress | null>(
    null
  )
  const [syncError, setSyncError] = React.useState<string | null>(null)
  const [lastSyncTime, setLastSyncTime] = React.useState<number | null>(null)
  const [stats, setStats] = React.useState<OfflineStats>({
    productsCount: 0,
    variantsCount: 0,
    categoriesCount: 0,
    customersCount: 0,
    pendingOrdersCount: 0,
    lastProductSync: null,
    lastOrderSync: null,
  })

  // Sync in progress ref to prevent concurrent syncs
  const isSyncingRef = React.useRef(false)

  // Initialize database
  React.useEffect(() => {
    const initDb = async () => {
      try {
        await posDb.open()
        setIsDatabaseReady(true)

        // Load initial stats
        const dbStats = await posDb.getStats()
        const productSyncTime = await posDb.getLastSyncTime("products")
        const orderSyncTime = await posDb.getLastSyncTime("orders")

        setStats({
          productsCount: dbStats.products,
          variantsCount: dbStats.variants,
          categoriesCount: dbStats.categories,
          customersCount: dbStats.customers,
          pendingOrdersCount: dbStats.pendingOrders,
          lastProductSync: productSyncTime || null,
          lastOrderSync: orderSyncTime || null,
        })

        setLastSyncTime(productSyncTime || null)
      } catch (error) {
        console.error("Failed to initialize offline database:", error)
      }
    }

    initDb()
  }, [])

  // Refresh stats function
  const refreshStats = React.useCallback(async () => {
    if (!isDatabaseReady) return

    try {
      const dbStats = await posDb.getStats()
      const productSyncTime = await posDb.getLastSyncTime("products")
      const orderSyncTime = await posDb.getLastSyncTime("orders")

      setStats({
        productsCount: dbStats.products,
        variantsCount: dbStats.variants,
        categoriesCount: dbStats.categories,
        customersCount: dbStats.customers,
        pendingOrdersCount: dbStats.pendingOrders,
        lastProductSync: productSyncTime || null,
        lastOrderSync: orderSyncTime || null,
      })
    } catch (error) {
      console.error("Failed to refresh stats:", error)
    }
  }, [isDatabaseReady])

  // Trigger sync function - this will be implemented with actual sync service
  const triggerSync = React.useCallback(async () => {
    if (isSyncingRef.current || !networkStatus.isOnline || !isDatabaseReady) {
      return
    }

    isSyncingRef.current = true
    setSyncStatus("syncing")
    setSyncError(null)

    try {
      // Import sync service dynamically to avoid circular dependencies
      const { syncService } = await import("@/lib/offline/sync-service")

      // Sync products and variants
      setSyncProgress({ current: 0, total: 100, stage: "products" })
      await syncService.syncProducts(warehouseId, (progress) => {
        setSyncProgress({
          current: progress,
          total: 100,
          stage: "products",
        })
      })

      // Sync categories
      setSyncProgress({ current: 0, total: 100, stage: "categories" })
      await syncService.syncCategories()

      // Sync pending orders (upload to server)
      setSyncProgress({ current: 0, total: 100, stage: "orders" })
      const orderResults = await syncService.syncPendingOrders()

      // Update sync time
      const now = Date.now()
      await posDb.setLastSyncTime("products")
      setLastSyncTime(now)

      // Refresh stats
      await refreshStats()

      // Determine final status
      if (orderResults.failed > 0) {
        setSyncStatus("partial")
        setSyncError(`${orderResults.failed} orders failed to sync`)
      } else {
        setSyncStatus("success")
      }

      onSyncComplete?.()
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown sync error"
      setSyncStatus("error")
      setSyncError(errorMessage)
      onSyncError?.(errorMessage)
    } finally {
      isSyncingRef.current = false
      setSyncProgress(null)
    }
  }, [
    networkStatus.isOnline,
    isDatabaseReady,
    warehouseId,
    refreshStats,
    onSyncComplete,
    onSyncError,
  ])

  // Auto-sync when coming online
  React.useEffect(() => {
    if (networkStatus.isOnline && isDatabaseReady && syncStatus === "idle") {
      // Check if we have pending orders to sync
      posDb.getPendingOrdersToSync().then((pendingOrders) => {
        if (pendingOrders.length > 0) {
          triggerSync()
        }
      })
    }
  }, [networkStatus.isOnline, isDatabaseReady, syncStatus, triggerSync])

  // Clear offline data function
  const clearOfflineData = React.useCallback(async () => {
    if (!isDatabaseReady) return

    try {
      await posDb.clearAllData()
      await refreshStats()
      setLastSyncTime(null)
    } catch (error) {
      console.error("Failed to clear offline data:", error)
    }
  }, [isDatabaseReady, refreshStats])

  // Context value
  const value: OfflineContextValue = React.useMemo(
    () => ({
      isOnline: networkStatus.isOnline,
      networkStatus,
      syncStatus,
      syncProgress,
      syncError,
      lastSyncTime,
      stats,
      triggerSync,
      clearOfflineData,
      refreshStats,
      isDatabaseReady,
    }),
    [
      networkStatus,
      syncStatus,
      syncProgress,
      syncError,
      lastSyncTime,
      stats,
      triggerSync,
      clearOfflineData,
      refreshStats,
      isDatabaseReady,
    ]
  )

  return (
    <OfflineContext.Provider value={value}>{children}</OfflineContext.Provider>
  )
}

// ==================== Hook ====================

export function useOffline(): OfflineContextValue {
  const context = React.useContext(OfflineContext)

  if (!context) {
    throw new Error("useOffline must be used within an OfflineProvider")
  }

  return context
}

export function useOfflineOptional(): OfflineContextValue | null {
  return React.useContext(OfflineContext)
}

/**
 * Hook to check if we're in offline mode (no network or has pending unsynced data)
 */
export function useOfflineMode(): {
  isOfflineMode: boolean
  hasPendingData: boolean
} {
  const { isOnline, stats } = useOffline()

  return {
    isOfflineMode: !isOnline,
    hasPendingData: stats.pendingOrdersCount > 0,
  }
}
