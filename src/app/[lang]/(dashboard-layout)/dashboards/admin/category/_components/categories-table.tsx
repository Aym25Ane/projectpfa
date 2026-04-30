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

import type { DictionaryType } from "@/lib/get-dictionary"
import type { LocaleType } from "@/types"
import type {
  ColumnFiltersState,
  PaginationState,
  SortingState,
  VisibilityState,
} from "@tanstack/react-table"
import type { CategoryWithProductCount } from "../types"

import { DataTablePagination } from "@/components/ui/data-table/data-table-pagination"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { getCategoryColumns } from "./categories-table-columns"
import { CategoriesTableToolbar } from "./categories-table-toolbar"
import { CategoryFormDialog } from "./category-form-dialog"
import { DeleteCategoryDialog } from "./delete-category-dialog"

interface CategoriesTableProps {
  data: CategoryWithProductCount[]
  totalCount: number
  pageCount: number
  searchParams: Record<string, string | string[] | undefined>
  dictionary: DictionaryType["adminDashboard"]["categories"]
  locale: LocaleType
}

export function CategoriesTable({
  data,
  totalCount: _totalCount,
  pageCount,
  searchParams,
  dictionary,
  locale,
}: CategoriesTableProps) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()

  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [selectedCategory, setSelectedCategory] =
    useState<CategoryWithProductCount | null>(null)
  const [selectedCategories, setSelectedCategories] = useState<
    CategoryWithProductCount[]
  >([])

  const [search, setSearch] = useState(searchParams.search?.toString() || "")

  const [rowSelection, setRowSelection] = useState({})
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({})
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])
  const [sorting, setSorting] = useState<SortingState>([])

  const currentPage = Number(searchParams.page) || 1
  const currentLimit = Number(searchParams.limit) || 10

  const [{ pageIndex, pageSize }, setPagination] = useState<PaginationState>({
    pageIndex: currentPage - 1,
    pageSize: currentLimit,
  })

  const pagination = useMemo(
    () => ({ pageIndex, pageSize }),
    [pageIndex, pageSize]
  )

  const columns = useMemo(
    () =>
      getCategoryColumns({
        dictionary,
        locale,
        onEdit: (category) => {
          setSelectedCategory(category)
          setEditDialogOpen(true)
        },
        onDelete: (category) => {
          setSelectedCategory(category)
          setSelectedCategories([category])
          setDeleteDialogOpen(true)
        },
      }),
    [dictionary, locale]
  )

  const onPaginationChange = (
    updaterOrValue:
      | PaginationState
      | ((old: PaginationState) => PaginationState)
  ) => {
    const newPagination =
      typeof updaterOrValue === "function"
        ? updaterOrValue({ pageIndex, pageSize })
        : updaterOrValue

    setPagination(newPagination)

    const newParams = new URLSearchParams(params.toString())
    newParams.set("page", String(newPagination.pageIndex + 1))
    newParams.set("limit", String(newPagination.pageSize))

    router.replace(`${pathname}?${newParams.toString()}`)
  }

  const table = useReactTable({
    data,
    columns,
    pageCount,
    state: {
      sorting,
      columnVisibility,
      rowSelection,
      columnFilters,
      pagination,
    },
    enableRowSelection: true,
    onRowSelectionChange: setRowSelection,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
  })

  const updateSearch = (value: string) => {
    setSearch(value)
    const newParams = new URLSearchParams(params.toString())

    if (value) {
      newParams.set("search", value)
    } else {
      newParams.delete("search")
    }

    newParams.set("page", "1")
    setPagination({ pageIndex: 0, pageSize })

    router.replace(`${pathname}?${newParams.toString()}`)
  }

  const handleDeleteSelected = () => {
    const selectedRows = table.getFilteredSelectedRowModel().rows
    const selectedCats = selectedRows.map((row) => row.original)
    setSelectedCategories(selectedCats)
    setDeleteDialogOpen(true)
  }

  const handleDialogSuccess = () => {
    setRowSelection({})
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
          dictionary={dictionary}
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
                    {dictionary.table.empty}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        <DataTablePagination table={table} dictionary={dictionary.pagination} />
      </div>

      <CategoryFormDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        onSuccess={handleDialogSuccess}
        dictionary={dictionary}
      />

      <CategoryFormDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        category={selectedCategory}
        onSuccess={handleDialogSuccess}
        dictionary={dictionary}
      />

      <DeleteCategoryDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        category={
          selectedCategories.length === 1 ? selectedCategories[0] : null
        }
        categories={
          selectedCategories.length > 1 ? selectedCategories : undefined
        }
        onSuccess={handleDialogSuccess}
        dictionary={dictionary}
      />
    </>
  )
}
