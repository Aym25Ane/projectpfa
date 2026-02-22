"use client"

import * as React from "react"
import { toast } from "sonner"
import { Download, Trash2, X } from "lucide-react"

import type { StockRequestTableData } from "@/components/dashboards/stock-requests/_lib/types"
import type { Table } from "@tanstack/react-table"

import { exportTableToCSV } from "@/lib/export"

import { Separator } from "@/components/ui/separator"
import { PermissionGate } from "@/components/auth/permission-gate"
import {
  DataTableActionBar,
  DataTableActionBarAction,
  DataTableActionBarSelection,
} from "@/components/data-table/data-table-action-bar"
import { cancelStockRequest, deleteStockRequests } from "../_lib/actions"

const _actions = ["cancel", "export", "delete"] as const

type Action = (typeof _actions)[number]

interface StockRequestsTableActionBarProps {
  table: Table<StockRequestTableData>
}

export function StockRequestsTableActionBar({
  table,
}: StockRequestsTableActionBarProps) {
  const rows = table.getFilteredSelectedRowModel().rows
  const [isPending, startTransition] = React.useTransition()
  const [currentAction, setCurrentAction] = React.useState<Action | null>(null)

  const getIsActionPending = React.useCallback(
    (action: Action) => isPending && currentAction === action,
    [isPending, currentAction]
  )

  // Check if selected requests can be cancelled (PENDING or REVIEWING status only)
  const canCancelSelected = React.useMemo(() => {
    return rows.every((row) =>
      ["PENDING", "REVIEWING"].includes(row.original.status)
    )
  }, [rows])

  // Check if selected requests can be deleted (CANCELLED status only)
  const canDeleteSelected = React.useMemo(() => {
    return rows.every((row) => row.original.status === "CANCELLED")
  }, [rows])

  const onStockRequestCancel = React.useCallback(async () => {
    setCurrentAction("cancel")
    startTransition(async () => {
      let successCount = 0
      let errorCount = 0

      // Process each request individually since cancel action works on single requests
      for (const row of rows) {
        const result = await cancelStockRequest({
          id: row.original.id,
          reason: "Bulk cancellation",
        })

        if (result.error) {
          errorCount++
        } else {
          successCount++
        }
      }

      table.toggleAllRowsSelected(false)

      if (errorCount > 0 && successCount > 0) {
        toast.warning(
          `${successCount} requests cancelled, ${errorCount} failed`
        )
      } else if (errorCount > 0) {
        toast.error(
          `Failed to cancel ${errorCount} request${errorCount > 1 ? "s" : ""}`
        )
      } else {
        toast.success(
          `Successfully cancelled ${successCount} request${successCount > 1 ? "s" : ""}`
        )
      }
    })
  }, [rows, table])

  const onStockRequestExport = React.useCallback(() => {
    setCurrentAction("export")
    startTransition(() => {
      exportTableToCSV(table, {
        excludeColumns: ["select", "actions"],
        onlySelected: true,
      })
    })
  }, [table])

  const onStockRequestDelete = React.useCallback(() => {
    setCurrentAction("delete")
    startTransition(async () => {
      const { success, error } = await deleteStockRequests({
        ids: rows.map((row) => row.original.id),
      })

      if (error) {
        toast.error(error)
        return
      }
      table.toggleAllRowsSelected(false)
      if (success) {
        toast.success(success)
      }
    })
  }, [rows, table])

  return (
    <DataTableActionBar table={table} visible={rows.length > 0}>
      <DataTableActionBarSelection table={table} />
      <Separator
        orientation="vertical"
        className="hidden data-[orientation=vertical]:h-5 sm:block"
      />
      <div className="flex items-center gap-1.5">
        {canCancelSelected && (
          <PermissionGate permission="stock-requests:create">
            <DataTableActionBarAction
              size="icon"
              tooltip="Cancel selected requests"
              isPending={getIsActionPending("cancel")}
              onClick={onStockRequestCancel}
            >
              <X />
            </DataTableActionBarAction>
          </PermissionGate>
        )}
        <PermissionGate permission="stock-requests:view">
          <DataTableActionBarAction
            size="icon"
            tooltip="Export stock requests"
            isPending={getIsActionPending("export")}
            onClick={onStockRequestExport}
          >
            <Download />
          </DataTableActionBarAction>
        </PermissionGate>
        {canDeleteSelected && (
          <PermissionGate permission="stock-requests:create">
            <DataTableActionBarAction
              size="icon"
              tooltip="Delete cancelled requests"
              isPending={getIsActionPending("delete")}
              onClick={onStockRequestDelete}
            >
              <Trash2 />
            </DataTableActionBarAction>
          </PermissionGate>
        )}
      </div>
    </DataTableActionBar>
  )
}
