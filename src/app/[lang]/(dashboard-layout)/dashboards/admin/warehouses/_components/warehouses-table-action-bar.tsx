"use client"

import * as React from "react"
import { toast } from "sonner"
import { Download, Trash2 } from "lucide-react"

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
import { deleteWarehouses } from "../_lib/actions"

const _actions = ["export", "delete"] as const

type Action = (typeof _actions)[number]

interface WarehousesTableActionBarProps {
  table: Table<WarehouseWithManagers>
}

export function WarehousesTableActionBar({
  table,
}: WarehousesTableActionBarProps) {
  const rows = table.getFilteredSelectedRowModel().rows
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

  const onWarehouseDelete = React.useCallback(() => {
    setCurrentAction("delete")
    startTransition(async () => {
      const { error } = await deleteWarehouses({
        ids: rows.map((row) => row.original.id),
      })

      if (error) {
        toast.error(error)
        return
      }
      table.toggleAllRowsSelected(false)
      toast.success("Warehouses deleted")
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
            tooltip="Delete warehouses"
            isPending={getIsActionPending("delete")}
            onClick={onWarehouseDelete}
          >
            <Trash2 />
          </DataTableActionBarAction>
        </PermissionGate>
      </div>
    </DataTableActionBar>
  )
}
