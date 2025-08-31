"use client"

import * as React from "react"
import { SelectTrigger } from "@radix-ui/react-select"
import { toast } from "sonner"
import { Download, Trash2, Package, CreditCard } from "lucide-react"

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
import {
  DataTableActionBar,
  DataTableActionBarAction,
  DataTableActionBarSelection,
} from "@/components/data-table/data-table-action-bar"
import { deleteOrders, updateOrders } from "../_lib/actions"

const _actions = ["update-status", "update-payment", "export", "delete"] as const

type Action = (typeof _actions)[number]

interface OrdersTableActionBarProps {
  table: Table<OrderWithRelations>
}

export function OrdersTableActionBar({ table }: OrdersTableActionBarProps) {
  const rows = table.getFilteredSelectedRowModel().rows
  const [isPending, startTransition] = React.useTransition()
  const [currentAction, setCurrentAction] = React.useState<Action | null>(null)

  // Check if any selected orders are confirmed (to disable delete)
  const hasConfirmedOrders = React.useMemo(() => {
    return rows.some(row => row.original.status === 'CONFIRMED')
  }, [rows])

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
        toast.success(`Payment status updated to ${paymentStatus.toLowerCase()}`)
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
      toast.error("Cannot delete confirmed orders. Only pending orders can be deleted.")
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

  return (
    <DataTableActionBar table={table} visible={rows.length > 0}>
      <DataTableActionBarSelection table={table} />
      <Separator
        orientation="vertical"
        className="hidden data-[orientation=vertical]:h-5 sm:block"
      />
      <div className="flex items-center gap-1.5">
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
              <SelectItem value="PENDING">Set to Pending</SelectItem>
              <SelectItem value="CONFIRMED">Set to Confirmed</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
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
          tooltip={hasConfirmedOrders ? "Cannot delete confirmed orders" : "Delete orders"}
          isPending={getIsActionPending("delete")}
          onClick={onOrderDelete}
          disabled={hasConfirmedOrders}
        >
          <Trash2 />
        </DataTableActionBarAction>
      </div>
    </DataTableActionBar>
  )
}
