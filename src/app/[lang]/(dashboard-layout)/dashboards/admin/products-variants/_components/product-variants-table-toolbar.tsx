"use client"

import Link from "next/link"
import { Plus, Trash2, X } from "lucide-react"

import type { Table } from "@tanstack/react-table"
import type { ProductVariantWithDetails } from "../types"

import { Button } from "@/components/ui/button"
import { DataTableViewOptions } from "@/components/ui/data-table/data-table-column-toggle"
import { Input } from "@/components/ui/input"
import { PermissionGate } from "@/components/auth/permission-gate"

interface ProductVariantsTableToolbarProps {
  table: Table<ProductVariantWithDetails>
  onDeleteSelected: () => void
  searchValue: string
  onSearchChange: (value: string) => void
}

export function ProductVariantsTableToolbar({
  table,
  onDeleteSelected,
  searchValue,
  onSearchChange,
}: ProductVariantsTableToolbarProps) {
  const isFiltered = table.getState().columnFilters.length > 0
  const selectedRowsCount = table.getFilteredSelectedRowModel().rows.length

  return (
    <div className="flex items-center justify-between">
      <div className="flex flex-1 items-center space-x-2">
        <Input
          placeholder="Search variants..."
          value={searchValue}
          onChange={(event) => onSearchChange(event.target.value)}
          className="h-8 w-[150px] lg:w-[250px]"
        />
        {isFiltered && (
          <Button
            variant="ghost"
            onClick={() => table.resetColumnFilters()}
            className="h-8 px-2 lg:px-3"
          >
            Reset
            <X className="ml-2 h-4 w-4" />
          </Button>
        )}
      </div>

      <div className="flex items-center space-x-2">
        <PermissionGate permission="product-variants:manage">
          {selectedRowsCount > 0 && (
            <Button
              variant="destructive"
              size="sm"
              onClick={onDeleteSelected}
              className="h-8"
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Delete ({selectedRowsCount})
            </Button>
          )}

          <Button asChild size="sm" className="h-8">
            <Link href="./products-variants/create">
              <Plus className="mr-2 h-4 w-4" />
              Create Variant
            </Link>
          </Button>
        </PermissionGate>

        <DataTableViewOptions table={table} />
      </div>
    </div>
  )
}
