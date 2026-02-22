"use client"

import { Plus, Trash2, X } from "lucide-react"

import type { Table } from "@tanstack/react-table"
import type { CategoryWithProductCount } from "../types"

import { Button } from "@/components/ui/button"
import { DataTableViewOptions } from "@/components/ui/data-table/data-table-column-toggle"
import { Input } from "@/components/ui/input"
import { PermissionGate } from "@/components/auth/permission-gate"

interface CategoriesTableToolbarProps {
  table: Table<CategoryWithProductCount>
  onCreateNew: () => void
  onDeleteSelected: () => void
  searchValue: string
  onSearchChange: (value: string) => void
}

export function CategoriesTableToolbar({
  table,
  onCreateNew,
  onDeleteSelected,
  searchValue,
  onSearchChange,
}: CategoriesTableToolbarProps) {
  const isFiltered = searchValue !== ""
  const selectedRows = table.getFilteredSelectedRowModel().rows
  const hasSelection = selectedRows.length > 0

  const resetFilters = () => {
    onSearchChange("")
  }

  return (
    <div className="flex flex-col space-y-2 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
      <div className="flex flex-1 items-center space-x-2">
        <Input
          placeholder="Search categories..."
          value={searchValue}
          onChange={(event) => onSearchChange(event.target.value)}
          className="h-8 w-full sm:w-[150px] lg:w-[250px]"
        />

        {isFiltered && (
          <Button
            variant="ghost"
            onClick={resetFilters}
            className="h-8 px-2 lg:px-3"
          >
            Reset
            <X className="ml-2 h-4 w-4" />
          </Button>
        )}
      </div>

      <div className="flex items-center space-x-2">
        <PermissionGate permission="categories:manage">
          {hasSelection && (
            <Button
              variant="outline"
              size="sm"
              onClick={onDeleteSelected}
              className="h-8 text-destructive hover:text-destructive"
            >
              <Trash2 className="mr-2 h-4 w-4" />
              <span className="hidden sm:inline">
                Delete ({selectedRows.length})
              </span>
              <span className="sm:hidden">Del ({selectedRows.length})</span>
            </Button>
          )}

          <Button onClick={onCreateNew} size="sm" className="h-8">
            <Plus className="mr-2 h-4 w-4" />
            <span className="hidden sm:inline">Add Category</span>
            <span className="sm:hidden">Add</span>
          </Button>
        </PermissionGate>

        <DataTableViewOptions table={table} />
      </div>
    </div>
  )
}
