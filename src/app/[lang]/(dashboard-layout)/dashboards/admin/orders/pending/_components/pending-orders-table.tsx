"use client"

import * as React from "react"
import Link from "next/link"
import { Plus } from "lucide-react"

import type { DataTableRowAction } from "@/types/data-table"
import type { OrderWithRelations } from "../../_components/orders-table-columns"
import type {
  getOrderPaymentStatusCounts,
  getOrderStatusCounts,
  getOrders,
  getWarehousesForFilter,
} from "../../_lib/queries"

import { useDataTable } from "@/hooks/use-data-table"
import { Button } from "@/components/ui/button"
import { DeleteOrdersDialog } from "../../_components/delete-orders-dialog"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { PendingOrdersActionBar } from "./pending-orders-action-bar"
import { getPendingOrdersTableColumns } from "./pending-orders-table-columns"

interface PendingOrdersTableProps {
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

export function PendingOrdersTable({
  promises,
  isWarehouseContext = false,
  isSellerContext = false,
}: PendingOrdersTableProps) {
  const [
    { data, pageCount },
    statusCounts,
    paymentStatusCounts,
    warehouseOptions,
  ] = React.use(promises)

  const [rowAction, setRowAction] =
    React.useState<DataTableRowAction<OrderWithRelations> | null>(null)

  const columns = React.useMemo(
    () =>
      getPendingOrdersTableColumns({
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
          !isSellerContext ? (
            <PendingOrdersActionBar table={table} />
          ) : undefined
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
