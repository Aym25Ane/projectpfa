"use client"

import { useState, useMemo } from "react"
import { useSearchParams, useRouter, usePathname } from "next/navigation"
import {
  useReactTable,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  type ColumnFiltersState,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { DataTablePagination } from "@/components/ui/data-table/data-table-pagination"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

import { getCategoryColumns } from "./categories-table-columns"
import { CategoriesTableToolbar } from "./categories-table-toolbar"
import { CategoryFormDialog } from "./category-form-dialog"
import { DeleteCategoryDialog } from "./delete-category-dialog"
import type { CategoryWithProductCount } from "../types"

interface CategoriesTableProps {
  data: CategoryWithProductCount[]
  totalCount: number
  pageCount: number
  searchParams: Record<string, string | string[] | undefined>
}

export function CategoriesTable({ 
  data, 
  totalCount, 
  pageCount, 
  searchParams 
}: CategoriesTableProps) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()

  // State for dialogs
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState<CategoryWithProductCount | null>(null)
  const [selectedCategories, setSelectedCategories] = useState<CategoryWithProductCount[]>([])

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
      getCategoryColumns({
        onEdit: (category) => {
          setSelectedCategory(category)
          setEditDialogOpen(true)
        },
        onDelete: (category) => {
          setSelectedCategory(category)
          setSelectedCategories([category]) // Set single category for deletion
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
    const selectedCats = selectedRows.map((row) => row.original)
    setSelectedCategories(selectedCats)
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
            <CategoriesTableToolbar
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
                        No categories found.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
            
            <DataTablePagination table={table} />
          </div>
        

      {/* Create Dialog */}
      <CategoryFormDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        onSuccess={handleDialogSuccess}
      />

      {/* Edit Dialog */}
      <CategoryFormDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        category={selectedCategory}
        onSuccess={handleDialogSuccess}
      />

      {/* Delete Dialog */}
      <DeleteCategoryDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        category={selectedCategories.length === 1 ? selectedCategories[0] : null}
        categories={selectedCategories.length > 1 ? selectedCategories : undefined}
        onSuccess={handleDialogSuccess}
      />
    </>
  )
}
