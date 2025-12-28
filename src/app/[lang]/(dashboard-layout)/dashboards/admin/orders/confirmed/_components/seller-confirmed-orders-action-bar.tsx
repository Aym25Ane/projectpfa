"use client"

import * as React from "react"
import { toast } from "sonner"
import { ArrowLeft, Download } from "lucide-react"

import type { Table } from "@tanstack/react-table"
import type { OrderWithRelations } from "../../_components/orders-table-columns"

import { exportTableToCSV } from "@/lib/export"

import { Separator } from "@/components/ui/separator"
import {
  DataTableActionBar,
  DataTableActionBarAction,
  DataTableActionBarSelection,
} from "@/components/data-table/data-table-action-bar"
import { updateOrders } from "../../_lib/actions"

const _actions = ["move-to-pending", "export"] as const

type Action = (typeof _actions)[number]

interface SellerConfirmedOrdersActionBarProps {
  table: Table<OrderWithRelations>
}

export function SellerConfirmedOrdersActionBar({
  table,
}: SellerConfirmedOrdersActionBarProps) {
  const rows = table.getFilteredSelectedRowModel().rows
  const [isPending, startTransition] = React.useTransition()
  const [currentAction, setCurrentAction] = React.useState<Action | null>(null)

  const getIsActionPending = React.useCallback(
    (action: Action) => isPending && currentAction === action,
    [isPending, currentAction]
  )

  const onMoveToPending = React.useCallback(() => {
    setCurrentAction("move-to-pending")
    startTransition(async () => {
      const { error } = await updateOrders({
        ids: rows.map((row) => row.original.id),
        status: "PENDING",
      })

      if (error) {
        toast.error(error)
        return
      }
      table.toggleAllRowsSelected(false)
      toast.success(`${rows.length} order(s) moved to pending`)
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
          tooltip="Move to Pending"
          isPending={getIsActionPending("move-to-pending")}
          onClick={onMoveToPending}
        >
          <ArrowLeft />
        </DataTableActionBarAction>
        <DataTableActionBarAction
          size="icon"
          tooltip="Export orders"
          isPending={getIsActionPending("export")}
          onClick={onOrderExport}
        >
          <Download />
        </DataTableActionBarAction>
      </div>
    </DataTableActionBar>
  )
}
