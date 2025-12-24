"use client"

import * as React from "react"
import { toast } from "sonner"
import { ArrowLeft, Download, Loader2 } from "lucide-react"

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

  return (
    <DataTableActionBar table={table} visible={rows.length > 0}>
      <div className="flex items-center gap-2">
        <Button
          variant="default"
          size="sm"
          disabled={isPending}
          onClick={() => {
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
          {isPending ? (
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
