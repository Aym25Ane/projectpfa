"use client"

import * as React from "react"
import { toast } from "sonner"
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  Download,
  Trash2,
} from "lucide-react"

import type { Table } from "@tanstack/react-table"
import type { OrderWithRelations } from "../../_components/orders-table-columns"

import { exportTableToCSV } from "@/lib/export"

import { Separator } from "@/components/ui/separator"
import { SendToProcessingDialog } from "../../_components/send-to-processing-dialog"
import {
  DataTableActionBar,
  DataTableActionBarAction,
  DataTableActionBarSelection,
} from "@/components/data-table/data-table-action-bar"
import {
  deleteOrders,
  sendToProcessing,
  updateOrders,
} from "../../_lib/actions"

const _actions = [
  "confirm",
  "send-to-processing",
  "return-to-pending",
  "export",
  "delete",
] as const

type Action = (typeof _actions)[number]

interface NewOrdersActionBarProps {
  table: Table<OrderWithRelations>
  isSellerContext?: boolean
}

export function NewOrdersActionBar({
  table,
  isSellerContext = false,
}: NewOrdersActionBarProps) {
  const rows = table.getFilteredSelectedRowModel().rows
  const [isPending, startTransition] = React.useTransition()
  const [currentAction, setCurrentAction] = React.useState<Action | null>(null)
  const [showConfirmDialog, setShowConfirmDialog] = React.useState(false)

  const getIsActionPending = React.useCallback(
    (action: Action) => isPending && currentAction === action,
    [isPending, currentAction]
  )

  // Check if selected orders are all pending or all confirmed
  const selectedStatuses = React.useMemo(() => {
    const statuses = new Set(rows.map((row) => row.original.status))
    return {
      hasPending: statuses.has("PENDING"),
      hasConfirmed: statuses.has("CONFIRMED"),
      allPending: statuses.size === 1 && statuses.has("PENDING"),
      allConfirmed: statuses.size === 1 && statuses.has("CONFIRMED"),
    }
  }, [rows])

  const ordersToProcess = React.useMemo(
    () =>
      rows
        .filter((row) => row.original.status === "CONFIRMED")
        .map((row) => ({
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

  const onConfirmOrders = React.useCallback(() => {
    setCurrentAction("confirm")
    const pendingOrders = rows.filter(
      (row) => row.original.status === "PENDING"
    )
    startTransition(async () => {
      const { error } = await updateOrders({
        ids: pendingOrders.map((row) => row.original.id),
        status: "CONFIRMED",
      })

      if (error) {
        toast.error(error)
        return
      }
      table.toggleAllRowsSelected(false)
      toast.success(`${pendingOrders.length} order(s) confirmed successfully`)
    })
  }, [rows, table])

  const onReturnToPending = React.useCallback(() => {
    setCurrentAction("return-to-pending")
    const confirmedOrders = rows.filter(
      (row) => row.original.status === "CONFIRMED"
    )
    startTransition(async () => {
      const { error } = await updateOrders({
        ids: confirmedOrders.map((row) => row.original.id),
        status: "PENDING",
      })

      if (error) {
        toast.error(error)
        return
      }
      table.toggleAllRowsSelected(false)
      toast.success(`${confirmedOrders.length} order(s) returned to pending`)
    })
  }, [rows, table])

  const onSendToProcessingConfirm = React.useCallback(() => {
    setCurrentAction("send-to-processing")
    const confirmedOrders = rows.filter(
      (row) => row.original.status === "CONFIRMED"
    )
    startTransition(async () => {
      const { error } = await sendToProcessing({
        ids: confirmedOrders.map((row) => row.original.id),
      })

      if (error) {
        toast.error(error)
        return
      }
      table.toggleAllRowsSelected(false)
      setShowConfirmDialog(false)
      toast.success(`${confirmedOrders.length} order(s) sent to processing`)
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
    <>
      <DataTableActionBar table={table} visible={rows.length > 0}>
        <DataTableActionBarSelection table={table} />
        <Separator
          orientation="vertical"
          className="hidden data-[orientation=vertical]:h-5 sm:block"
        />
        <div className="flex items-center gap-1.5">
          {/* Confirm button - only for pending orders */}
          {selectedStatuses.hasPending && (
            <DataTableActionBarAction
              size="icon"
              tooltip="Confirm selected pending orders"
              isPending={getIsActionPending("confirm")}
              onClick={onConfirmOrders}
            >
              <CheckCircle />
            </DataTableActionBarAction>
          )}
          {/* Send to processing button - only for confirmed orders and NOT for sellers */}
          {selectedStatuses.hasConfirmed && !isSellerContext && (
            <DataTableActionBarAction
              size="icon"
              tooltip="Send confirmed orders to Processing"
              isPending={getIsActionPending("send-to-processing")}
              onClick={() => setShowConfirmDialog(true)}
            >
              <ArrowRight />
            </DataTableActionBarAction>
          )}
          {/* Return to pending button - only for confirmed orders and ONLY for sellers */}
          {selectedStatuses.hasConfirmed && isSellerContext && (
            <DataTableActionBarAction
              size="icon"
              tooltip="Return confirmed orders to Pending"
              isPending={getIsActionPending("return-to-pending")}
              onClick={onReturnToPending}
            >
              <ArrowLeft />
            </DataTableActionBarAction>
          )}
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
