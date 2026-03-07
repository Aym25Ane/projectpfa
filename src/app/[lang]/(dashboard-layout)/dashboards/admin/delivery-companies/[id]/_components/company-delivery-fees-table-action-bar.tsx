"use client"

import * as React from "react"
import { toast } from "sonner"
import { DollarSign, Download, Trash2 } from "lucide-react"

import type { Table } from "@tanstack/react-table"
import type { DeliveryFeeWithRelations } from "../../../deliveryFee/types"

import { exportTableToCSV } from "@/lib/export"

import { Separator } from "@/components/ui/separator"
import { PermissionGate } from "@/components/auth/permission-gate"
import {
  DataTableActionBar,
  DataTableActionBarAction,
  DataTableActionBarSelection,
} from "@/components/data-table/data-table-action-bar"
import { deleteDeliveryFees } from "../../../deliveryFee/_lib/actions"
import { BulkPricingUpdateDialog } from "./bulk-pricing-update-dialog"

const _actions = ["export", "delete", "update-pricing"] as const

type Action = (typeof _actions)[number]

interface CompanyDeliveryFeesTableActionBarProps {
  table: Table<DeliveryFeeWithRelations>
}

export function CompanyDeliveryFeesTableActionBar({
  table,
}: CompanyDeliveryFeesTableActionBarProps) {
  const rows = table.getFilteredSelectedRowModel().rows
  const [isPending, startTransition] = React.useTransition()
  const [currentAction, setCurrentAction] = React.useState<Action | null>(null)
  const [showPricingDialog, setShowPricingDialog] = React.useState(false)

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
      const { error } = await deleteDeliveryFees({
        ids: rows.map((row) => row.original.id),
      })

      if (error) {
        toast.error(error)
        return
      }

      table.toggleAllRowsSelected(false)
      toast.success("Cities deleted successfully")
    })
  }, [rows, table])

  return (
    <>
      <DataTableActionBar table={table} visible={rows.length > 0}>
        <DataTableActionBarSelection table={table} />
        <Separator orientation="vertical" className="hidden h-5 sm:block" />
        <div className="flex items-center gap-1.5">
          <PermissionGate permission="delivery-fees:manage">
            <DataTableActionBarAction
              size="icon"
              tooltip="Update pricing"
              isPending={getIsActionPending("update-pricing")}
              onClick={() => setShowPricingDialog(true)}
            >
              <DollarSign />
            </DataTableActionBarAction>
          </PermissionGate>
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
              tooltip="Delete cities"
              isPending={getIsActionPending("delete")}
              onClick={onDelete}
            >
              <Trash2 className="text-destructive" />
            </DataTableActionBarAction>
          </PermissionGate>
        </div>
      </DataTableActionBar>

      <BulkPricingUpdateDialog
        open={showPricingDialog}
        onOpenChange={setShowPricingDialog}
        selectedIds={rows.map((row) => row.original.id)}
        onSuccess={() => table.toggleAllRowsSelected(false)}
      />
    </>
  )
}
