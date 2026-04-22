"use client"

import * as React from "react"
import { toast } from "sonner"
import { Download, PencilRuler, Trash2 } from "lucide-react"

import type { Table } from "@tanstack/react-table"
import type { CityWithRelations } from "../types"

import { exportTableToCSV } from "@/lib/export"

import { Separator } from "@/components/ui/separator"
import { PermissionGate } from "@/components/auth/permission-gate"
import {
  DataTableActionBar,
  DataTableActionBarAction,
  DataTableActionBarSelection,
} from "@/components/data-table/data-table-action-bar"
import { deleteCities } from "../_lib/actions"
import { BulkPricingUpdateDialog } from "./bulk-pricing-update-dialog"

const _actions = ["export", "delete"] as const

type Action = (typeof _actions)[number]

interface CitiesTableActionBarProps {
  table: Table<CityWithRelations>
}

export function CitiesTableActionBar({ table }: CitiesTableActionBarProps) {
  const rows = table.getFilteredSelectedRowModel().rows
  const [isPending, startTransition] = React.useTransition()
  const [currentAction, setCurrentAction] = React.useState<Action | null>(null)
  const [showBulkPricingDialog, setShowBulkPricingDialog] =
    React.useState(false)

  const getIsActionPending = React.useCallback(
    (action: Action) => isPending && currentAction === action,
    [isPending, currentAction]
  )

  const onExport = React.useCallback(() => {
    setCurrentAction("export")
    startTransition(() => {
      exportTableToCSV(table, {
        excludeColumns: ["select", "actions"],
        onlySelected: true,
      })
    })
  }, [table])

  const onDelete = React.useCallback(() => {
    setCurrentAction("delete")
    startTransition(async () => {
      const { error } = await deleteCities({
        ids: rows.map((row) => row.original.id),
      })

      if (error) {
        toast.error(error)
        return
      }

      table.toggleAllRowsSelected(false)
      toast.success("Cities deleted")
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
        <PermissionGate permission="delivery-fees:view">
          <DataTableActionBarAction
            size="icon"
            tooltip="Export cities"
            isPending={getIsActionPending("export")}
            onClick={onExport}
          >
            <Download />
          </DataTableActionBarAction>
        </PermissionGate>
        <PermissionGate permission="delivery-fees:manage">
          <DataTableActionBarAction
            size="icon"
            tooltip="Bulk pricing update"
            onClick={() => setShowBulkPricingDialog(true)}
          >
            <PencilRuler />
          </DataTableActionBarAction>

          <DataTableActionBarAction
            size="icon"
            tooltip="Delete cities"
            isPending={getIsActionPending("delete")}
            onClick={onDelete}
          >
            <Trash2 />
          </DataTableActionBarAction>
        </PermissionGate>
      </div>

      <BulkPricingUpdateDialog
        open={showBulkPricingDialog}
        onOpenChange={setShowBulkPricingDialog}
        selectedCityIds={rows.map((row) => row.original.id)}
      />
    </DataTableActionBar>
  )
}
