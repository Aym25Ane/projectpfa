"use client"

import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Edit2,
  Trash2,
} from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"
import type { VariantWithCategory } from "../types"
import { VariantCategory } from "../types"
import { formatDate } from "@/lib/utils"

interface GetVariantColumnsProps {
  onEdit: (variant: VariantWithCategory) => void
  onDelete: (variant: VariantWithCategory) => void
}

export function getVariantColumns({
  onEdit,
  onDelete,
}: GetVariantColumnsProps): ColumnDef<VariantWithCategory>[] {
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
      accessorKey: "name",
      header: "Name",
      cell: ({ row }) => {
        const variant = row.original
        return (
          <div className="flex items-center gap-2">
            {variant.category === VariantCategory.COLOR && variant.hexCode && (
              <div
                className="h-4 w-4 rounded-full border border-gray-300"
                style={{ backgroundColor: variant.hexCode }}
              />
            )}
            <span className="font-medium">{variant.name}</span>
          </div>
        )
      },
    },
    {
      accessorKey: "category",
      header: "Category",
      cell: ({ row }) => {
        const category = row.getValue("category") as VariantCategory
        const categoryLabels = {
          [VariantCategory.COLOR]: { label: "Color", variant: "default" as const },
          [VariantCategory.SIZE]: { label: "Size", variant: "secondary" as const },
          [VariantCategory.CUSTOM]: { label: "Custom", variant: "outline" as const },
        }
        
        const config = categoryLabels[category]
        return <Badge variant={config.variant}>{config.label}</Badge>
      },
      filterFn: (row, id, value) => {
        return value.includes(row.getValue(id))
      },
    },
    {
      accessorKey: "hexCode",
      header: "Color",
      cell: ({ row }) => {
        const variant = row.original
        if (variant.category !== VariantCategory.COLOR || !variant.hexCode) {
          return <span className="text-muted-foreground">—</span>
        }
        return (
          <div className="flex items-center gap-2">
            <div
              className="h-6 w-6 rounded border border-gray-300"
              style={{ backgroundColor: variant.hexCode }}
            />
            <span className="font-mono text-sm">{variant.hexCode}</span>
          </div>
        )
      },
    },
    {
      accessorKey: "sortOrder",
      header: "Sort Order",
      cell: ({ row }) => {
        const variant = row.original
        if (variant.category !== VariantCategory.SIZE || variant.sortOrder === undefined) {
          return <span className="text-muted-foreground">—</span>
        }
        return <span>{variant.sortOrder}</span>
      },
    },
    {
      accessorKey: "_count.productVariants",
      header: "Products",
      cell: ({ row }) => {
        const count = row.original._count?.productVariants || 0
        return <span className="text-sm text-muted-foreground">{count}</span>
      },
    },
    {
      accessorKey: "createdAt",
      header: "Created",
      cell: ({ row }) => {
        const date = row.getValue("createdAt") as Date
        return <span className="text-sm text-muted-foreground">{formatDate(date)}</span>
      },
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => {
        const variant = row.original
        return (
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onEdit(variant)}
              className="h-8 w-8"
            >
              <Edit2 className="h-4 w-4" />
              <span className="sr-only">Edit variant</span>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onDelete(variant)}
              className="h-8 w-8 text-destructive hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
              <span className="sr-only">Delete variant</span>
            </Button>
          </div>
        )
      },
      enableSorting: false,
      enableHiding: false,
    },
  ]
}
