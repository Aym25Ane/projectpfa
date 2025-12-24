"use client"

import * as React from "react"
import { toast } from "sonner"
import { CheckCircle, Download, Trash2 } from "lucide-react"

import type { Table } from "@tanstack/react-table"
import type { OrderWithRelations } from "../../_components/orders-table-columns"

import { exportTableToCSV } from "@/lib/export"

import { Separator } from "@/components/ui/separator"
import {
  DataTableActionBar,
  DataTableActionBarAction,
  DataTableActionBarSelection,
} from "@/components/data-table/data-table-action-bar"
import { deleteOrders, updateOrders } from "../../_lib/actions"

const _actions = ["confirm", "export", "delete"] as const

type Action = (typeof _actions)[number]

interface PendingOrdersActionBarProps {
  table: Table<OrderWithRelations>
}

export function PendingOrdersActionBar({ table }: PendingOrdersActionBarProps) {
  const rows = table.getFilteredSelectedRowModel().rows
  const [isPending, startTransition] = React.useTransition()
  const [currentAction, setCurrentAction] = React.useState<Action | null>(null)

  const getIsActionPending = React.useCallback(
    (action: Action) => isPending && currentAction === action,
    [isPending, currentAction]
  )

  const onConfirmOrders = React.useCallback(() => {
    setCurrentAction("confirm")
    startTransition(async () => {
      const { error } = await updateOrders({
        ids: rows.map((row) => row.original.id),
        status: "CONFIRMED",
      })

      if (error) {
        toast.error(error)
        return
      }
      table.toggleAllRowsSelected(false)
      toast.success(`${rows.length} order(s) confirmed successfully`)
    })
  }, [rows, table])

  const onOrderExport = React.useCallback(() => {
    setCurrentAction("export")
    startTransition(() => {
      exportTableToCSV(table, {
        excludeColumns: ["select", "actions"],
        onlySelected: true,
      })
    })
  }, [table])

  const onOrderDelete = React.useCallback(() => {
    setCurrentAction("delete")
    startTransition(async () => {
      const { error } = await deleteOrders({
        ids: rows.map((row) => row.original.id),
      })

      if (error) {
        toast.error(error)
        return
      }
      table.toggleAllRowsSelected(false)
      toast.success("Orders deleted")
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
        <DataTableActionBarAction
          size="icon"
          tooltip="Confirm selected orders"
          isPending={getIsActionPending("confirm")}
          onClick={onConfirmOrders}
        >
          <CheckCircle />
        </DataTableActionBarAction>
        <DataTableActionBarAction
          size="icon"
          tooltip="Export orders"
          isPending={getIsActionPending("export")}
          onClick={onOrderExport}
        >
          <Download />
        </DataTableActionBarAction>
        <DataTableActionBarAction
          size="icon"
          tooltip="Delete orders"
          isPending={getIsActionPending("delete")}
          onClick={onOrderDelete}
        >
          <Trash2 />
        </DataTableActionBarAction>
      </div>
    </DataTableActionBar>
  )
}
