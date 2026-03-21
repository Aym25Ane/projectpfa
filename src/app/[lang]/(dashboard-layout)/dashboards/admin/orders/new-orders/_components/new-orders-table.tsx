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

import { localizeHrefForCurrentPathname } from "@/lib/i18n"

import { useDataTable } from "@/hooks/use-data-table"
import { Button } from "@/components/ui/button"
import { DeleteOrdersDialog } from "../../_components/delete-orders-dialog"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { NewOrdersActionBar } from "./new-orders-action-bar"
import { getNewOrdersTableColumns } from "./new-orders-table-columns"

interface NewOrdersTableProps {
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
  dictionary?: {
    table?: Record<string, any>
    actionBar?: Record<string, any>
    deleteDialog?: Record<string, any>
    sendToProcessingDialog?: Record<string, any>
    confirmOrdersDialog?: Record<string, any>
    dataTable?: Record<string, any>
  }
}

export function NewOrdersTable({
  promises,
  isWarehouseContext = false,
  isSellerContext = false,
  dictionary,
}: NewOrdersTableProps) {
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
      getNewOrdersTableColumns({
        statusCounts,
        paymentStatusCounts,
        setRowAction,
        warehouseOptions,
        isWarehouseContext,
        isSellerContext,
        dictionary: dictionary?.table,
      }),
    [
      statusCounts,
      paymentStatusCounts,
      warehouseOptions,
      isWarehouseContext,
      isSellerContext,
      dictionary,
    ]
  )

  const { table } = useDataTable({
    data,
    columns,
    pageCount,
    filteredRowCount: totalCount,
    totalRowCount: totalCount,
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
    shallow: false,
    clearOnDefault: true,
  })

  // Determine dashboard path based on context
  const dashboardPath = isSellerContext
    ? "seller"
    : isWarehouseContext
      ? "warehouse"
      : "admin"

  return (
    <>
      <DataTable table={table} labels={dictionary?.dataTable}>
        <DataTableToolbar table={table}>
          {!isSellerContext && <DataTableSortList table={table} />}
          <Button asChild size="sm">
            <Link
              href={localizeHrefForCurrentPathname(
                `/dashboards/${dashboardPath}/orders/new`
              )}
            >
              <Plus className="mr-2 size-4" />
              {dictionary?.table?.createOrder ?? "Create Order"}
            </Link>
          </Button>
        </DataTableToolbar>
        <NewOrdersActionBar
          table={table}
          isSellerContext={isSellerContext}
          dictionary={dictionary?.actionBar}
          sendToProcessingDictionary={dictionary?.sendToProcessingDialog}
          confirmOrdersDictionary={dictionary?.confirmOrdersDialog}
        />
      </DataTable>
      <DeleteOrdersDialog
        open={rowAction?.variant === "delete"}
        onOpenChange={() => setRowAction(null)}
        orders={rowAction?.row?.original ? [rowAction.row.original] : []}
        showTrigger={false}
        onSuccess={() => rowAction?.row?.toggleSelected(false)}
        dictionary={dictionary?.deleteDialog}
      />
    </>
  )
}
