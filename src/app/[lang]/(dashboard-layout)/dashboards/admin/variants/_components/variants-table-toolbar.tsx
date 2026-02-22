"use client"

import { Plus, Trash2 } from "lucide-react"

import type { Table } from "@tanstack/react-table"
import type { VariantWithCategory } from "../types"
import { VariantCategory } from "../types"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PermissionGate } from "@/components/auth/permission-gate"
import { DataTableFacetedFilter } from "@/components/data-table/data-table-faceted-filter"
import { DataTableViewOptions } from "@/components/data-table/data-table-view-options"

interface VariantsTableToolbarProps {
  table: Table<VariantWithCategory>
  onCreateNew: () => void
  onDeleteSelected: () => void
  searchValue: string
  onSearchChange: (value: string) => void
}

export function VariantsTableToolbar({
  table,
  onCreateNew,
  onDeleteSelected,
  searchValue,
  onSearchChange,
}: VariantsTableToolbarProps) {
  const isFiltered = table.getState().columnFilters.length > 0
  const selectedRowsCount = table.getFilteredSelectedRowModel().rows.length

  // Category filter options
  const categoryOptions = [
    { label: "Color", value: VariantCategory.COLOR },
    { label: "Size", value: VariantCategory.SIZE },
    { label: "Custom", value: VariantCategory.CUSTOM },
  ]

  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
      <div className="flex flex-1 flex-col gap-4 md:flex-row md:items-center md:space-x-2">
        <Input
          placeholder="Search variants..."
          value={searchValue}
          onChange={(event) => onSearchChange(event.target.value)}
          className="h-8 w-full md:w-[250px] lg:w-[300px]"
        />
        {table.getColumn("category") && (
          <DataTableFacetedFilter
            column={table.getColumn("category")}
            title="Category"
            options={categoryOptions}
          />
        )}
        {isFiltered && (
          <Button
            variant="ghost"
            onClick={() => table.resetColumnFilters()}
            className="h-8 px-2 lg:px-3"
          >
            Reset
          </Button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <PermissionGate permission="variants:manage">
          {selectedRowsCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={onDeleteSelected}
              className="h-8 border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground"
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Delete ({selectedRowsCount})
            </Button>
          )}
          <Button size="sm" onClick={onCreateNew} className="h-8">
            <Plus className="mr-2 h-4 w-4" />
            Add Variant
          </Button>
        </PermissionGate>
        <DataTableViewOptions table={table} />
      </div>
    </div>
  )
}
