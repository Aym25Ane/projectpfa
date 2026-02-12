"use client"

import * as React from "react"

import type { DataTableRowAction } from "@/types/data-table"
import type { OrderWithRelations } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_components/orders-table-columns"
import type {
  getOrderPaymentStatusCounts,
  getOrderStatusCounts,
  getWarehousesForFilter,
  getInDeliveryOrdersWithoutDelivery,
} from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/queries"

import { useDataTable } from "@/hooks/use-data-table"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { WarehouseInDeliveryOrdersActionBar } from "./warehouse-in-delivery-orders-action-bar"
import { getWarehouseInDeliveryOrdersTableColumns } from "./warehouse-in-delivery-orders-table-columns"

interface WarehouseInDeliveryOrdersTableProps {
  promises: Promise<
    [
      Awaited<ReturnType<typeof getInDeliveryOrdersWithoutDelivery>>,
      Awaited<ReturnType<typeof getOrderStatusCounts>>,
      Awaited<ReturnType<typeof getOrderPaymentStatusCounts>>,
      Awaited<ReturnType<typeof getWarehousesForFilter>>,
    ]
  >
}

export function WarehouseInDeliveryOrdersTable({
  promises,
}: WarehouseInDeliveryOrdersTableProps) {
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
      getWarehouseInDeliveryOrdersTableColumns({
        statusCounts,
        paymentStatusCounts,
        setRowAction,
        _warehouseOptions: warehouseOptions,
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
        actionBar={<WarehouseInDeliveryOrdersActionBar table={table} />}
      >
        <DataTableToolbar table={table}>
          <DataTableSortList table={table} align="end" />
        </DataTableToolbar>
      </DataTable>
    </>
  )
}
