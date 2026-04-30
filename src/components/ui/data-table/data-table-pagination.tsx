import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react"

import type { Table } from "@tanstack/react-table"

import { Button, buttonVariants } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface DataTablePaginationProps<TData> {
  table: Table<TData>
  dictionary?: {
    selectedRows: string
    rowsPerPage: string
    pageStatus: string
    firstPage: string
    previousPage: string
    nextPage: string
    lastPage: string
  }
}

export function DataTablePagination<TData>({
  table,
  dictionary,
}: DataTablePaginationProps<TData>) {
  const selectedRowsLabel = (
    dictionary?.selectedRows ?? "{selected} of {total} row(s) selected."
  )
    .replace(
      "{selected}",
      String(table.getFilteredSelectedRowModel().rows.length)
    )
    .replace("{total}", String(table.getFilteredRowModel().rows.length))
  const pageStatusLabel = (dictionary?.pageStatus ?? "Page {page} of {count}")
    .replace("{page}", String(table.getState().pagination.pageIndex + 1))
    .replace("{count}", String(table.getPageCount()))

  return (
    <div className="flex flex-col items-center justify-between gap-2 py-4 md:flex-row">
      <div className="flex-1 text-sm text-muted-foreground">
        {selectedRowsLabel}
      </div>
      <div className="flex items-center gap-x-6">
        <div className="hidden items-center gap-x-2 md:flex">
          <p className="text-sm font-medium">
            {dictionary?.rowsPerPage ?? "Rows per page"}
          </p>
          <Select
            value={`${table.getState().pagination.pageSize}`}
            onValueChange={(value) => {
              table.setPageSize(Number(value))
            }}
          >
            <SelectTrigger
              className={
                (buttonVariants({ variant: "outline", size: "sm" }),
                "h-8 w-fit gap-x-2 bg-background hover:bg-accent")
              }
            >
              <SelectValue placeholder={table.getState().pagination.pageSize} />
            </SelectTrigger>
            <SelectContent side="top" align="center">
              {[10, 20, 30, 40, 50].map((pageSize) => (
                <SelectItem key={pageSize} value={`${pageSize}`}>
                  {pageSize}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center justify-center text-sm font-medium">
          {pageStatusLabel}
        </div>
        <div className="flex items-center gap-x-2 rtl:[&>button>svg]:-scale-100">
          <Button
            variant="outline"
            className="h-8 w-8 p-0"
            onClick={() => table.setPageIndex(0)}
            disabled={!table.getCanPreviousPage()}
            aria-label={dictionary?.firstPage ?? "Go to first page"}
          >
            <ChevronsLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            className="h-8 w-8 p-0"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            aria-label={dictionary?.previousPage ?? "Go to previous page"}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            className="h-8 w-8 p-0"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            aria-label={dictionary?.nextPage ?? "Go to next page"}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            className="h-8 w-8 p-0"
            onClick={() => table.setPageIndex(table.getPageCount() - 1)}
            disabled={!table.getCanNextPage()}
            aria-label={dictionary?.lastPage ?? "Go to last page"}
          >
            <ChevronsRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}
