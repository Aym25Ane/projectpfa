"use client"

import * as React from "react"
import { toast } from "sonner"
import { ArrowRight, Download } from "lucide-react"

import type { Table } from "@tanstack/react-table"
import type { OrderWithRelations } from "../../_components/orders-table-columns"

import { exportTableToCSV } from "@/lib/export"

import { Separator } from "@/components/ui/separator"
import {
  DataTableActionBar,
  DataTableActionBarAction,
  DataTableActionBarSelection,
} from "@/components/data-table/data-table-action-bar"
import { sendToProcessing } from "../../_lib/actions"

const _actions = ["send-to-processing", "export"] as const

type Action = (typeof _actions)[number]

interface ConfirmedOrdersActionBarProps {
  table: Table<OrderWithRelations>
}

export function ConfirmedOrdersActionBar({
  table,
}: ConfirmedOrdersActionBarProps) {
  const rows = table.getFilteredSelectedRowModel().rows
  const [isPending, startTransition] = React.useTransition()
  const [currentAction, setCurrentAction] = React.useState<Action | null>(null)

  const getIsActionPending = React.useCallback(
    (action: Action) => isPending && currentAction === action,
    [isPending, currentAction]
  )

  const onSendToProcessing = React.useCallback(() => {
    setCurrentAction("send-to-processing")
    startTransition(async () => {
      const { error } = await sendToProcessing({
        ids: rows.map((row) => row.original.id),
      })

      if (error) {
        toast.error(error)
        return
      }
      table.toggleAllRowsSelected(false)
      toast.success(`${rows.length} order(s) sent to processing`)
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
          tooltip="Send to Processing"
          isPending={getIsActionPending("send-to-processing")}
          onClick={onSendToProcessing}
        >
          <ArrowRight />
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
