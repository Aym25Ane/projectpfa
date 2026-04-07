"use client"

import * as React from "react"
import {
  CalendarIcon,
  Edit2,
  Hash,
  MoreHorizontal,
  Palette,
  Tag,
  Trash2,
} from "lucide-react"

import type { ColumnDef } from "@tanstack/react-table"
import type { VariantWithCategory } from "../types"
import { VariantCategory } from "../types"

import { formatDate } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header"

interface GetColumnsProps {
  categoryCounts?: Record<string, number>
  onEdit?: (variant: VariantWithCategory) => void
  onDelete?: (variant: VariantWithCategory) => void
}

export function getColumns({
  categoryCounts = {},
  onEdit,
  onDelete,
}: GetColumnsProps = {}): ColumnDef<VariantWithCategory>[] {
  return [
    {
      id: "select",
      header: ({ table }) => (
        <Checkbox
          checked={
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && "indeterminate")
          }
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="Select all"
          className="translate-y-0.5"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label="Select row"
          className="translate-y-0.5"
        />
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      id: "search",
      accessorFn: (row) => `${row.name} ${row.category}`,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Variant" />
      ),
      cell: ({ row }) => {
        const variant = row.original
        return (
          <div className="flex items-center gap-2">
            {variant.category === VariantCategory.COLOR && variant.hexCode && (
              <div
                className="h-4 w-4 rounded-full border border-border"
                style={{ backgroundColor: variant.hexCode }}
              />
            )}
            <span className="font-medium">{variant.name}</span>
          </div>
        )
      },
      meta: {
        label: "Variant Name",
        placeholder: "Search variants...",
        variant: "text",
        icon: Tag,
      },
      enableColumnFilter: true,
      enableSorting: false,
    },
    {
      id: "category",
      accessorKey: "category",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Category" />
      ),
      cell: ({ row }) => {
        const category = row.getValue("category") as VariantCategory
        const categoryConfig = {
          [VariantCategory.COLOR]: {
            label: "Color",
            variant: "default" as const,
            className: "bg-blue-50 text-blue-700 hover:bg-blue-100",
          },
          [VariantCategory.SIZE]: {
            label: "Size",
            variant: "secondary" as const,
            className: "bg-green-50 text-green-700 hover:bg-green-100",
          },
          [VariantCategory.CUSTOM]: {
            label: "Custom",
            variant: "outline" as const,
            className: "bg-purple-50 text-purple-700 hover:bg-purple-100",
          },
        }

        const config = categoryConfig[category]
        return (
          <Badge variant={config.variant} className={config.className}>
            {config.label}
          </Badge>
        )
      },
      filterFn: (row, id, value) => {
        const rowValue = row.getValue(id) as string
        return Array.isArray(value)
          ? value.includes(rowValue)
          : value === rowValue
      },
      meta: {
        label: "Category",
        variant: "multiSelect",
        options:
          Object.entries(categoryCounts).length > 0
            ? Object.entries(categoryCounts).map(([category, count]) => ({
                label:
                  category.charAt(0).toUpperCase() +
                  category.slice(1).toLowerCase(),
                value: category,
                count,
                icon: Tag,
              }))
            : [
                { label: "Color", value: "COLOR", icon: Palette },
                { label: "Size", value: "SIZE", icon: Hash },
                { label: "Custom", value: "CUSTOM", icon: Tag },
              ],
        icon: Tag,
      },
      enableColumnFilter: true,
      enableSorting: false,
      enableHiding: true,
    },
    {
      accessorKey: "hexCode",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Color Value" />
      ),
      cell: ({ row }) => {
        const variant = row.original
        if (variant.category !== VariantCategory.COLOR || !variant.hexCode) {
          return <span className="text-muted-foreground">—</span>
        }
        return (
          <div className="flex items-center gap-2">
            <div
              className="h-6 w-6 rounded border border-border"
              style={{ backgroundColor: variant.hexCode }}
            />
            <span className="font-mono text-sm">{variant.hexCode}</span>
          </div>
        )
      },
      enableSorting: false,
      enableHiding: true,
    },
    {
      accessorKey: "sortOrder",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Sort Order" />
      ),
      cell: ({ row }) => {
        const variant = row.original
        if (
          variant.category !== VariantCategory.SIZE ||
          variant.sortOrder === undefined
        ) {
          return <span className="text-muted-foreground">—</span>
        }
        return <span className="font-medium">{variant.sortOrder}</span>
      },
      enableSorting: false,
      enableHiding: true,
    },
    {
      accessorKey: "_count.productVariants",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Products" />
      ),
      cell: ({ row }) => {
        const count = row.original._count?.productVariants || 0
        return (
          <span className="font-medium">
            {count} {count === 1 ? "product" : "products"}
          </span>
        )
      },
      enableSorting: false,
      enableHiding: true,
    },
    {
      id: "createdAt",
      accessorKey: "createdAt",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Created At" />
      ),
      cell: ({ row }) => {
        const date = row.getValue("createdAt") as Date
        return formatDate(date)
      },
      meta: {
        label: "Created At",
        variant: "dateRange",
        icon: CalendarIcon,
      },
      enableColumnFilter: true,
      enableSorting: true,
      enableHiding: true,
    },
    {
      id: "actions",
      cell: function Cell({ row }) {
        const variant = row.original

        return (
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button
                aria-label="Open menu"
                variant="ghost"
                className="flex h-8 w-8 p-0 data-[state=open]:bg-muted"
              >
                <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem
                onSelect={(e) => {
                  e.preventDefault()
                  // Use setTimeout to ensure dropdown closes before opening dialog
                  setTimeout(() => {
                    onEdit?.(variant)
                  }, 0)
                }}
              >
                <Edit2 className="mr-2 h-4 w-4" aria-hidden="true" />
                Edit
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={(e) => {
                  e.preventDefault()
                  // Use setTimeout to ensure dropdown closes before opening dialog
                  setTimeout(() => {
                    onDelete?.(variant)
                  }, 0)
                }}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
      enableSorting: false,
      enableHiding: false,
    },
  ]
}
