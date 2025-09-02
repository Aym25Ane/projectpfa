"use client"

import * as React from "react"
import type {
  getStockRequests,
  getStockRequestStatusCounts,
  getStockRequestPriorityCounts,
  getStockRequestSourceTypeCounts,
  getRequestingWarehouses,
  getSourceWarehouses,
} from "../_lib/queries"

import { useDataTable } from "@/hooks/use-data-table"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { 
  getStockRequestsTableColumns
} from "./stock-requests-table-columns"
import { StockRequestsTableActionBar } from "./stock-requests-table-action-bar"
import { DeleteStockRequestsDialog } from "./delete-stock-requests-dialog"
import { 
  ReviewStockRequestsDialog, 
  FulfillStockRequestsDialog 
} from "./review-stock-requests-dialogs"
import type { 
  StockRequestRowAction, 
  StockRequestTableConfig,
} from "../_lib/types"

interface StockRequestsTableProps {
  promises: Promise<
    [
      Awaited<ReturnType<typeof getStockRequests>>,
      Awaited<ReturnType<typeof getStockRequestStatusCounts>>,
      Awaited<ReturnType<typeof getStockRequestPriorityCounts>>,
      Awaited<ReturnType<typeof getStockRequestSourceTypeCounts>>,
      Awaited<ReturnType<typeof getRequestingWarehouses>>,
      Awaited<ReturnType<typeof getSourceWarehouses>>,
    ]
  >
  config: StockRequestTableConfig
}

export function StockRequestsTable({ promises, config }: StockRequestsTableProps) {
  const [
    { data, pageCount }, 
    statusCounts, 
    priorityCounts, 
    sourceTypeCounts,
    requestingWarehouses,
    sourceWarehouses
  ] = React.use(promises)

  const [rowAction, setRowAction] =
    React.useState<StockRequestRowAction | null>(null)

  const columns = React.useMemo(
    () =>
      getStockRequestsTableColumns({
        statusCounts,
        priorityCounts,
        sourceTypeCounts,
        requestingWarehouses,
        sourceWarehouses,
        setRowAction,
        config,
      }),
    [statusCounts, priorityCounts, sourceTypeCounts, requestingWarehouses, sourceWarehouses, config]
  )

  const { table } = useDataTable({
    data,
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
        actionBar={<StockRequestsTableActionBar table={table} />}
      >
        <DataTableToolbar table={table}>
          <DataTableSortList table={table} align="end" />
        </DataTableToolbar>
      </DataTable>
      
      {/* Admin-only dialogs */}
      {config.showAdminActions && (
        <>
          {/* Delete Dialog */}
          <DeleteStockRequestsDialog
            open={rowAction?.variant === "delete"}
            onOpenChange={() => setRowAction(null)}
            stockRequests={rowAction?.row.original ? [rowAction?.row.original] : []}
            showTrigger={false}
            onSuccess={() => rowAction?.row.toggleSelected(false)}
          />
          
          {/* Approve Dialog */}
          <ReviewStockRequestsDialog
            variant="approve"
            open={rowAction?.variant === "approve"}
            onOpenChange={() => setRowAction(null)}
            stockRequests={rowAction?.row.original ? [rowAction?.row.original] : []}
            showTrigger={false}
            onSuccess={() => rowAction?.row.toggleSelected(false)}
          />
          
          {/* Reject Dialog */}
          <ReviewStockRequestsDialog
            variant="reject"
            open={rowAction?.variant === "reject"}
            onOpenChange={() => setRowAction(null)}
            stockRequests={rowAction?.row.original ? [rowAction?.row.original] : []}
            showTrigger={false}
            onSuccess={() => rowAction?.row.toggleSelected(false)}
          />
          
          {/* Fulfill Dialog */}
          <FulfillStockRequestsDialog
            open={rowAction?.variant === "fulfill"}
            onOpenChange={() => setRowAction(null)}
            stockRequests={rowAction?.row.original ? [rowAction?.row.original] : []}
            showTrigger={false}
            onSuccess={() => rowAction?.row.toggleSelected(false)}
          />
        </>
      )}
      
      {/* Warehouse-specific dialogs could go here */}
      {config.showWarehouseActions && (
        <>
          {/* Add warehouse-specific dialogs if needed */}
        </>
      )}
    </>
  )
}
