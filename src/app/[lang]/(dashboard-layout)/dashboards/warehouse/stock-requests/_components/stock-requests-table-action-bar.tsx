"use client"

import * as React from "react"
import { SelectTrigger } from "@radix-ui/react-select"
import { toast } from "sonner"
import { Download, Trash2, FileText} from "lucide-react"

import type { Table } from "@tanstack/react-table"
import type { StockRequestTableData } from "./stock-requests-table-columns"

import { exportTableToCSV } from "@/lib/export"
import { StockRequestStatus} from "@prisma/client"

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
import { deleteStockRequests, updateStockRequestStatus } from "../_lib/actions"

const _actions = ["update-status", "export", "delete"] as const

type Action = (typeof _actions)[number]

interface StockRequestsTableActionBarProps {
  table: Table<StockRequestTableData>
}

export function StockRequestsTableActionBar({ table }: StockRequestsTableActionBarProps) {
  const rows = table.getFilteredSelectedRowModel().rows
  const [isPending, startTransition] = React.useTransition()
  const [currentAction, setCurrentAction] = React.useState<Action | null>(null)

  const getIsActionPending = React.useCallback(
    (action: Action) => isPending && currentAction === action,
    [isPending, currentAction]
  )

  const onStatusUpdate = React.useCallback(
    (status: StockRequestStatus) => {
      setCurrentAction("update-status")
      startTransition(async () => {
        const { success, error } = await updateStockRequestStatus({
          ids: rows.map((row) => row.original.id),
          status,
        })

        if (error) {
          toast.error(error)
          return
        }
        if (success) {
          toast.success(success)
        }
      })
    },
    [rows]
  )

  const onStockRequestExport = React.useCallback(() => {
    setCurrentAction("export")
    startTransition(() => {
      exportTableToCSV(table, {
        excludeColumns: ["select", "actions"],
        onlySelected: true,
      })
    })
  }, [table])

  const onStockRequestDelete = React.useCallback(() => {
    setCurrentAction("delete")
    startTransition(async () => {
      const { success, error } = await deleteStockRequests({
        ids: rows.map((row) => row.original.id),
      })

      if (error) {
        toast.error(error)
        return
      }
      table.toggleAllRowsSelected(false)
      if (success) {
        toast.success(success)
      }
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
        <Select
          onValueChange={(value: string) =>
            onStatusUpdate(value as StockRequestStatus)
          }
        >
          <SelectTrigger asChild>
            <DataTableActionBarAction
              size="icon"
              tooltip="Update status"
              isPending={getIsActionPending("update-status")}
            >
              <FileText />
            </DataTableActionBarAction>
          </SelectTrigger>
          <SelectContent align="center">
            <SelectGroup>
              <SelectItem value={StockRequestStatus.PENDING}>Set as Pending</SelectItem>
              <SelectItem value={StockRequestStatus.REVIEWING}>Set as Reviewing</SelectItem>
              <SelectItem value={StockRequestStatus.APPROVED}>Set as Approved</SelectItem>
              <SelectItem value={StockRequestStatus.PARTIALLY_APPROVED}>Set as Partially Approved</SelectItem>
              <SelectItem value={StockRequestStatus.REJECTED}>Set as Rejected</SelectItem>
              <SelectItem value={StockRequestStatus.FULFILLING}>Set as Fulfilling</SelectItem>
              <SelectItem value={StockRequestStatus.COMPLETED}>Set as Completed</SelectItem>
              <SelectItem value={StockRequestStatus.CANCELLED}>Set as Cancelled</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
        <DataTableActionBarAction
          size="icon"
          tooltip="Export stock requests"
          isPending={getIsActionPending("export")}
          onClick={onStockRequestExport}
        >
          <Download />
        </DataTableActionBarAction>
        <DataTableActionBarAction
          size="icon"
          tooltip="Delete stock requests"
          isPending={getIsActionPending("delete")}
          onClick={onStockRequestDelete}
        >
          <Trash2 />
        </DataTableActionBarAction>
      </div>
    </DataTableActionBar>
  )
}
