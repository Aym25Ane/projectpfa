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
import { SendToProcessingDialog } from "./send-to-processing-dialog"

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
  const [showConfirmDialog, setShowConfirmDialog] = React.useState(false)

  const getIsActionPending = React.useCallback(
    (action: Action) => isPending && currentAction === action,
    [isPending, currentAction]
  )

  const ordersToProcess = React.useMemo(
    () =>
      rows.map((row) => ({
        id: row.original.id,
        orderNumber: row.original.orderNumber,
        customerName: row.original.customer.name,
        itemsCount: row.original.orderItems.reduce(
          (sum, item) => sum + item.quantity,
          0
        ),
      })),
    [rows]
  )

  const onSendToProcessingConfirm = React.useCallback(() => {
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
      setShowConfirmDialog(false)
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
    <>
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
            onClick={() => setShowConfirmDialog(true)}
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

      <SendToProcessingDialog
        open={showConfirmDialog}
        onOpenChange={setShowConfirmDialog}
        orders={ordersToProcess}
        onConfirm={onSendToProcessingConfirm}
        isPending={getIsActionPending("send-to-processing")}
      />
    </>
  )
}
