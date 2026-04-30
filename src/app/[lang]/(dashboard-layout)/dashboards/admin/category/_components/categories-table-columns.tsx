"use client"

import { Edit, Trash2 } from "lucide-react"

import type { DictionaryType } from "@/lib/get-dictionary"
import type { LocaleType } from "@/types"
import type { ColumnDef } from "@tanstack/react-table"
import type { CategoryWithProductCount } from "../types"

import { formatDate } from "@/lib/format"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { DataTableColumnHeader } from "@/components/ui/data-table/data-table-column-header"

interface CategoryColumnsProps {
  dictionary: DictionaryType["adminDashboard"]["categories"]
  locale: LocaleType
  onEdit: (category: CategoryWithProductCount) => void
  onDelete: (category: CategoryWithProductCount) => void
}

export function getCategoryColumns({
  dictionary,
  locale,
  onEdit,
  onDelete,
}: CategoryColumnsProps): ColumnDef<CategoryWithProductCount>[] {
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
          aria-label={dictionary.table.selectAllAriaLabel}
          className="translate-y-[2px]"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={dictionary.table.selectRowAriaLabel}
          className="translate-y-[2px]"
        />
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: "name",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={dictionary.table.name}
          dictionary={dictionary.columnHeader}
        />
      ),
      cell: ({ row }) => {
        const category = row.original
        return (
          <div className="flex flex-col">
            <span className="font-medium">{category.name}</span>
            <span className="text-sm text-muted-foreground">
              {category.slug}
            </span>
          </div>
        )
      },
    },
    {
      accessorKey: "description",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={dictionary.table.description}
          dictionary={dictionary.columnHeader}
        />
      ),
      cell: ({ row }) => {
        const description = row.getValue("description") as string
        return (
          <div className="max-w-[300px]">
            {description ? (
              <span className="truncate text-sm">{description}</span>
            ) : (
              <span className="text-sm text-muted-foreground">
                {dictionary.table.noDescription}
              </span>
            )}
          </div>
        )
      },
    },
    {
      accessorKey: "_count.products",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={dictionary.table.products}
          dictionary={dictionary.columnHeader}
        />
      ),
      cell: ({ row }) => {
        const count = row.original._count.products
        return (
          <Badge variant={count > 0 ? "default" : "secondary"}>
            {dictionary.table.productCount.replace("{count}", String(count))}
          </Badge>
        )
      },
    },
    {
      accessorKey: "createdAt",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={dictionary.table.created}
          dictionary={dictionary.columnHeader}
        />
      ),
      cell: ({ row }) => {
        const date = row.getValue("createdAt") as Date
        return (
          <div className="flex flex-col">
            <span className="text-sm">
              {formatDate(
                date,
                {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                },
                locale
              )}
            </span>
            <span className="text-xs text-muted-foreground">
              {formatDate(date, { hour: "2-digit", minute: "2-digit" }, locale)}
            </span>
          </div>
        )
      },
    },
    {
      id: "actions",
      header: dictionary.table.actions,
      cell: ({ row }) => {
        const category = row.original

        return (
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onEdit(category)}
              className="h-8 w-8 p-0"
            >
              <Edit className="h-4 w-4" />
              <span className="sr-only">{dictionary.actions.editCategory}</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onDelete(category)}
              className="h-8 w-8 p-0 text-destructive hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
              <span className="sr-only">
                {dictionary.actions.deleteCategory}
              </span>
            </Button>
          </div>
        )
      },
    },
  ]
}
