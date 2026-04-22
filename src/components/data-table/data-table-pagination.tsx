import * as React from "react"
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react"

import type { Table } from "@tanstack/react-table"

import { cn } from "@/lib/utils"

import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useDataTableLabels } from "@/components/data-table/data-table-labels"

interface DataTablePaginationProps<TData> extends React.ComponentProps<"div"> {
  table: Table<TData>
  pageSizeOptions?: number[]
  rowCount?: number
  totalRowCount?: number
  selectedRowCount?: number
}

export function DataTablePagination<TData>({
  table,
  pageSizeOptions = [10, 20, 30, 40, 50],
  rowCount,
  totalRowCount,
  selectedRowCount,
  className,
  ...props
}: DataTablePaginationProps<TData>) {
  const dynamicTable = table as unknown as {
    getFilteredRowModel?: () => { rows: unknown[] }
    getRowModel?: () => { rows: unknown[] }
    getFilteredSelectedRowModel?: () => { rows: unknown[] }
    getSelectedRowModel?: () => { rows: unknown[] }
    getRowCount?: () => number
    options?: {
      meta?: {
        filteredRowCount?: number
        totalRowCount?: number
      }
    }
  }

  const resolvedFilteredRowCount =
    rowCount ??
    dynamicTable.options?.meta?.filteredRowCount ??
    getRowLength(dynamicTable.getFilteredRowModel) ??
    dynamicTable.getRowCount?.() ??
    getRowLength(dynamicTable.getRowModel) ??
    0

  const resolvedTotalRowCount =
    totalRowCount ??
    dynamicTable.options?.meta?.totalRowCount ??
    resolvedFilteredRowCount

  const resolvedSelectedCount =
    selectedRowCount ??
    getRowLength(dynamicTable.getFilteredSelectedRowModel) ??
    getRowLength(dynamicTable.getSelectedRowModel)

  const pageIndex = table.getState().pagination.pageIndex
  const pageSize = table.getState().pagination.pageSize
  const currentPageRowCount = getRowLength(dynamicTable.getRowModel) ?? 0
  const startEntry = resolvedFilteredRowCount > 0 ? pageIndex * pageSize + 1 : 0
  const endEntry =
    resolvedFilteredRowCount > 0
      ? Math.min(startEntry + currentPageRowCount - 1, resolvedFilteredRowCount)
      : 0

  const labels = useDataTableLabels()
  const pag = labels?.pagination

  const numberFormatter = new Intl.NumberFormat()
  const formatNumber = (value: number) => numberFormatter.format(value)

  const summaryText =
    resolvedTotalRowCount > resolvedFilteredRowCount
      ? (
          pag?.showingFiltered ??
          "Showing {from} to {to} of {total} entries (filtered from {totalAll} total entries)"
        )
          .replace("{from}", formatNumber(startEntry))
          .replace("{to}", formatNumber(endEntry))
          .replace("{total}", formatNumber(resolvedFilteredRowCount))
          .replace("{totalAll}", formatNumber(resolvedTotalRowCount))
      : (pag?.showing ?? "Showing {from} to {to} of {total} entries")
          .replace("{from}", formatNumber(startEntry))
          .replace("{to}", formatNumber(endEntry))
          .replace("{total}", formatNumber(resolvedFilteredRowCount))

  return (
    <div
      className={cn(
        "flex w-full flex-col-reverse items-center justify-between gap-4 overflow-auto p-1 sm:flex-row sm:gap-8",
        className
      )}
      {...props}
    >
      <div className="flex-1 whitespace-nowrap text-muted-foreground text-sm">
        {summaryText}
        {typeof resolvedSelectedCount === "number" && resolvedSelectedCount > 0
          ? ` (${formatNumber(resolvedSelectedCount)} ${pag?.selected ?? "selected"})`
          : ""}
      </div>
      <div className="flex flex-col-reverse items-center gap-4 sm:flex-row sm:gap-6 lg:gap-8">
        <div className="flex items-center space-x-2">
          <p className="whitespace-nowrap font-medium text-sm">
            {pag?.rowsPerPage ?? "Rows per page"}
          </p>
          <Select
            value={`${table.getState().pagination.pageSize}`}
            onValueChange={(value) => {
              table.setPageSize(Number(value))
            }}
          >
            <SelectTrigger className="h-8 w-[4.5rem] [&[data-size]]:h-8">
              <SelectValue placeholder={table.getState().pagination.pageSize} />
            </SelectTrigger>
            <SelectContent side="top">
              {pageSizeOptions.map((pageSize) => (
                <SelectItem key={pageSize} value={`${pageSize}`}>
                  {resolvedFilteredRowCount > 0 &&
                  pageSize === resolvedFilteredRowCount
                    ? (pag?.viewAll ?? "View all ({count})").replace(
                        "{count}",
                        String(pageSize)
                      )
                    : pageSize}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center justify-center font-medium text-sm">
          {pag?.page ?? "Page"} {table.getState().pagination.pageIndex + 1}{" "}
          {pag?.of ?? "of"} {table.getPageCount()}
        </div>
        <div className="flex items-center space-x-2">
          <Button
            aria-label={pag?.goToFirstPage ?? "Go to first page"}
            variant="outline"
            size="icon"
            className="hidden size-8 lg:flex"
            onClick={() => table.setPageIndex(0)}
            disabled={!table.getCanPreviousPage()}
          >
            <ChevronsLeft />
          </Button>
          <Button
            aria-label={pag?.goToPreviousPage ?? "Go to previous page"}
            variant="outline"
            size="icon"
            className="size-8"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            <ChevronLeft />
          </Button>
          <Button
            aria-label={pag?.goToNextPage ?? "Go to next page"}
            variant="outline"
            size="icon"
            className="size-8"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            <ChevronRight />
          </Button>
          <Button
            aria-label={pag?.goToLastPage ?? "Go to last page"}
            variant="outline"
            size="icon"
            className="hidden size-8 lg:flex"
            onClick={() => table.setPageIndex(table.getPageCount() - 1)}
            disabled={!table.getCanNextPage()}
          >
            <ChevronsRight />
          </Button>
        </div>
      </div>
    </div>
  )
}

function getRowLength(getModel?: () => { rows: unknown[] }) {
  const model = getModel?.()
  return Array.isArray(model?.rows) ? model.rows.length : undefined
}
