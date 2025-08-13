"use client"

import { useState, useMemo } from "react"
import { useSearchParams, useRouter, usePathname } from "next/navigation"
import {
  useReactTable,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
} from "@tanstack/react-table"
import type {
  ColumnFiltersState,
  SortingState,
  VisibilityState,
} from "@tanstack/react-table"

import { DataTablePagination } from "@/components/data-table/data-table-pagination"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

import { VariantsTableToolbar } from "./variants-table-toolbar"

import type { VariantWithCategory } from "../types"
import { getVariantColumns } from "./variants-table-columns"
import { VariantFormDialog } from "./variant-form-dialog"
import { DeleteVariantDialog } from "./delete-variant-dialog"

interface VariantsTableProps {
  data: VariantWithCategory[]
  totalCount: number
  pageCount: number
  searchParams: Record<string, string | string[] | undefined>
}

export function VariantsTable({ 
  data, 
  totalCount: _totalCount, 
  pageCount, 
  searchParams 
}: VariantsTableProps) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()

  // State for dialogs
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [selectedVariant, setSelectedVariant] = useState<VariantWithCategory | null>(null)
  const [selectedVariants, setSelectedVariants] = useState<VariantWithCategory[]>([])

  // State for search
  const [search, setSearch] = useState(searchParams.search?.toString() || "")

  // Table state
  const [rowSelection, setRowSelection] = useState({})
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({})
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])
  const [sorting, setSorting] = useState<SortingState>([])

  // Table columns
  const columns = useMemo(
    () =>
      getVariantColumns({
        onEdit: (variant: VariantWithCategory) => {
          setSelectedVariant(variant)
          setEditDialogOpen(true)
        },
        onDelete: (variant: VariantWithCategory) => {
          setSelectedVariant(variant)
          setSelectedVariants([variant]) // Set single variant for deletion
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

  // Handle delete selected
  const handleDeleteSelected = () => {
    const selectedRows = table.getFilteredSelectedRowModel().rows
    const selectedVars = selectedRows.map((row) => row.original)
    setSelectedVariants(selectedVars)
    setDeleteDialogOpen(true)
  }

  // Handle dialog success
  const handleDialogSuccess = () => {
    setRowSelection({})
    // This will trigger a re-fetch
    router.refresh()
  }

  return (
    <>
      <div className="space-y-4">
        <VariantsTableToolbar
          table={table}
          onCreateNew={() => setCreateDialogOpen(true)}
          onDeleteSelected={handleDeleteSelected}
          searchValue={search}
          onSearchChange={updateSearch}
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
                            ? header.column.columnDef.header(header.getContext())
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
                    No variants found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        
        <DataTablePagination table={table} />
      </div>

      {/* Create Dialog */}
      <VariantFormDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        onSuccess={handleDialogSuccess}
      />

      {/* Edit Dialog */}
      <VariantFormDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        variant={selectedVariant}
        onSuccess={handleDialogSuccess}
      />

      {/* Delete Dialog */}
      <DeleteVariantDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        variant={selectedVariants.length === 1 ? selectedVariants[0] : null}
        variants={selectedVariants.length > 1 ? selectedVariants : undefined}
        onSuccess={handleDialogSuccess}
      />
    </>
  )
}
