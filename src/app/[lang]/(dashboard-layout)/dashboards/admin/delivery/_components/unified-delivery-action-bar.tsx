"use client"

import * as React from "react"
import { FileText } from "lucide-react"

import type { Table } from "@tanstack/react-table"
import type { UnifiedDelivery } from "../_lib/unified-queries"

import { Button } from "@/components/ui/button"
import { DataTableActionBar } from "@/components/data-table/data-table-action-bar"

interface UnifiedDeliveryActionBarProps {
  table: Table<UnifiedDelivery>
}

export function UnifiedDeliveryActionBar({
  table,
}: UnifiedDeliveryActionBarProps) {
  const rows = table.getFilteredSelectedRowModel().rows

  // Separate internal and external deliveries
  const internalDeliveries = rows.filter((r) => r.original.type === "INTERNAL")
  const externalDeliveries = rows.filter((r) => r.original.type === "EXTERNAL")

  const hasInternalOnly =
    internalDeliveries.length > 0 && externalDeliveries.length === 0
  const hasExternalOnly =
    externalDeliveries.length > 0 && internalDeliveries.length === 0
  const hasMixed =
    internalDeliveries.length > 0 && externalDeliveries.length > 0

  return (
    <DataTableActionBar table={table} visible={rows.length > 0}>
      <div className="flex items-center gap-2">
        {/* Show summary of selection */}
        <div className="text-sm text-muted-foreground">
          {rows.length} selected
          {hasMixed && (
            <span className="ml-2">
              ({internalDeliveries.length} internal, {externalDeliveries.length}{" "}
              external)
            </span>
          )}
        </div>

        {/* Actions based on selection type */}
        {hasExternalOnly && (
          <Button variant="outline" size="sm" disabled>
            <FileText className="mr-2 size-4" />
            Create BL (External Only)
          </Button>
        )}

        {hasInternalOnly && (
          <Button variant="outline" size="sm" disabled>
            <FileText className="mr-2 size-4" />
            Bulk Update Status
          </Button>
        )}

        {hasMixed && (
          <div className="text-xs text-amber-600">
            Select only internal or only external deliveries for bulk actions
          </div>
        )}
      </div>
    </DataTableActionBar>
  )
}
