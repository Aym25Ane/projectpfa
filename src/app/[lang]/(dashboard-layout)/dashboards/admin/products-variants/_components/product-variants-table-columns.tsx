"use client"

import { Edit, Eye, MoreHorizontal, Search, Trash2 } from "lucide-react"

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
  onEdit: (variant: ProductVariantWithDetails) => void
  onDelete: (variant: ProductVariantWithDetails) => void
}

export function getProductVariantColumns({
  onEdit,
  onDelete,
}: GetProductVariantColumnsProps): ColumnDef<ProductVariantWithDetails>[] {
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
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label="Select row"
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
        <DataTableColumnHeader column={column} title="Product Variant" />
      ),
      cell: ({ row }) => {
        const variant = row.original
        return (
          <div className="flex flex-col">
            <span className="font-medium">{variant.name}</span>
            <span className="text-sm text-muted-foreground">
              SKU: {variant.sku}
            </span>
          </div>
        )
      },
      meta: {
        label: "Search",
        placeholder: "Search variants...",
        variant: "text",
        icon: Search,
      },
      enableColumnFilter: true,
      enableSorting: false,
    },
    {
      accessorKey: "type",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Variant Type" />
      ),
      cell: ({ row }) => {
        const variant = row.original
        let variantType = "NONE"
        let typeLabel = "No Variant"

        if (variant.color && variant.size) {
          variantType = "COLOR_SIZE"
          typeLabel = "Color & Size"
        } else if (variant.customType) {
          variantType = "CUSTOM"
          typeLabel = "Custom"
        }

        const typeColors = {
          COLOR_SIZE: "bg-blue-100 text-blue-800",
          CUSTOM: "bg-purple-100 text-purple-800",
          NONE: "bg-gray-100 text-gray-800",
        }

        return (
          <Badge
            variant="secondary"
            className={typeColors[variantType as keyof typeof typeColors]}
          >
            {typeLabel}
          </Badge>
        )
      },
    },
    {
      accessorKey: "details",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Variant Details" />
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

        return <span className="text-muted-foreground">No variant details</span>
      },
      enableSorting: false,
    },
    {
      accessorKey: "assignedProducts",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Assigned Products" />
      ),
      cell: ({ row }) => {
        const variant = row.original
        const assignmentCount = variant._count?.productAssignments || 0

        if (assignmentCount === 0) {
          return <span className="text-muted-foreground">Not assigned</span>
        }

        return (
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs">
              {assignmentCount} {assignmentCount === 1 ? "product" : "products"}
            </Badge>
          </div>
        )
      },
      enableSorting: false,
    },
    {
      accessorKey: "createdAt",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Created At" />
      ),
      cell: ({ row }) => formatDate(row.original.createdAt),
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => {
        const variant = row.original

        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0">
                <span className="sr-only">Open menu</span>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Actions</DropdownMenuLabel>
              <DropdownMenuItem
                onClick={() => navigator.clipboard.writeText(variant.sku)}
              >
                Copy SKU
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => onEdit(variant)}>
                <Edit className="mr-2 h-4 w-4" />
                Edit variant
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Eye className="mr-2 h-4 w-4" />
                View assignments
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => onDelete(variant)}
                className="text-destructive"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete variant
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
