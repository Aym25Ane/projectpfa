"use client"

import * as React from "react"

import type { OrderWithRelations } from "../../orders/_components/orders-table-columns"
import type {
  getOrderPaymentStatusCounts,
  getOrderStatusCounts,
  getOrders,
  getWarehousesForFilter,
} from "../../orders/_lib/queries"

import { useDataTable } from "@/hooks/use-data-table"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { getShippedOrdersTableColumns } from "./shipped-orders-table-columns"

interface ShippedOrdersTableProps {
  promises: Promise<
    [
      Awaited<ReturnType<typeof getOrders>>,
      Awaited<ReturnType<typeof getOrderStatusCounts>>,
      Awaited<ReturnType<typeof getOrderPaymentStatusCounts>>,
      Awaited<ReturnType<typeof getWarehousesForFilter>>,
    ]
  >
  isWarehouseContext?: boolean
  isSellerContext?: boolean
}

export function ShippedOrdersTable({
  promises,
  isWarehouseContext = false,
  isSellerContext = false,
}: ShippedOrdersTableProps) {
  const [
    { data, pageCount, totalCount },
    statusCounts,
    paymentStatusCounts,
    warehouseOptions,
  ] = React.use(promises)

  const columns = React.useMemo(
    () =>
      getShippedOrdersTableColumns({
        statusCounts,
        paymentStatusCounts,
        warehouseOptions,
        isWarehouseContext,
        isSellerContext,
      }),
    [
      statusCounts,
      paymentStatusCounts,
      warehouseOptions,
      isWarehouseContext,
      isSellerContext,
    ]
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
    },
    getRowId: (originalRow) => originalRow.id.toString(),
    shallow: false,
    clearOnDefault: true,
  })

  return (
    <DataTable table={table}>
      <DataTableToolbar table={table}>
        <DataTableSortList table={table} align="end" />
      </DataTableToolbar>
    </DataTable>
  )
}
