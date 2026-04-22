"use client"

import * as React from "react"
import { toast } from "sonner"
import { Archive, Download } from "lucide-react"

import type { Table } from "@tanstack/react-table"
import type { WarehouseWithManagers } from "../types"

import { exportTableToCSV } from "@/lib/export"

import { Separator } from "@/components/ui/separator"
import { PermissionGate } from "@/components/auth/permission-gate"
import {
  DataTableActionBar,
  DataTableActionBarAction,
  DataTableActionBarSelection,
} from "@/components/data-table/data-table-action-bar"
import { archiveWarehouses } from "../_lib/actions"

const _actions = ["export", "archive"] as const

type Action = (typeof _actions)[number]

interface WarehousesTableActionBarProps {
  table: Table<WarehouseWithManagers>
}

export function WarehousesTableActionBar({
  table,
}: WarehousesTableActionBarProps) {
  const rows = table.getFilteredSelectedRowModel().rows
  const deletableRows = React.useMemo(
    () => rows.filter((row) => !row.original.isSystem),
    [rows]
  )
  const [isPending, startTransition] = React.useTransition()
  const [currentAction, setCurrentAction] = React.useState<Action | null>(null)

  const getIsActionPending = React.useCallback(
    (action: Action) => isPending && currentAction === action,
    [isPending, currentAction]
  )

  const onWarehouseExport = React.useCallback(() => {
    setCurrentAction("export")
    startTransition(() => {
      exportTableToCSV(table, {
        excludeColumns: ["select", "actions"],
        onlySelected: true,
      })
    })
  }, [table])

  const onWarehouseArchive = React.useCallback(() => {
    setCurrentAction("archive")
    startTransition(async () => {
      const { data, error } = await archiveWarehouses({
        ids: deletableRows.map((row) => row.original.id),
      })

      if (error) {
        toast.error(error)
        return
      }
      table.toggleAllRowsSelected(false)
      toast.success(
        `${data?.archivedCount ?? deletableRows.length} warehouse(s) archived`
      )
    })
  }, [deletableRows, table])

  return (
    <DataTableActionBar table={table} visible={rows.length > 0}>
      <DataTableActionBarSelection table={table} />
      <Separator
        orientation="vertical"
        className="hidden data-[orientation=vertical]:h-5 sm:block"
      />
      <div className="flex items-center gap-1.5">
        <PermissionGate permission="warehouses:view">
          <DataTableActionBarAction
            size="icon"
            tooltip="Export warehouses"
            isPending={getIsActionPending("export")}
            onClick={onWarehouseExport}
          >
            <Download />
          </DataTableActionBarAction>
        </PermissionGate>
        <PermissionGate permission="warehouses:manage">
          <DataTableActionBarAction
            size="icon"
            tooltip="Archive warehouses"
            isPending={getIsActionPending("archive")}
            disabled={deletableRows.length === 0}
            onClick={onWarehouseArchive}
          >
            <Archive />
          </DataTableActionBarAction>
        </PermissionGate>
      </div>
    </DataTableActionBar>
  )
}
