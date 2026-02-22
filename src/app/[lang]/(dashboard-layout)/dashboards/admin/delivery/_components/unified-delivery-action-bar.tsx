"use client"

import * as React from "react"
import { FileText, RefreshCw } from "lucide-react"

import type { Table } from "@tanstack/react-table"
import type { UnifiedDelivery } from "../_lib/unified-queries"

import { Button } from "@/components/ui/button"
import { PermissionGate } from "@/components/auth/permission-gate"
import { DataTableActionBar } from "@/components/data-table/data-table-action-bar"
import { BulkStatusUpdateDialog } from "./bulk-status-update-dialog"

interface UnifiedDeliveryActionBarProps {
  table: Table<UnifiedDelivery>
}

export function UnifiedDeliveryActionBar({
  table,
}: UnifiedDeliveryActionBarProps) {
  const rows = table.getFilteredSelectedRowModel().rows
  const [bulkUpdateOpen, setBulkUpdateOpen] = React.useState(false)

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

  // Debug logging to see what data is selected
  React.useEffect(() => {
    if (rows.length > 0) {
      console.log("[UnifiedDeliveryActionBar] Selected rows data:", {
        rowCount: rows.length,
        selectedDeliveries,
        rawOriginals: rows.map((r) => ({
          id: r.original.id,
          type: r.original.type,
          deliveryNumber: r.original.deliveryNumber,
          orderNumber: r.original.orderNumber,
        })),
      })
    }
  }, [rows, selectedDeliveries])

  const handleBulkUpdateSuccess = () => {
    table.resetRowSelection()
  }

  return (
    <>
      <DataTableActionBar table={table} visible={rows.length > 0}>
        <div className="flex items-center gap-2">
          {/* Show summary of selection */}
          <div className="text-sm text-muted-foreground">
            {rows.length} selected
            {hasMixed && (
              <span className="ml-2">
                ({internalDeliveries.length} internal,{" "}
                {externalDeliveries.length} external)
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
              Update Status
            </Button>
          </PermissionGate>

          {/* Actions based on selection type */}
          {hasExternalOnly && (
            <Button variant="outline" size="sm" disabled>
              <FileText className="mr-2 size-4" />
              Create BL (External Only)
            </Button>
          )}

          {hasMixed && (
            <div className="text-xs text-amber-600">
              Mixed selection: some actions may not apply to all deliveries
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
    </>
  )
}
