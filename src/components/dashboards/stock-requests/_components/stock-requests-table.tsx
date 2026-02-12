"use client"

import * as React from "react"

import type {
  getRequestingWarehouses,
  getSourceWarehouses,
  getStockRequestPriorityCounts,
  getStockRequestSourceTypeCounts,
  getStockRequestStatusCounts,
  getStockRequests,
} from "../_lib/queries"
import type {
  StockRequestRowAction,
  StockRequestTableConfig,
} from "../_lib/types"

import { useDataTable } from "@/hooks/use-data-table"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { ApproveStockRequestDialog } from "./approve-stock-request-dialog"
import { CompleteStockRequestDialog } from "./complete-stock-request-dialog"
import { DeleteStockRequestsDialog } from "./delete-stock-requests-dialog"
import { FulfillStockRequestDialog } from "./fulfill-stock-request-dialog"
import { PartialApprovalDialog } from "./partial-approval-dialog"
import { RejectStockRequestDialog } from "./reject-stock-request-dialog"
import { ReviewStockRequestDialog } from "./review-stock-request-dialog"
import { StockRequestsTableActionBar } from "./stock-requests-table-action-bar"
import { getStockRequestsTableColumns } from "./stock-requests-table-columns"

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

export function StockRequestsTable({
  promises,
  config,
}: StockRequestsTableProps) {
  const [
    { data, pageCount, totalCount },
    statusCounts,
    priorityCounts,
    sourceTypeCounts,
    requestingWarehouses,
    sourceWarehouses,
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
    [
      statusCounts,
      priorityCounts,
      sourceTypeCounts,
      requestingWarehouses,
      sourceWarehouses,
      config,
    ]
  )

  const { table } = useDataTable({
    data,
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
          <StockRequestsTableActionBar
            table={table}
            config={config}
            setRowAction={setRowAction}
          />
        }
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
            stockRequests={
              rowAction?.row.original ? [rowAction?.row.original] : []
            }
            showTrigger={false}
            onSuccess={() => rowAction?.row.toggleSelected(false)}
          />
        </>
      )}

      {/* All action dialogs for both admin and warehouse contexts */}
      {(config.showWarehouseActions || config.showAdminActions) && (
        <>
          {/* Review Dialog */}
          <ReviewStockRequestDialog
            open={rowAction?.variant === "review"}
            onOpenChange={() => setRowAction(null)}
            stockRequest={rowAction?.row.original || null}
            showTrigger={false}
            onSuccess={() => rowAction?.row.toggleSelected(false)}
          />

          {/* Approve Dialog */}
          <ApproveStockRequestDialog
            open={rowAction?.variant === "approve"}
            onOpenChange={() => setRowAction(null)}
            stockRequest={rowAction?.row.original || null}
            showTrigger={false}
            onSuccess={() => rowAction?.row.toggleSelected(false)}
          />

          {/* Reject Dialog */}
          <RejectStockRequestDialog
            open={rowAction?.variant === "reject"}
            onOpenChange={() => setRowAction(null)}
            stockRequest={rowAction?.row.original || null}
            showTrigger={false}
            onSuccess={() => rowAction?.row.toggleSelected(false)}
          />

          {/* Fulfill Dialog */}
          <FulfillStockRequestDialog
            open={rowAction?.variant === "fulfill"}
            onOpenChange={() => setRowAction(null)}
            stockRequest={rowAction?.row.original || null}
            showTrigger={false}
            onSuccess={() => rowAction?.row.toggleSelected(false)}
          />

          {/* Partial Approval Dialog */}
          <PartialApprovalDialog
            open={rowAction?.variant === "partial"}
            onOpenChange={() => setRowAction(null)}
            stockRequest={rowAction?.row.original || null}
            showTrigger={false}
            onSuccess={() => rowAction?.row.toggleSelected(false)}
          />

          {/* Complete Dialog */}
          <CompleteStockRequestDialog
            open={rowAction?.variant === "complete"}
            onOpenChange={() => setRowAction(null)}
            stockRequest={rowAction?.row.original || null}
            showTrigger={false}
            onSuccess={() => rowAction?.row.toggleSelected(false)}
          />
        </>
      )}
    </>
  )
}
