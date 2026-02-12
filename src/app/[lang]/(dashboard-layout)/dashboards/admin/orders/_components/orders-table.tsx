"use client"

import * as React from "react"
import Link from "next/link"
import { Plus } from "lucide-react"

import type { DataTableRowAction } from "@/types/data-table"
import type {
  getOrderPaymentStatusCounts,
  getOrderStatusCounts,
  getOrders,
  getWarehousesForFilter,
} from "../_lib/queries"
import type { OrderWithRelations } from "./orders-table-columns"

import { useDataTable } from "@/hooks/use-data-table"
import { Button } from "@/components/ui/button"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { DeleteOrdersDialog } from "./delete-orders-dialog"
import { OrdersTableActionBar } from "./orders-table-action-bar"
import { getOrdersTableColumns } from "./orders-table-columns"

interface OrdersTableProps {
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

export function OrdersTable({
  promises,
  isWarehouseContext = false,
  isSellerContext = false,
}: OrdersTableProps) {
  const [
    { data, pageCount, totalCount },
    statusCounts,
    paymentStatusCounts,
    warehouseOptions,
  ] = React.use(promises)

  const [rowAction, setRowAction] =
    React.useState<DataTableRowAction<OrderWithRelations> | null>(null)

  const columns = React.useMemo(
    () =>
      getOrdersTableColumns({
        statusCounts,
        paymentStatusCounts,
        setRowAction,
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
      columnPinning: { right: ["actions"] },
    },
    getRowId: (originalRow) => originalRow.id.toString(),
    shallow: false,
    clearOnDefault: true,
  })

  return (
    <>
      <DataTable
        table={table}
        actionBar={
          <OrdersTableActionBar
            table={table}
            isSellerContext={isSellerContext}
          />
        }
      >
        <DataTableToolbar table={table}>
          <Button asChild size="sm" className="h-8">
            <Link
              href={
                isSellerContext
                  ? "/dashboards/seller/orders/new"
                  : isWarehouseContext
                    ? "/dashboards/warehouse/orders/new"
                    : "/dashboards/admin/orders/new"
              }
            >
              <Plus className="mr-2 size-4" />
              Create Order
            </Link>
          </Button>
          <DataTableSortList table={table} align="end" />
        </DataTableToolbar>
      </DataTable>
      <DeleteOrdersDialog
        open={rowAction?.variant === "delete"}
        onOpenChange={() => setRowAction(null)}
        orders={rowAction?.row.original ? [rowAction?.row.original] : []}
        showTrigger={false}
        onSuccess={() => rowAction?.row.toggleSelected(false)}
      />
    </>
  )
}
