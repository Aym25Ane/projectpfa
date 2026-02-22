"use client"

import * as React from "react"
import { SelectTrigger } from "@radix-ui/react-select"
import { toast } from "sonner"
import { Download, ToggleLeft, Trash2 } from "lucide-react"

import type { Table } from "@tanstack/react-table"
import type { DeliveryFeeWithRelations } from "../types"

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
import { deleteDeliveryFees, updateDeliveryFees } from "../_lib/actions"

const _actions = ["update-default", "export", "delete"] as const

type Action = (typeof _actions)[number]

interface DeliveryFeesTableActionBarProps {
  table: Table<DeliveryFeeWithRelations>
}

export function DeliveryFeesTableActionBar({
  table,
}: DeliveryFeesTableActionBarProps) {
  const rows = table.getFilteredSelectedRowModel().rows
  const [isPending, startTransition] = React.useTransition()
  const [currentAction, setCurrentAction] = React.useState<Action | null>(null)

  const getIsActionPending = React.useCallback(
    (action: Action) => isPending && currentAction === action,
    [isPending, currentAction]
  )

  const onDefaultUpdate = React.useCallback(
    (isDefault: boolean) => {
      setCurrentAction("update-default")
      startTransition(async () => {
        const { error } = await updateDeliveryFees({
          ids: rows.map((row) => row.original.id),
          isDefault,
        })

        if (error) {
          toast.error(error)
          return
        }
        toast.success(
          `Delivery fees ${isDefault ? "set as default" : "removed from default"}`
        )
      })
    },
    [rows]
  )

  const onDeliveryFeeExport = React.useCallback(() => {
    setCurrentAction("export")
    startTransition(() => {
      exportTableToCSV(table, {
        excludeColumns: ["select", "actions"],
        onlySelected: true,
      })
    })
  }, [table])

  const onDeliveryFeeDelete = React.useCallback(() => {
    setCurrentAction("delete")
    startTransition(async () => {
      const { error } = await deleteDeliveryFees({
        ids: rows.map((row) => row.original.id),
      })

      if (error) {
        toast.error(error)
        return
      }
      table.toggleAllRowsSelected(false)
      toast.success("Delivery fees deleted")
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
        <PermissionGate permission="delivery-fees:manage">
          <Select
            onValueChange={(value: string) =>
              onDefaultUpdate(value === "default")
            }
          >
            <SelectTrigger asChild>
              <DataTableActionBarAction
                size="icon"
                tooltip="Update default status"
                isPending={getIsActionPending("update-default")}
              >
                <ToggleLeft />
              </DataTableActionBarAction>
            </SelectTrigger>
            <SelectContent align="center">
              <SelectGroup>
                <SelectItem value="default">Set as Default</SelectItem>
                <SelectItem value="not-default">Remove Default</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>

          <DataTableActionBarAction
            size="icon"
            tooltip="Delete delivery fees"
            isPending={getIsActionPending("delete")}
            onClick={onDeliveryFeeDelete}
          >
            <Trash2 />
          </DataTableActionBarAction>
        </PermissionGate>

        <PermissionGate permission="delivery-fees:view">
          <DataTableActionBarAction
            size="icon"
            tooltip="Export delivery fees"
            isPending={getIsActionPending("export")}
            onClick={onDeliveryFeeExport}
          >
            <Download />
          </DataTableActionBarAction>
        </PermissionGate>
      </div>
    </DataTableActionBar>
  )
}
