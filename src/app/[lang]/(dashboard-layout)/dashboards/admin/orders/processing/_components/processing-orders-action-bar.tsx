"use client"

import * as React from "react"
import { sendOrdersToDelivery } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/delivery-actions"
import { toast } from "sonner"
import { ArrowLeft, Download, Loader2, Truck } from "lucide-react"

import type { Table } from "@tanstack/react-table"
import type { OrderWithRelations } from "../../_components/orders-table-columns"

import { exportTableToCSV } from "@/lib/export"
import { getErrorMessage } from "@/lib/handle-error"

import { Button } from "@/components/ui/button"
import { DataTableActionBar } from "@/components/data-table/data-table-action-bar"
import { returnToConfirmed } from "../../_lib/actions"

interface ProcessingOrdersActionBarProps {
  table: Table<OrderWithRelations>
}

export function ProcessingOrdersActionBar({
  table,
}: ProcessingOrdersActionBarProps) {
  const rows = table.getFilteredSelectedRowModel().rows
  const [isPending, startTransition] = React.useTransition()
  const [currentAction, setCurrentAction] = React.useState<
    "return" | "delivery" | null
  >(null)

  return (
    <DataTableActionBar table={table} visible={rows.length > 0}>
      <div className="flex items-center gap-2">
        <Button
          variant="default"
          size="sm"
          disabled={isPending}
          onClick={() => {
            setCurrentAction("delivery")
            startTransition(async () => {
              const ids = rows.map((row) => row.original.id)
              const result = await sendOrdersToDelivery({
                orderIds: ids,
              })

              if (!result.success) {
                toast.error(result.error ?? "Failed to send to delivery")
                return
              }

              const { created, errors } = result.data!

              if (errors.length > 0) {
                errors.forEach((err) => toast.warning(err))
              }

              if (created > 0) {
                toast.success(`${created} order(s) sent to delivery`)
                table.toggleAllRowsSelected(false)
              }
            })
          }}
        >
          {isPending && currentAction === "delivery" ? (
            <Loader2 className="mr-2 size-4 animate-spin" />
          ) : (
            <Truck className="mr-2 size-4" />
          )}
          Send to Delivery
        </Button>

        <Button
          variant="outline"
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

              toast.success(`${ids.length} order(s) returned to confirmed`)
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

        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            exportTableToCSV(table, {
              filename: "processing-orders",
              excludeColumns: ["select", "actions"],
            })
          }
        >
          <Download className="mr-2 size-4" />
          Export
        </Button>
      </div>

      <span className="text-sm text-muted-foreground">
        {rows.length} order(s) selected
      </span>
    </DataTableActionBar>
  )
}
