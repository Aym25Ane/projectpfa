"use client"

/**
 * Offline Status Bar Component
 *
 * Displays network status, sync progress, and pending order count
 * in a compact bar at the top of the POS interface.
 */
import * as React from "react"
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudOff,
  Loader2,
  RefreshCw,
  WifiOff,
} from "lucide-react"

import type { SyncProgress, SyncStatus } from "@/contexts/offline-context"

import { cn } from "@/lib/utils"

import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

// ==================== Types ====================

interface OfflineStatusBarProps {
  isOnline: boolean
  syncStatus: SyncStatus
  syncProgress: SyncProgress | null
  pendingOrdersCount: number
  lastSyncTime: number | null
  onSync: () => void
  className?: string
}

// ==================== Helper Functions ====================

function formatLastSync(timestamp: number | null): string {
  if (!timestamp) return "Never"

  const now = Date.now()
  const diff = now - timestamp
  const minutes = Math.floor(diff / 60000)
  const hours = Math.floor(diff / 3600000)
  const days = Math.floor(diff / 86400000)

  if (minutes < 1) return "Just now"
  if (minutes < 60) return `${minutes}m ago`
  if (hours < 24) return `${hours}h ago`
  return `${days}d ago`
}

function getSyncStatusIcon(status: SyncStatus, isOnline: boolean) {
  if (!isOnline) {
    return <WifiOff className="h-4 w-4 text-amber-500" />
  }

  switch (status) {
    case "syncing":
      return <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />
    case "success":
      return <CheckCircle2 className="h-4 w-4 text-green-500" />
    case "error":
      return <AlertTriangle className="h-4 w-4 text-red-500" />
    case "partial":
      return <AlertTriangle className="h-4 w-4 text-amber-500" />
    default:
      return <Cloud className="h-4 w-4 text-muted-foreground" />
  }
}

function getSyncStatusText(status: SyncStatus, isOnline: boolean): string {
  if (!isOnline) return "Offline"

  switch (status) {
    case "syncing":
      return "Syncing..."
    case "success":
      return "Synced"
    case "error":
      return "Sync failed"
    case "partial":
      return "Partial sync"
    default:
      return "Online"
  }
}

// ==================== Component ====================

export function OfflineStatusBar({
  isOnline,
  syncStatus,
  syncProgress,
  pendingOrdersCount,
  lastSyncTime,
  onSync,
  className,
}: OfflineStatusBarProps) {
  return (
    <div
      className={cn(
        "flex items-center justify-between px-4 py-2 bg-card border-b",
        !isOnline && "bg-amber-500/10 border-amber-500/30",
        className
      )}
    >
      {/* Left: Status and Sync Info */}
      <div className="flex items-center gap-4">
        {/* Online/Offline Status */}
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="flex items-center gap-2">
                {getSyncStatusIcon(syncStatus, isOnline)}
                <span
                  className={cn(
                    "text-sm font-medium",
                    !isOnline && "text-amber-600"
                  )}
                >
                  {getSyncStatusText(syncStatus, isOnline)}
                </span>
              </div>
            </TooltipTrigger>
            <TooltipContent>
              <p>
                {isOnline
                  ? "Connected to server"
                  : "Working offline - orders will sync when online"}
              </p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>

        {/* Sync Progress */}
        {syncProgress && (
          <div className="flex items-center gap-2 min-w-[150px]">
            <span className="text-xs text-muted-foreground capitalize">
              {syncProgress.stage}
            </span>
            <Progress value={syncProgress.current} className="h-1.5 w-20" />
            <span className="text-xs text-muted-foreground">
              {syncProgress.current}%
            </span>
          </div>
        )}

        {/* Last Sync Time */}
        {!syncProgress && lastSyncTime && (
          <span className="text-xs text-muted-foreground">
            Last sync: {formatLastSync(lastSyncTime)}
          </span>
        )}
      </div>

      {/* Right: Pending Orders & Sync Button */}
      <div className="flex items-center gap-3">
        {/* Pending Orders Badge */}
        {pendingOrdersCount > 0 && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div
                  className={cn(
                    "flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium",
                    isOnline
                      ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                      : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                  )}
                >
                  {!isOnline && <CloudOff className="h-3 w-3" />}
                  <span>{pendingOrdersCount} pending</span>
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <p>
                  {pendingOrdersCount} order
                  {pendingOrdersCount !== 1 ? "s" : ""} waiting to sync
                </p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}

        {/* Manual Sync Button */}
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                onClick={onSync}
                disabled={!isOnline || syncStatus === "syncing"}
                className="h-8 w-8 p-0"
              >
                <RefreshCw
                  className={cn(
                    "h-4 w-4",
                    syncStatus === "syncing" && "animate-spin"
                  )}
                />
                <span className="sr-only">Sync now</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>{isOnline ? "Sync data now" : "Connect to sync"}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    </div>
  )
}

// ==================== Compact Variant ====================

interface OfflineStatusIndicatorProps {
  isOnline: boolean
  pendingCount: number
  className?: string
}

/**
 * Compact offline status indicator for tight spaces
 */
export function OfflineStatusIndicator({
  isOnline,
  pendingCount,
  className,
}: OfflineStatusIndicatorProps) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div
        className={cn(
          "h-2 w-2 rounded-full",
          isOnline ? "bg-green-500" : "bg-amber-500 animate-pulse"
        )}
      />
      {pendingCount > 0 && (
        <span className="text-xs text-muted-foreground">
          {pendingCount} pending
        </span>
      )}
    </div>
  )
}
