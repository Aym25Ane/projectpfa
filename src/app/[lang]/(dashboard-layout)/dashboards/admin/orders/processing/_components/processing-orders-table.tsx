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
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { EditOrderItemPricesDialog } from "./edit-order-item-prices-dialog"
import { ProcessingOrdersActionBar } from "./processing-orders-action-bar"
import { getProcessingOrdersTableColumns } from "./processing-orders-table-columns"

interface ProcessingOrdersTableProps {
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
  dictionary?: Record<string, any>
}

export function ProcessingOrdersTable({
  promises,
  isWarehouseContext = false,
  isSellerContext = false,
  dictionary,
}: ProcessingOrdersTableProps) {
  const [
    { data, pageCount, totalCount },
    statusCounts,
    paymentStatusCounts,
    warehouseOptions,
  ] = React.use(promises)

  const [_rowAction, setRowAction] =
    React.useState<DataTableRowAction<OrderWithRelations> | null>(null)
  const [priceDialogOrder, setPriceDialogOrder] =
    React.useState<OrderWithRelations | null>(null)

  const columns = React.useMemo(
    () =>
      getProcessingOrdersTableColumns({
        statusCounts,
        paymentStatusCounts,
        setRowAction,
        warehouseOptions,
        isWarehouseContext,
        isSellerContext,
        onEditPrices: (order) => setPriceDialogOrder(order),
        dictionary: dictionary?.processingTable,
      }),
    [
      statusCounts,
      paymentStatusCounts,
      warehouseOptions,
      isWarehouseContext,
      isSellerContext,
      setPriceDialogOrder,
      dictionary,
    ]
  )

  const pageSizeOptions = React.useMemo(() => {
    const base = [10, 20, 30, 50]
    const allRows = totalCount

    if (allRows > 0) {
      return Array.from(new Set([...base, allRows])).sort((a, b) => a - b)
    }

    return base
  }, [totalCount])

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
        pageSizeOptions={pageSizeOptions}
        labels={dictionary?.dataTable}
        actionBar={
          !isSellerContext ? (
            <ProcessingOrdersActionBar
              table={table}
              dictionary={dictionary?.processingActionBar}
            />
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
              {dictionary?.createOrder ?? "Create Order"}
            </Link>
          </Button>
          {!isSellerContext && <DataTableSortList table={table} align="end" />}
        </DataTableToolbar>
      </DataTable>

      <EditOrderItemPricesDialog
        order={priceDialogOrder}
        open={Boolean(priceDialogOrder)}
        onOpenChange={(open) => {
          if (!open) {
            setPriceDialogOrder(null)
          }
        }}
        dictionary={dictionary?.editPricesDialog}
      />
    </>
  )
}
