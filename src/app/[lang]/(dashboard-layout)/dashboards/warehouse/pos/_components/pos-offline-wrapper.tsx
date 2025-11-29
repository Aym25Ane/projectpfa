"use client"

/**
 * POS Page Wrapper with Offline Support
 *
 * This component wraps the POS interface with:
 * - Offline context provider
 * - Automatic data sync on page load
 * - Offline status bar
 */
import * as React from "react"
import { toast } from "sonner"

import { OfflineProvider, useOffline } from "@/contexts/offline-context"
import { OfflineStatusBar } from "./offline-status-bar"
import { POSInterface } from "./pos-interface"

// ==================== Inner Component with Offline Hook ====================

function POSWithOfflineSupport() {
  const {
    isOnline,
    syncStatus,
    syncProgress,
    stats,
    lastSyncTime,
    triggerSync,
    isDatabaseReady,
  } = useOffline()

  // Initial sync on mount when online
  React.useEffect(() => {
    if (isDatabaseReady && isOnline && stats.productsCount === 0) {
      // Auto-sync on first load if no cached data
      triggerSync()
    }
  }, [isDatabaseReady, isOnline, stats.productsCount, triggerSync])

  // Show toast when sync completes
  React.useEffect(() => {
    if (syncStatus === "success") {
      toast.success("Data synced successfully", {
        description: `${stats.productsCount} products cached for offline use`,
      })
    } else if (syncStatus === "error") {
      toast.error("Sync failed", {
        description: "Some data may be outdated. Will retry when possible.",
      })
    } else if (syncStatus === "partial") {
      toast.warning("Partial sync", {
        description: "Some orders failed to sync. Check pending orders.",
      })
    }
  }, [syncStatus, stats.productsCount])

  // Show toast when going offline
  React.useEffect(() => {
    if (!isOnline) {
      toast.info("You're offline", {
        description: "Orders will be saved locally and synced when online.",
        duration: 5000,
      })
    }
  }, [isOnline])

  return (
    <div className="flex flex-col h-full">
      {/* Offline Status Bar */}
      <OfflineStatusBar
        isOnline={isOnline}
        syncStatus={syncStatus}
        syncProgress={syncProgress}
        pendingOrdersCount={stats.pendingOrdersCount}
        lastSyncTime={lastSyncTime}
        onSync={triggerSync}
      />

      {/* POS Interface */}
      <div className="flex-1 overflow-hidden">
        <POSInterface />
      </div>
    </div>
  )
}

// ==================== Main Wrapper Component ====================

interface POSOfflineWrapperProps {
  warehouseId: number
}

export function POSOfflineWrapper({ warehouseId }: POSOfflineWrapperProps) {
  const handleSyncComplete = React.useCallback(() => {
    console.log("[POS] Sync completed successfully")
  }, [])

  const handleSyncError = React.useCallback((error: string) => {
    console.error("[POS] Sync error:", error)
  }, [])

  return (
    <OfflineProvider
      warehouseId={warehouseId}
      onSyncComplete={handleSyncComplete}
      onSyncError={handleSyncError}
    >
      <POSWithOfflineSupport />
    </OfflineProvider>
  )
}
