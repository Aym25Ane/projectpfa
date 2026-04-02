"use client"

import * as React from "react"
import { confirmSellerOrdersWithRisk } from "@/app/[lang]/(dashboard-layout)/dashboards/seller/orders/_lib/actions"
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
import { ConfirmOrdersDialog } from "../../_components/confirm-orders-dialog"
import { SendToProcessingDialog } from "../../_components/send-to-processing-dialog"
import { PermissionGate } from "@/components/auth/permission-gate"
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
  "return-to-not-confirmed",
  "export",
  "delete",
] as const

type Action = (typeof _actions)[number]

interface NewOrdersActionBarProps {
  table: Table<OrderWithRelations>
  isSellerContext?: boolean
  dictionary?: Record<string, any>
  sendToProcessingDictionary?: Record<string, any>
  confirmOrdersDictionary?: Record<string, any>
}

export function NewOrdersActionBar({
  table,
  isSellerContext = false,
  dictionary,
  sendToProcessingDictionary,
  confirmOrdersDictionary,
}: NewOrdersActionBarProps) {
  const rows = table.getFilteredSelectedRowModel().rows
  const [isPending, startTransition] = React.useTransition()
  const [currentAction, setCurrentAction] = React.useState<Action | null>(null)
  const [showConfirmDialog, setShowConfirmDialog] = React.useState(false)
  const [showConfirmOrdersDialog, setShowConfirmOrdersDialog] =
    React.useState(false)

  const getIsActionPending = React.useCallback(
    (action: Action) => isPending && currentAction === action,
    [isPending, currentAction]
  )

  // Check if selected orders are all not confirmed or all confirmed
  const selectedStatuses = React.useMemo(() => {
    const statuses = new Set(rows.map((row) => row.original.status as string))
    return {
      hasNotConfirmed:
        statuses.has("NOT_CONFIRMED") || statuses.has("FORCE_CONFIRMED"),
      hasConfirmed: statuses.has("CONFIRMED"),
      allNotConfirmed:
        statuses.size === 1 &&
        (statuses.has("NOT_CONFIRMED") || statuses.has("FORCE_CONFIRMED")),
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

  const ordersToConfirm = React.useMemo(
    () =>
      rows
        .filter((row) => {
          const status = row.original.status as string
          return status === "NOT_CONFIRMED" || status === "FORCE_CONFIRMED"
        })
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
    const notConfirmedOrders = rows.filter((row) => {
      const status = row.original.status as string
      return status === "NOT_CONFIRMED" || status === "FORCE_CONFIRMED"
    })
    startTransition(async () => {
      const response = isSellerContext
        ? await confirmSellerOrdersWithRisk({
            ids: notConfirmedOrders.map((row) => row.original.id),
          })
        : await updateOrders({
            ids: notConfirmedOrders.map((row) => row.original.id),
            status: "CONFIRMED",
          })

      const { error } = response

      if (error) {
        toast.error(error)
        return
      }

      table.toggleAllRowsSelected(false)
      setShowConfirmOrdersDialog(false)

      if (isSellerContext) {
        const result = response.data as
          | { confirmedCount?: number; forceConfirmedCount?: number }
          | null
          | undefined

        const confirmedCount = result?.confirmedCount ?? 0
        const forceConfirmedCount = result?.forceConfirmedCount ?? 0

        if (confirmedCount > 0) {
          toast.success(
            dictionary?.toasts?.confirmed?.replace(
              "{count}",
              String(confirmedCount)
            ) ?? `${confirmedCount} order(s) confirmed successfully`
          )
        }

        if (forceConfirmedCount > 0) {
          toast.warning(
            dictionary?.toasts?.forceConfirmedBlockedBulk?.replace(
              "{count}",
              String(forceConfirmedCount)
            ) ??
              `${forceConfirmedCount} order(s) remain Force Confirmed by policy`
          )
        }

        return
      }

      toast.success(
        dictionary?.toasts?.confirmed?.replace(
          "{count}",
          String(notConfirmedOrders.length)
        ) ?? `${notConfirmedOrders.length} order(s) confirmed successfully`
      )
    })
  }, [rows, table, dictionary, isSellerContext])

  const onReturnToNotConfirmed = React.useCallback(() => {
    setCurrentAction("return-to-not-confirmed")
    const confirmedOrders = rows.filter(
      (row) => row.original.status === "CONFIRMED"
    )
    startTransition(async () => {
      const { error } = await updateOrders({
        ids: confirmedOrders.map((row) => row.original.id),
        status: "NOT_CONFIRMED",
      })

      if (error) {
        toast.error(error)
        return
      }
      table.toggleAllRowsSelected(false)
      toast.success(
        dictionary?.toasts?.returned?.replace(
          "{count}",
          String(confirmedOrders.length)
        ) ?? `${confirmedOrders.length} order(s) returned to not confirmed`
      )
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
      toast.success(
        dictionary?.toasts?.sentToProcessing?.replace(
          "{count}",
          String(confirmedOrders.length)
        ) ?? `${confirmedOrders.length} order(s) sent to processing`
      )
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
      toast.success(dictionary?.toasts?.deleted ?? "Orders deleted")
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
          {/* Confirm button - only for not confirmed orders */}
          <PermissionGate permission="orders:update">
            {selectedStatuses.hasNotConfirmed && (
              <DataTableActionBarAction
                size="icon"
                tooltip={
                  dictionary?.confirmNotConfirmed ??
                  "Confirm selected not confirmed orders"
                }
                isPending={getIsActionPending("confirm")}
                onClick={() => setShowConfirmOrdersDialog(true)}
              >
                <CheckCircle />
              </DataTableActionBarAction>
            )}
          </PermissionGate>
          {/* Send to processing button - only for confirmed orders and NOT for sellers */}
          <PermissionGate permission="orders:update">
            {selectedStatuses.hasConfirmed && !isSellerContext && (
              <DataTableActionBarAction
                size="icon"
                tooltip={
                  dictionary?.sendToProcessing ??
                  "Send confirmed orders to Processing"
                }
                isPending={getIsActionPending("send-to-processing")}
                onClick={() => setShowConfirmDialog(true)}
              >
                <ArrowRight />
              </DataTableActionBarAction>
            )}
          </PermissionGate>
          {/* Return to not confirmed button - only for confirmed orders and ONLY for sellers */}
          <PermissionGate permission="orders:update">
            {selectedStatuses.hasConfirmed && isSellerContext && (
              <DataTableActionBarAction
                size="icon"
                tooltip={
                  dictionary?.returnToNotConfirmed ??
                  "Return confirmed orders to Not Confirmed"
                }
                isPending={getIsActionPending("return-to-not-confirmed")}
                onClick={onReturnToNotConfirmed}
              >
                <ArrowLeft />
              </DataTableActionBarAction>
            )}
          </PermissionGate>
          <PermissionGate permission="orders:view">
            <DataTableActionBarAction
              size="icon"
              tooltip={dictionary?.exportOrders ?? "Export orders"}
              isPending={getIsActionPending("export")}
              onClick={onOrderExport}
            >
              <Download />
            </DataTableActionBarAction>
          </PermissionGate>
          <PermissionGate permission="orders:cancel">
            <DataTableActionBarAction
              size="icon"
              tooltip={dictionary?.deleteSelected ?? "Delete orders"}
              isPending={getIsActionPending("delete")}
              onClick={onOrderDelete}
            >
              <Trash2 />
            </DataTableActionBarAction>
          </PermissionGate>
        </div>
      </DataTableActionBar>

      <SendToProcessingDialog
        open={showConfirmDialog}
        onOpenChange={setShowConfirmDialog}
        orders={ordersToProcess}
        onConfirm={onSendToProcessingConfirm}
        isPending={getIsActionPending("send-to-processing")}
        dictionary={sendToProcessingDictionary}
      />

      <ConfirmOrdersDialog
        open={showConfirmOrdersDialog}
        onOpenChange={setShowConfirmOrdersDialog}
        orders={ordersToConfirm}
        onConfirm={onConfirmOrders}
        isPending={getIsActionPending("confirm")}
        dictionary={confirmOrdersDictionary}
      />
    </>
  )
}
