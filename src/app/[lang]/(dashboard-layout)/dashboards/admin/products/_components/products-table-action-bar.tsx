"use client"

import * as React from "react"
import { ProductStatus } from "@prisma/client"
import { SelectTrigger } from "@radix-ui/react-select"
import { toast } from "sonner"
import { Archive, Download, Package } from "lucide-react"

import type { DictionaryType } from "@/lib/get-dictionary"
import type { Table } from "@tanstack/react-table"
import type { ProductTableData } from "./products-table-columns"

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
import { archiveProducts, updateProductStatus } from "../_lib/actions"

const _actions = ["update-status", "export", "archive"] as const

type Action = (typeof _actions)[number]

interface ProductsTableActionBarProps {
  table: Table<ProductTableData>
  dictionary: DictionaryType["adminDashboard"]["products"]["list"]
}

export function ProductsTableActionBar({
  table,
  dictionary,
}: ProductsTableActionBarProps) {
  const rows = table.getFilteredSelectedRowModel().rows
  const [isPending, startTransition] = React.useTransition()
  const [currentAction, setCurrentAction] = React.useState<Action | null>(null)

  const getIsActionPending = React.useCallback(
    (action: Action) => isPending && currentAction === action,
    [isPending, currentAction]
  )

  const onStatusUpdate = React.useCallback(
    (status: ProductStatus) => {
      setCurrentAction("update-status")
      startTransition(async () => {
        const { success, error } = await updateProductStatus({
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

  const onProductExport = React.useCallback(() => {
    setCurrentAction("export")
    startTransition(() => {
      exportTableToCSV(table, {
        excludeColumns: ["select", "actions"],
        onlySelected: true,
      })
    })
  }, [table])

  const onProductArchive = React.useCallback(() => {
    setCurrentAction("archive")
    startTransition(async () => {
      const { success, error } = await archiveProducts({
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
        <PermissionGate permission="products:update">
          <Select
            onValueChange={(value: string) =>
              onStatusUpdate(value as ProductStatus)
            }
          >
            <SelectTrigger asChild>
              <DataTableActionBarAction
                size="icon"
                tooltip={dictionary.actions.updateStatus}
                isPending={getIsActionPending("update-status")}
              >
                <Package />
              </DataTableActionBarAction>
            </SelectTrigger>
            <SelectContent align="center">
              <SelectGroup>
                <SelectItem value={ProductStatus.DRAFT}>
                  {dictionary.actions.setStatusAsDraft}
                </SelectItem>
                <SelectItem value={ProductStatus.AVAILABLE}>
                  {dictionary.actions.setStatusAsAvailable}
                </SelectItem>
                <SelectItem value={ProductStatus.SOLD_OUT}>
                  {dictionary.actions.setStatusAsSoldOut}
                </SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </PermissionGate>
        <PermissionGate permission="products:view">
          <DataTableActionBarAction
            size="icon"
            tooltip={dictionary.actions.exportProducts}
            isPending={getIsActionPending("export")}
            onClick={onProductExport}
          >
            <Download />
          </DataTableActionBarAction>
        </PermissionGate>
        <PermissionGate permission="products:delete">
          <DataTableActionBarAction
            size="icon"
            tooltip="Archive selected products"
            isPending={getIsActionPending("archive")}
            onClick={onProductArchive}
          >
            <Archive />
          </DataTableActionBarAction>
        </PermissionGate>
      </div>
    </DataTableActionBar>
  )
}
