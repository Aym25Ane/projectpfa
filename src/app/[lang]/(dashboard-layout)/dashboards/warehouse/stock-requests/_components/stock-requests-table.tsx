"use client"

import * as React from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { Plus } from "lucide-react"

import type { StockRequestTableData } from "@/components/dashboards/stock-requests/_lib/types"
import type { LocaleType } from "@/types"
import type { DataTableRowAction } from "@/types/data-table"
import type {
  getStockRequestPriorityCounts,
  getStockRequestSourceTypeCounts,
  getStockRequestStatusCounts,
  getStockRequests,
} from "../_lib/queries"

import { ensureLocalizedPathname } from "@/lib/i18n"

import { useDataTable } from "@/hooks/use-data-table"
import { Button } from "@/components/ui/button"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { CancelStockRequestDialog } from "./cancel-stock-request-dialog"
import { DeleteStockRequestsDialog } from "./delete-stock-requests-dialog"
import { StockRequestsTableActionBar } from "./stock-requests-table-action-bar"
import { getStockRequestsTableColumns } from "./stock-requests-table-columns"

// Extend the base row action for warehouse-specific actions
interface WarehouseStockRequestRowAction
  extends Omit<DataTableRowAction<StockRequestTableData>, "variant"> {
  variant: "update" | "delete" | "cancel"
}

interface StockRequestsTableProps {
  promises: Promise<
    [
      Awaited<ReturnType<typeof getStockRequests>>,
      Awaited<ReturnType<typeof getStockRequestStatusCounts>>,
      Awaited<ReturnType<typeof getStockRequestPriorityCounts>>,
      Awaited<ReturnType<typeof getStockRequestSourceTypeCounts>>,
    ]
  >
}

export function StockRequestsTable({ promises }: StockRequestsTableProps) {
  const params = useParams()
  const locale = params.lang as LocaleType
  const [
    { data, pageCount, totalCount },
    statusCounts,
    priorityCounts,
    sourceTypeCounts,
  ] = React.use(promises)

  const [rowAction, setRowAction] =
    React.useState<WarehouseStockRequestRowAction | null>(null)

  const columns = React.useMemo(
    () =>
      getStockRequestsTableColumns({
        statusCounts,
        priorityCounts,
        sourceTypeCounts,
        setRowAction,
      }),
    [statusCounts, priorityCounts, sourceTypeCounts]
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
        actionBar={<StockRequestsTableActionBar table={table} />}
      >
        <DataTableToolbar table={table}>
          <Button asChild size="sm" className="h-8">
            <Link
              href={ensureLocalizedPathname(
                "/dashboards/warehouse/stock-requests/new",
                locale
              )}
            >
              <Plus className="mr-2 size-4" />
              New Request
            </Link>
          </Button>
          <DataTableSortList table={table} align="end" />
        </DataTableToolbar>
      </DataTable>
      <DeleteStockRequestsDialog
        open={rowAction?.variant === "delete"}
        onOpenChange={() => setRowAction(null)}
        stockRequests={rowAction?.row.original ? [rowAction?.row.original] : []}
        showTrigger={false}
        onSuccess={() => rowAction?.row.toggleSelected(false)}
      />
      <CancelStockRequestDialog
        open={rowAction?.variant === "cancel"}
        onOpenChange={() => setRowAction(null)}
        stockRequest={rowAction?.row.original}
        showTrigger={false}
        onSuccess={() => rowAction?.row.toggleSelected(false)}
      />
    </>
  )
}
