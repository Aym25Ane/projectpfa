"use client"

import * as React from "react"
import { SelectTrigger } from "@radix-ui/react-select"
import { toast } from "sonner"
import { CreditCard, Download, Package, Trash2, Truck } from "lucide-react"

import type { Table } from "@tanstack/react-table"
import type { OrderWithRelations } from "./orders-table-columns"

import { exportTableToCSV } from "@/lib/export"

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { PermissionGate } from "@/components/auth/permission-gate"
import {
  DataTableActionBar,
  DataTableActionBarAction,
  DataTableActionBarSelection,
} from "@/components/data-table/data-table-action-bar"
import { deleteOrders, sendToProcessing, updateOrders } from "../_lib/actions"

const _actions = [
  "update-status",
  "update-payment",
  "export",
  "delete",
  "send-to-processing",
] as const

type Action = (typeof _actions)[number]

interface OrdersTableActionBarProps {
  table: Table<OrderWithRelations>
  isSellerContext?: boolean
}

export function OrdersTableActionBar({
  table,
  isSellerContext = false,
}: OrdersTableActionBarProps) {
  const rows = table.getFilteredSelectedRowModel().rows
  const [isPending, startTransition] = React.useTransition()
  const [currentAction, setCurrentAction] = React.useState<Action | null>(null)

  // Check if any selected orders are confirmed (to disable delete)
  const hasConfirmedOrders = React.useMemo(() => {
    return rows.some((row) => row.original.status === "CONFIRMED")
  }, [rows])

  const hasForceConfirmedOrders = React.useMemo(() => {
    return rows.some(
      (row) => (row.original.status as string) === "FORCE_CONFIRMED"
    )
  }, [rows])

  // Check if all selected orders are confirmed (to enable ship)
  const allConfirmedOrders = React.useMemo(() => {
    return (
      rows.length > 0 &&
      rows.every((row) => row.original.status === "CONFIRMED")
    )
  }, [rows])

  // Check if can ship (not seller and all orders are confirmed)
  const canShip = !isSellerContext && allConfirmedOrders

  const getIsActionPending = React.useCallback(
    (action: Action) => isPending && currentAction === action,
    [isPending, currentAction]
  )

  const onStatusUpdate = React.useCallback(
    (status: string) => {
      setCurrentAction("update-status")
      startTransition(async () => {
        const { error } = await updateOrders({
          ids: rows.map((row) => row.original.id),
          status: status as any,
        })

        if (error) {
          toast.error(error)
          return
        }
        toast.success(`Orders status updated to ${status.toLowerCase()}`)
      })
    },
    [rows]
  )

  const onPaymentStatusUpdate = React.useCallback(
    (paymentStatus: string) => {
      setCurrentAction("update-payment")
      startTransition(async () => {
        const { error } = await updateOrders({
          ids: rows.map((row) => row.original.id),
          paymentStatus: paymentStatus as any,
        })

        if (error) {
          toast.error(error)
          return
        }
        toast.success(
          `Payment status updated to ${paymentStatus.toLowerCase()}`
        )
      })
    },
    [rows]
  )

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
    // Prevent deletion if any confirmed orders are selected
    if (hasConfirmedOrders) {
      toast.error(
        "Cannot delete confirmed orders. Only not confirmed orders can be deleted."
      )
      return
    }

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
  }, [rows, table, hasConfirmedOrders])

  const onSendToProcessing = React.useCallback(() => {
    if (!allConfirmedOrders) {
      toast.error("Only confirmed orders can be sent to processing.")
      return
    }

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
      toast.success("Orders sent to processing")
    })
  }, [rows, table, allConfirmedOrders])

  return (
    <DataTableActionBar table={table} visible={rows.length > 0}>
      <DataTableActionBarSelection table={table} />
      <Separator
        orientation="vertical"
        className="hidden data-[orientation=vertical]:h-5 sm:block"
      />
      <div className="flex items-center gap-1.5">
        <PermissionGate permission="orders:update">
          <Select onValueChange={onStatusUpdate}>
            <SelectTrigger asChild>
              <DataTableActionBarAction
                size="icon"
                tooltip="Update order status"
                isPending={getIsActionPending("update-status")}
              >
                <Package />
              </DataTableActionBarAction>
            </SelectTrigger>
            <SelectContent align="center">
              <SelectGroup>
                <SelectItem value="NOT_CONFIRMED">
                  Set to Not Confirmed
                </SelectItem>
                <SelectItem value="FORCE_CONFIRMED">
                  Set to Force Confirmed
                </SelectItem>
                <SelectItem value="CONFIRMED">Set to Confirmed</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </PermissionGate>
        <PermissionGate permission="orders:update">
          <Select onValueChange={onPaymentStatusUpdate}>
            <SelectTrigger asChild>
              <DataTableActionBarAction
                size="icon"
                tooltip="Update payment status"
                isPending={getIsActionPending("update-payment")}
              >
                <CreditCard />
              </DataTableActionBarAction>
            </SelectTrigger>
            <SelectContent align="center">
              <SelectGroup>
                <SelectItem value="UNPAID">Mark as Unpaid</SelectItem>
                <SelectItem value="PAID">Mark as Paid</SelectItem>
                <SelectItem value="REFUNDED">Mark as Refunded</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </PermissionGate>
        <PermissionGate permission="orders:view">
          <DataTableActionBarAction
            size="icon"
            tooltip="Export orders"
            isPending={getIsActionPending("export")}
            onClick={onOrderExport}
          >
            <Download />
          </DataTableActionBarAction>
        </PermissionGate>
        {!isSellerContext && (
          <PermissionGate permission="orders:update">
            <DataTableActionBarAction
              size="icon"
              tooltip={
                canShip
                  ? "Send to processing"
                  : "Select confirmed orders to send to processing"
              }
              isPending={getIsActionPending("send-to-processing")}
              onClick={onSendToProcessing}
              disabled={!canShip}
            >
              <Truck />
            </DataTableActionBarAction>
          </PermissionGate>
        )}
        <PermissionGate permission="orders:cancel">
          <DataTableActionBarAction
            size="icon"
            tooltip={
              hasConfirmedOrders
                ? "Cannot delete confirmed orders"
                : hasForceConfirmedOrders
                  ? "Cannot delete force confirmed orders"
                  : "Delete orders"
            }
            isPending={getIsActionPending("delete")}
            onClick={onOrderDelete}
            disabled={hasConfirmedOrders || hasForceConfirmedOrders}
          >
            <Trash2 />
          </DataTableActionBarAction>
        </PermissionGate>
      </div>
    </DataTableActionBar>
  )
}
