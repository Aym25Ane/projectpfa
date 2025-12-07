"use client"

import * as React from "react"

import type {
  getPOSSalePaymentMethodCounts,
  getPOSSaleStatusCounts,
  getPOSSales,
} from "../_lib/queries"
import type {
  POSSaleRowAction,
  POSSaleWithRelations,
} from "./pos-sales-table-columns"

import { useDataTable } from "@/hooks/use-data-table"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { getPOSSalesTableColumns } from "./pos-sales-table-columns"
import { ReturnSaleDialog } from "./return-sale-dialog"

interface POSSalesTableProps {
  promises: Promise<
    [
      Awaited<ReturnType<typeof getPOSSales>>,
      Awaited<ReturnType<typeof getPOSSaleStatusCounts>>,
      Awaited<ReturnType<typeof getPOSSalePaymentMethodCounts>>,
    ]
  >
}

export function POSSalesTable({ promises }: POSSalesTableProps) {
  const [{ data, pageCount }, statusCounts, paymentMethodCounts] =
    React.use(promises)

  const [rowAction, setRowAction] = React.useState<POSSaleRowAction | null>(
    null
  )

  const columns = React.useMemo(
    () =>
      getPOSSalesTableColumns({
        statusCounts,
        paymentMethodCounts,
        setRowAction,
      }),
    [statusCounts, paymentMethodCounts]
  )

  const { table } = useDataTable({
    data: data as POSSaleWithRelations[],
    columns,
    pageCount,
    enableAdvancedFilter: false,
    initialState: {
      sorting: [{ id: "createdAt", desc: true }],
      columnPinning: { right: ["actions"] },
    },
    getRowId: (originalRow) => originalRow.id.toString(),
    shallow: false,
    clearOnDefault: true,
  })

  return (
    <>
      <DataTable table={table}>
        <DataTableToolbar table={table}>
          <DataTableSortList table={table} align="end" />
        </DataTableToolbar>
      </DataTable>
      <ReturnSaleDialog
        open={rowAction?.variant === "return"}
        onOpenChange={() => setRowAction(null)}
        sale={rowAction?.row.original ?? null}
      />
    </>
  )
}
