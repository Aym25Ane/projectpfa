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

import type { DictionaryType } from "@/lib/get-dictionary"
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
  dictionary: DictionaryType["adminDashboard"]["variants"]
  onEdit?: (variant: VariantWithCategory) => void
  onDelete?: (variant: VariantWithCategory) => void
}

export function getColumns({
  categoryCounts = {},
  dictionary,
  onEdit,
  onDelete,
}: GetColumnsProps): ColumnDef<VariantWithCategory>[] {
  const dict = dictionary.table
  const { actions } = dictionary
  const categories = dict.categories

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
          aria-label={dict.filters.selectAllAriaLabel}
          className="translate-y-0.5"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={dict.filters.selectRowAriaLabel}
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
        <DataTableColumnHeader column={column} title={dict.columns.variant} />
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
        label: dict.columns.variantName,
        placeholder: dict.filters.searchPlaceholder,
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
        <DataTableColumnHeader column={column} title={dict.columns.category} />
      ),
      cell: ({ row }) => {
        const category = row.getValue("category") as VariantCategory
        const categoryConfig = {
          [VariantCategory.COLOR]: {
            label: categories.COLOR,
            variant: "default" as const,
            className: "bg-blue-50 text-blue-700 hover:bg-blue-100",
          },
          [VariantCategory.SIZE]: {
            label: categories.SIZE,
            variant: "secondary" as const,
            className: "bg-green-50 text-green-700 hover:bg-green-100",
          },
          [VariantCategory.CUSTOM]: {
            label: categories.CUSTOM,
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
        label: dict.columns.category,
        variant: "multiSelect",
        options:
          Object.entries(categoryCounts).length > 0
            ? Object.entries(categoryCounts).map(([category, count]) => ({
                label:
                  categories[category as keyof typeof categories] || category,
                value: category,
                count,
                icon: Tag,
              }))
            : [
                { label: categories.COLOR, value: "COLOR", icon: Palette },
                { label: categories.SIZE, value: "SIZE", icon: Hash },
                { label: categories.CUSTOM, value: "CUSTOM", icon: Tag },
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
        <DataTableColumnHeader
          column={column}
          title={dict.columns.colorValue}
        />
      ),
      cell: ({ row }) => {
        const variant = row.original
        if (variant.category !== VariantCategory.COLOR || !variant.hexCode) {
          return <span className="text-muted-foreground">&mdash;</span>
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
        <DataTableColumnHeader
          column={column}
          title={dict.columns.sortOrder}
        />
      ),
      cell: ({ row }) => {
        const variant = row.original
        if (
          variant.category !== VariantCategory.SIZE ||
          variant.sortOrder === undefined
        ) {
          return <span className="text-muted-foreground">&mdash;</span>
        }
        return <span className="font-medium">{variant.sortOrder}</span>
      },
      enableSorting: false,
      enableHiding: true,
    },
    {
      accessorKey: "_count.productVariants",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={dict.columns.products}
        />
      ),
      cell: ({ row }) => {
        const count = row.original._count?.productVariants || 0
        return (
          <span className="font-medium">
            {count}{" "}
            {count === 1
              ? dict.columns.product
              : dict.columns.productsPlural}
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
        <DataTableColumnHeader
          column={column}
          title={dict.columns.createdAt}
        />
      ),
      cell: ({ row }) => {
        const date = row.getValue("createdAt") as Date
        return formatDate(date)
      },
      meta: {
        label: dict.columns.createdAt,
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
                aria-label={actions.openMenu}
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
                  setTimeout(() => {
                    onEdit?.(variant)
                  }, 0)
                }}
              >
                <Edit2 className="mr-2 h-4 w-4" aria-hidden="true" />
                {actions.edit}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={(e) => {
                  e.preventDefault()
                  setTimeout(() => {
                    onDelete?.(variant)
                  }, 0)
                }}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
                {actions.delete}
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
