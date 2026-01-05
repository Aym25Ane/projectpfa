"use client"

import { useMemo, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import {
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table"

import type {
  ColumnFiltersState,
  SortingState,
  VisibilityState,
} from "@tanstack/react-table"
import type { DeliveryCompanyWithStats } from "../types"

import { DataTablePagination } from "@/components/ui/data-table/data-table-pagination"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { DeleteDeliveryCompanyDialog } from "./delete-delivery-company-dialog"
import { getDeliveryCompanyColumns } from "./delivery-companies-table-columns"
import { DeliveryCompaniesTableToolbar } from "./delivery-companies-table-toolbar"
import { DeliveryCompanyFormDialog } from "./delivery-company-form-dialog"

interface DeliveryCompaniesTableProps {
  data: DeliveryCompanyWithStats[]
  totalCount: number
  pageCount: number
  searchParams: Record<string, string | string[] | undefined>
}

export function DeliveryCompaniesTable({
  data,
  totalCount: _totalCount,
  pageCount,
  searchParams,
}: DeliveryCompaniesTableProps) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()

  // State for dialogs
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [selectedCompany, setSelectedCompany] =
    useState<DeliveryCompanyWithStats | null>(null)
  const [selectedCompanies, setSelectedCompanies] = useState<
    DeliveryCompanyWithStats[]
  >([])

  // State for filters
  const [search, setSearch] = useState(searchParams.search?.toString() || "")
  const [statusFilter, setStatusFilter] = useState(
    searchParams.isActive?.toString() || "all"
  )

  // Table state
  const [rowSelection, setRowSelection] = useState({})
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({})
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])
  const [sorting, setSorting] = useState<SortingState>([])

  // Table columns
  const columns = useMemo(
    () =>
      getDeliveryCompanyColumns({
        onEdit: (company) => {
          setSelectedCompany(company)
          setEditDialogOpen(true)
        },
        onDelete: (company) => {
          setSelectedCompany(company)
          setSelectedCompanies([company])
          setDeleteDialogOpen(true)
        },
      }),
    []
  )

  // Initialize table
  const table = useReactTable({
    data,
    columns,
    pageCount,
    state: {
      sorting,
      columnVisibility,
      rowSelection,
      columnFilters,
    },
    enableRowSelection: true,
    onRowSelectionChange: setRowSelection,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
  })

  // Handle search with URL updates
  const updateSearch = (value: string) => {
    setSearch(value)
    const newParams = new URLSearchParams(params.toString())

    if (value) {
      newParams.set("search", value)
    } else {
      newParams.delete("search")
    }

    // Reset to first page when searching
    newParams.set("page", "1")

    router.replace(`${pathname}?${newParams.toString()}`)
  }

  // Handle status filter
  const updateStatusFilter = (value: string) => {
    setStatusFilter(value)
    const newParams = new URLSearchParams(params.toString())

    if (value && value !== "all") {
      newParams.set("isActive", value)
    } else {
      newParams.delete("isActive")
    }

    newParams.set("page", "1")
    router.replace(`${pathname}?${newParams.toString()}`)
  }

  // Handle delete selected
  const handleDeleteSelected = () => {
    const selectedRows = table.getFilteredSelectedRowModel().rows
    const selectedComps = selectedRows.map((row) => row.original)
    setSelectedCompanies(selectedComps)
    setDeleteDialogOpen(true)
  }

  // Handle dialog success
  const handleDialogSuccess = () => {
    setRowSelection({})
    router.refresh()
  }

  return (
    <>
      <div className="space-y-4">
        <DeliveryCompaniesTableToolbar
          table={table}
          onCreateNew={() => setCreateDialogOpen(true)}
          onDeleteSelected={handleDeleteSelected}
          searchValue={search}
          onSearchChange={updateSearch}
          statusFilter={statusFilter}
          onStatusFilterChange={updateStatusFilter}
        />

        <div className="rounded-md border">
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <TableHead key={header.id}>
                      {header.isPlaceholder ? null : (
                        <div>
                          {typeof header.column.columnDef.header === "function"
                            ? header.column.columnDef.header(
                                header.getContext()
                              )
                            : header.column.columnDef.header}
                        </div>
                      )}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows?.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    data-state={row.getIsSelected() && "selected"}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id}>
                        {typeof cell.column.columnDef.cell === "function"
                          ? cell.column.columnDef.cell(cell.getContext())
                          : cell.getValue()}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={columns.length}
                    className="h-24 text-center"
                  >
                    No delivery companies found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        <DataTablePagination table={table} />
      </div>

      {/* Create Dialog */}
      <DeliveryCompanyFormDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        onSuccess={handleDialogSuccess}
      />

      {/* Edit Dialog */}
      <DeliveryCompanyFormDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        company={selectedCompany}
        onSuccess={handleDialogSuccess}
      />

      {/* Delete Dialog */}
      <DeleteDeliveryCompanyDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        company={selectedCompany}
        companies={selectedCompanies}
        onSuccess={handleDialogSuccess}
      />
    </>
  )
}
