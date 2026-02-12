"use client"

import * as React from "react"

import type { DataTableRowAction } from "@/types/data-table"
import type { OrderWithRelations } from "../../_components/orders-table-columns"
import type {
  getOrderPaymentStatusCounts,
  getOrderStatusCounts,
  getWarehousesForFilter,
  getInDeliveryOrdersWithoutDelivery,
} from "../../_lib/queries"

import { useDataTable } from "@/hooks/use-data-table"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { InDeliveryOrdersActionBar } from "./in-delivery-orders-action-bar"
import { getInDeliveryOrdersTableColumns } from "./in-delivery-orders-table-columns"

interface InDeliveryOrdersTableProps {
  promises: Promise<
    [
      Awaited<ReturnType<typeof getInDeliveryOrdersWithoutDelivery>>,
      Awaited<ReturnType<typeof getOrderStatusCounts>>,
      Awaited<ReturnType<typeof getOrderPaymentStatusCounts>>,
      Awaited<ReturnType<typeof getWarehousesForFilter>>,
    ]
  >
}

export function InDeliveryOrdersTable({
  promises,
}: InDeliveryOrdersTableProps) {
  const [
    { data, pageCount, totalCount },
    statusCounts,
    paymentStatusCounts,
    warehouseOptions,
  ] = React.use(promises)

  const [_rowAction, setRowAction] =
    React.useState<DataTableRowAction<OrderWithRelations> | null>(null)

  const columns = React.useMemo(
    () =>
      getInDeliveryOrdersTableColumns({
        statusCounts,
        paymentStatusCounts,
        setRowAction,
        warehouseOptions,
      }),
    [statusCounts, paymentStatusCounts, warehouseOptions]
  )

  const { table } = useDataTable({
    data: data as OrderWithRelations[],
    columns,
    pageCount,
    filteredRowCount: totalCount,
    totalRowCount: totalCount,
    enableAdvancedFilter: false,
    initialState: {
      sorting: [{ id: "createdAt", desc: true }],
      columnPinning: { right: ["actions"] },
      columnVisibility: {
        // Hidden columns by default
        seller: false,
        warehouseId: false,
        paymentStatus: false,
      },
    },
    getRowId: (originalRow) => originalRow.id.toString(),
    shallow: false,
    clearOnDefault: true,
  })

  return (
    <>
      <DataTable
        table={table}
        actionBar={<InDeliveryOrdersActionBar table={table} />}
      >
        <DataTableToolbar table={table}>
          <DataTableSortList table={table} align="end" />
        </DataTableToolbar>
      </DataTable>
    </>
  )
}
