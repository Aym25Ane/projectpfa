"use client"

import * as React from "react"
import { returnToConfirmed } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/actions"
import { toast } from "sonner"
import { AlertTriangle, ArrowLeft, Download, Loader2 } from "lucide-react"

import type { OrderWithRelations } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_components/orders-table-columns"
import type { Table } from "@tanstack/react-table"

import { exportTableToCSV } from "@/lib/export"
import { getErrorMessage } from "@/lib/handle-error"

import { Button } from "@/components/ui/button"
import { PermissionGate } from "@/components/auth/permission-gate"
import { DataTableActionBar } from "@/components/data-table/data-table-action-bar"

interface WarehouseInDeliveryOrdersActionBarProps {
  table: Table<OrderWithRelations>
}

export function WarehouseInDeliveryOrdersActionBar({
  table,
}: WarehouseInDeliveryOrdersActionBarProps) {
  const rows = table.getFilteredSelectedRowModel().rows
  const [isPending, startTransition] = React.useTransition()
  const [currentAction, setCurrentAction] = React.useState<"return" | null>(
    null
  )

  return (
    <DataTableActionBar table={table} visible={rows.length > 0}>
      <div className="flex items-center gap-2">
        <PermissionGate permission="orders:update">
          <Button
            variant="default"
            size="sm"
            disabled={isPending}
            onClick={() => {
              setCurrentAction("return")
              startTransition(async () => {
                const ids = rows.map((row) => row.original.id)
                const { error } = await returnToConfirmed({ ids })

                if (error) {
                  toast.error(getErrorMessage(error))
                  return
                }

                toast.success(
                  `${ids.length} order(s) returned to confirmed. You can now send them to delivery properly.`
                )
                table.toggleAllRowsSelected(false)
              })
            }}
          >
            {isPending && currentAction === "return" ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <ArrowLeft className="mr-2 size-4" />
            )}
            Return to Confirmed
          </Button>
        </PermissionGate>

        <PermissionGate permission="orders:view">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              exportTableToCSV(table, {
                filename: "in-delivery-unassigned-orders",
                excludeColumns: ["select", "actions"],
              })
            }
          >
            <Download className="mr-2 size-4" />
            Export
          </Button>
        </PermissionGate>
      </div>

      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <AlertTriangle className="size-4 text-amber-600" />
        <span>{rows.length} unassigned order(s) selected</span>
      </div>
    </DataTableActionBar>
  )
}
