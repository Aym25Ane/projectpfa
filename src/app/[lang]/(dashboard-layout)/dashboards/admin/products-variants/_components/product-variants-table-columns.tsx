"use client"

import {
  Edit,
  Eye,
  MoreHorizontal,
  Package,
  Search,
  Shapes,
  Trash2,
} from "lucide-react"

import type { DictionaryType } from "@/lib/get-dictionary"
import type { ColumnDef } from "@tanstack/react-table"
import type { ProductVariantWithDetails } from "../types"

import { formatDate } from "@/lib/format"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header"

interface GetProductVariantColumnsProps {
  dictionary: DictionaryType["adminDashboard"]["productVariants"]
  variantTypeCounts: Record<string, number>
  onEdit: (variant: ProductVariantWithDetails) => void
  onDelete: (variant: ProductVariantWithDetails) => void
}

function getVariantType(variant: ProductVariantWithDetails) {
  if (variant.color && variant.size) return "color-size"
  if (variant.customType) return "custom"
  return "none"
}

export function getProductVariantColumns({
  dictionary,
  variantTypeCounts,
  onEdit,
  onDelete,
}: GetProductVariantColumnsProps): ColumnDef<ProductVariantWithDetails>[] {
  const { table: tableDict, variantTypes, actions } = dictionary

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
          aria-label={tableDict.filters.selectAllAriaLabel}
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={tableDict.filters.selectRowAriaLabel}
        />
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      id: "search",
      accessorFn: (row) =>
        `${row.name} ${row.sku} ${row.color?.name || ""} ${row.size?.name || ""} ${row.customType?.name || ""} ${row.customValue || ""}`,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={tableDict.columns.productVariant}
        />
      ),
      cell: ({ row }) => {
        const variant = row.original
        return (
          <div className="flex flex-col">
            <span className="font-medium">{variant.name}</span>
            <span className="text-sm text-muted-foreground">
              {tableDict.columns.sku}: {variant.sku}
            </span>
          </div>
        )
      },
      meta: {
        label: tableDict.filters.searchLabel,
        placeholder: tableDict.filters.searchPlaceholder,
        variant: "text",
        icon: Search,
      },
      enableColumnFilter: true,
      enableSorting: false,
    },
    {
      id: "variantType",
      accessorFn: (row) => getVariantType(row),
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={tableDict.columns.variantType}
        />
      ),
      cell: ({ row }) => {
        const variant = row.original
        const variantType = getVariantType(variant)

        const typeColors = {
          "color-size": "bg-blue-100 text-blue-800",
          custom: "bg-purple-100 text-purple-800",
          none: "bg-gray-100 text-gray-800",
        }

        return (
          <Badge
            variant="secondary"
            className={typeColors[variantType as keyof typeof typeColors]}
          >
            {variantTypes[variantType]}
          </Badge>
        )
      },
      meta: {
        label: tableDict.filters.variantTypeTitle,
        variant: "multiSelect",
        options: [
          {
            label: variantTypes["color-size"],
            value: "color-size",
            count: variantTypeCounts["color-size"] ?? 0,
            icon: Shapes,
          },
          {
            label: variantTypes.custom,
            value: "custom",
            count: variantTypeCounts.custom ?? 0,
            icon: Package,
          },
          {
            label: variantTypes.none,
            value: "none",
            count: variantTypeCounts.none ?? 0,
            icon: Package,
          },
        ],
        icon: Shapes,
      },
      enableColumnFilter: true,
    },
    {
      accessorKey: "details",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={tableDict.columns.variantDetails}
        />
      ),
      cell: ({ row }) => {
        const variant = row.original

        if (variant.color && variant.size) {
          return (
            <div className="flex flex-wrap gap-1">
              <Badge variant="outline" className="text-xs">
                {variant.color.name}
              </Badge>
              <Badge variant="outline" className="text-xs">
                {variant.size.name}
              </Badge>
            </div>
          )
        }

        if (variant.customType && variant.customValue) {
          return (
            <div className="flex flex-col">
              <span className="text-sm font-medium">
                {variant.customType.name}
              </span>
              <span className="text-sm text-muted-foreground">
                {variant.customValue}
              </span>
            </div>
          )
        }

        return (
          <span className="text-muted-foreground">
            {tableDict.empty.noVariantDetails}
          </span>
        )
      },
      enableSorting: false,
    },
    {
      accessorKey: "assignedProducts",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={tableDict.columns.assignedProducts}
        />
      ),
      cell: ({ row }) => {
        const variant = row.original
        const assignmentCount = variant._count?.productAssignments || 0

        if (assignmentCount === 0) {
          return (
            <span className="text-muted-foreground">
              {tableDict.empty.notAssigned}
            </span>
          )
        }

        return (
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs">
              {assignmentCount}{" "}
              {assignmentCount === 1
                ? tableDict.columns.product
                : tableDict.columns.products}
            </Badge>
          </div>
        )
      },
      enableSorting: false,
    },
    {
      accessorKey: "createdAt",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={tableDict.columns.createdAt}
        />
      ),
      cell: ({ row }) => formatDate(row.original.createdAt),
    },
    {
      id: "actions",
      header: tableDict.columns.actions,
      cell: ({ row }) => {
        const variant = row.original

        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0">
                <span className="sr-only">{actions.openMenu}</span>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>{tableDict.columns.actions}</DropdownMenuLabel>
              <DropdownMenuItem
                onClick={() => navigator.clipboard.writeText(variant.sku)}
              >
                {actions.copySku}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => onEdit(variant)}>
                <Edit className="mr-2 h-4 w-4" />
                {actions.editVariant}
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Eye className="mr-2 h-4 w-4" />
                {actions.viewAssignments}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => onDelete(variant)}
                className="text-destructive"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                {actions.deleteVariant}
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
