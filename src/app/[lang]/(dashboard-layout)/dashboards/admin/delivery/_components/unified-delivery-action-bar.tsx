"use client"

import * as React from "react"
import { FileText, Loader2, RefreshCw } from "lucide-react"
import { toast } from "sonner"

import type { Table } from "@tanstack/react-table"
import type { UnifiedDelivery } from "../_lib/unified-queries"

import { syncDeliveryStatusesFromAPI } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/delivery-actions"
import { Button } from "@/components/ui/button"
import { PermissionGate } from "@/components/auth/permission-gate"
import { DataTableActionBar } from "@/components/data-table/data-table-action-bar"
import { BulkStatusUpdateDialog } from "./bulk-status-update-dialog"
import {
  SyncResultsDialog,
} from "./sync-results-dialog"
import type { SyncResultsData } from "./sync-results-dialog"

interface UnifiedDeliveryActionBarProps {
  table: Table<UnifiedDelivery>
  dictionary?: Record<string, string>
}

export function UnifiedDeliveryActionBar({
  table,
  dictionary,
}: UnifiedDeliveryActionBarProps) {
  const d = dictionary ?? {}

  const rows = table.getFilteredSelectedRowModel().rows
  const [bulkUpdateOpen, setBulkUpdateOpen] = React.useState(false)
  const [isSyncing, startSyncTransition] = React.useTransition()
  const [syncResults, setSyncResults] = React.useState<SyncResultsData | null>(
    null
  )

  // Separate internal and external deliveries
  const internalDeliveries = rows.filter((r) => r.original.type === "INTERNAL")
  const externalDeliveries = rows.filter((r) => r.original.type === "EXTERNAL")

  const _hasInternalOnly =
    internalDeliveries.length > 0 && externalDeliveries.length === 0
  const hasExternalOnly =
    externalDeliveries.length > 0 && internalDeliveries.length === 0
  const hasMixed =
    internalDeliveries.length > 0 && externalDeliveries.length > 0

  // Get delivery IDs with their types for bulk update
  const selectedDeliveries = rows.map((r) => ({
    id: r.original.id,
    type: r.original.type,
  }))

  // Check if any selected external rows have a tracking number (needed for API sync)
  const syncableExternalRows = externalDeliveries.filter(
    (r) => r.original.trackingNumber
  )
  const canSync = syncableExternalRows.length > 0

  const handleBulkUpdateSuccess = () => {
    table.resetRowSelection()
  }

  const handleSyncStatus = () => {
    startSyncTransition(async () => {
      const ids = syncableExternalRows.map((r) => r.original.id)
      const result = await syncDeliveryStatusesFromAPI({
        deliveryOrderIds: ids,
      })

      if (!result.success) {
        toast.error(result.error ?? "Failed to sync statuses")
        return
      }

      const { updated, unchanged, failed } = result.data!
      setSyncResults(result.data!)

      if (updated > 0 && failed === 0) {
        toast.success(
          `${updated} status(es) updated${unchanged > 0 ? `, ${unchanged} unchanged` : ""}`
        )
      } else if (updated > 0 && failed > 0) {
        toast.warning(
          `${updated} updated, ${failed} failed — check details`
        )
      } else if (updated === 0 && unchanged > 0) {
        toast.info(`All ${unchanged} status(es) already up to date`)
      } else {
        toast.error(`${failed} order(s) failed — check details`)
      }
    })
  }

  return (
    <>
      <DataTableActionBar table={table} visible={rows.length > 0}>
        <div className="flex items-center gap-2">
          {/* Show summary of selection */}
          <div className="text-sm text-muted-foreground">
            {rows.length} {d.selected ?? "selected"}
            {hasMixed && (
              <span className="ml-2">
                ({internalDeliveries.length} {d.internal ?? "internal"},{" "}
                {externalDeliveries.length} {d.external ?? "external"})
              </span>
            )}
          </div>

          {/* Bulk Status Update - works for all deliveries */}
          <PermissionGate permission="delivery:manage">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setBulkUpdateOpen(true)}
            >
              <RefreshCw className="mr-2 size-4" />
              {d.updateStatus ?? "Update Status"}
            </Button>
          </PermissionGate>

          {/* Sync Status from API - only for external deliveries with tracking */}
          {canSync && (
            <PermissionGate permission="delivery:manage">
              <Button
                variant="outline"
                size="sm"
                disabled={isSyncing}
                onClick={handleSyncStatus}
              >
                {isSyncing ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : (
                  <RefreshCw className="mr-2 size-4" />
                )}
                {d.syncStatus ?? "Sync Status"} ({syncableExternalRows.length})
              </Button>
            </PermissionGate>
          )}

          {/* Actions based on selection type */}
          {hasExternalOnly && (
            <Button variant="outline" size="sm" disabled>
              <FileText className="mr-2 size-4" />
              {d.createBL ?? "Create BL (External Only)"}
            </Button>
          )}

          {hasMixed && (
            <div className="text-xs text-amber-600">
              {d.mixedSelection ?? "Mixed selection: some actions may not apply to all deliveries"}
            </div>
          )}
        </div>
      </DataTableActionBar>

      {/* Bulk Status Update Dialog */}
      <PermissionGate permission="delivery:manage">
        <BulkStatusUpdateDialog
          open={bulkUpdateOpen}
          onOpenChange={setBulkUpdateOpen}
          deliveries={selectedDeliveries}
          onSuccess={handleBulkUpdateSuccess}
        />
      </PermissionGate>

      {/* Sync Results Dialog */}
      <SyncResultsDialog
        results={syncResults}
        onClose={() => setSyncResults(null)}
      />
    </>
  )
}
