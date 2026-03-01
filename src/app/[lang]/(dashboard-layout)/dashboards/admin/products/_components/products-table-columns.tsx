"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import {
  CalendarIcon,
  Edit,
  Eye,
  Globe,
  MoreHorizontal,
  Package,
  Shield,
  Tag,
  Trash2,
} from "lucide-react"

import type { DictionaryType } from "@/lib/get-dictionary"
import type { DataTableRowAction } from "@/types/data-table"
import type { ColumnDef } from "@tanstack/react-table"
import type { ProductWithRelations } from "../types"

import { localizeHrefForCurrentPathname } from "@/lib/i18n"
import { formatCurrency, formatDate } from "@/lib/utils"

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

export type ProductTableData = ProductWithRelations

interface GetProductsTableColumnsProps {
  setRowAction: React.Dispatch<
    React.SetStateAction<DataTableRowAction<ProductTableData> | null>
  >
  statusCounts: Record<string, number>
  categoryCounts: Record<string, number>
  variantTypeCounts: Record<string, number>
  dictionary: DictionaryType["adminDashboard"]["products"]["list"]
}

export function getProductsTableColumns({
  setRowAction,
  statusCounts,
  categoryCounts,
  variantTypeCounts,
  dictionary,
}: GetProductsTableColumnsProps): ColumnDef<ProductTableData>[] {
  const { table, statuses, visibility } = dictionary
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
          aria-label={dictionary.table.filters.selectAllAriaLabel}
          className="translate-y-0.5"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={dictionary.table.filters.selectRowAriaLabel}
          className="translate-y-0.5"
        />
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      id: "search",
      accessorFn: (row) => `${row.name} ${row.code} ${row.description || ""}`,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={table.columns.product} />
      ),
      cell: ({ row }) => {
        const images = row.original.images
        const firstImage = images?.[0]

        return (
          <Link
            href={localizeHrefForCurrentPathname(
              `/dashboards/admin/products/${row.original.id}`
            )}
            className="flex items-center space-x-3 hover:bg-muted/50 rounded-md p-1 -m-1 transition-colors"
          >
            {firstImage ? (
              <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-md bg-muted">
                <Image
                  src={firstImage}
                  alt={row.original.name}
                  width={40}
                  height={40}
                  className="h-full w-full object-cover"
                  loading="lazy"
                  decoding="async"
                />
              </div>
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-muted">
                <Package className="h-5 w-5 text-muted-foreground" />
              </div>
            )}
            <div className="flex flex-col gap-1">
              <span className="max-w-32 truncate font-medium sm:max-w-72 md:max-w-[31rem] hover:text-primary transition-colors">
                {row.original.name}
              </span>
              <Badge variant="outline" className="font-mono text-xs w-fit">
                {row.original.code}
              </Badge>
            </div>
          </Link>
        )
      },
      meta: {
        label: table.columns.product,
        placeholder: dictionary.table.filters.searchPlaceholder,
        variant: "text",
        icon: Package,
      },
      enableColumnFilter: true,
      enableSorting: false,
    },
    {
      accessorKey: "name",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={table.columns.name} />
      ),
      cell: ({ row }) => {
        return (
          <Link
            href={localizeHrefForCurrentPathname(
              `/dashboards/admin/products/${row.original.id}`
            )}
            className="flex space-x-2 hover:text-primary transition-colors"
          >
            <span className="max-w-32 truncate font-medium sm:max-w-72 md:max-w-[31rem]">
              {row.getValue("name")}
            </span>
          </Link>
        )
      },
    },
    {
      id: "status",
      accessorKey: "status",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={table.columns.status} />
      ),
      cell: ({ row }) => {
        const status = row.getValue("status") as string
        const statusLabel = statuses[status as keyof typeof statuses] || status
        return (
          <Badge
            variant={
              status === "AVAILABLE"
                ? "default"
                : status === "DRAFT"
                  ? "secondary"
                  : "destructive"
            }
          >
            {statusLabel}
          </Badge>
        )
      },
      meta: {
        label: table.columns.status,
        variant: "multiSelect",
        options: Object.entries(statusCounts).map(([status, count]) => ({
          label: statuses[status as keyof typeof statuses] || status,
          value: status,
          count,
          icon: Tag,
        })),
        icon: Tag,
      },
      enableColumnFilter: true,
    },
    {
      id: "category",
      accessorFn: (row) => row.category.name,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={table.columns.category} />
      ),
      cell: ({ row }) => {
        const category = row.original.category
        return <Badge variant="outline">{category.name}</Badge>
      },
      meta: {
        label: table.columns.category,
        variant: "multiSelect",
        options: Object.entries(categoryCounts).map(([category, count]) => ({
          label: category,
          value: category,
          count,
          icon: Package,
        })),
        icon: Package,
      },
      enableColumnFilter: true,
    },
    {
      id: "variantType",
      accessorKey: "variantType",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={table.columns.variantType}
        />
      ),
      cell: ({ row }) => {
        const variantType = row.getValue("variantType") as string
        return (
          <Badge variant="secondary">{variantType.replace("_", " ")}</Badge>
        )
      },
      meta: {
        label: table.columns.variantType,
        variant: "multiSelect",
        options: Object.entries(variantTypeCounts).map(([type, count]) => ({
          label: type.replace("_", " "),
          value: type,
          count,
          icon: Shield,
        })),
        icon: Shield,
      },
      enableColumnFilter: true,
    },
    {
      id: "isPublic",
      accessorKey: "isPublic",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={table.columns.visibility}
        />
      ),
      cell: ({ row }) => {
        const isPublic = row.getValue("isPublic") as boolean
        return (
          <Badge variant={isPublic ? "default" : "secondary"}>
            {isPublic ? visibility.public : visibility.private}
          </Badge>
        )
      },
      meta: {
        label: table.columns.visibility,
        variant: "select",
        options: [
          {
            label: visibility.public,
            value: "true",
            icon: Globe,
          },
          {
            label: visibility.private,
            value: "false",
            icon: Shield,
          },
        ],
        icon: Globe,
      },
      enableColumnFilter: true,
    },
    {
      id: "buyPrice",
      accessorKey: "buyPrice",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={table.columns.buyPrice} />
      ),
      cell: ({ row }) => formatCurrency(row.getValue("buyPrice")),
      enableHiding: true,
    },
    {
      id: "sellingPrice",
      accessorKey: "sellingPrice",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={table.columns.sellingPrice}
        />
      ),
      cell: ({ row }) => formatCurrency(row.getValue("sellingPrice")),
      enableHiding: true,
    },
    {
      id: "createdAt",
      accessorKey: "createdAt",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={table.columns.createdAt}
        />
      ),
      cell: ({ row }) => {
        const date = row.getValue("createdAt") as Date
        return formatDate(date)
      },
      meta: {
        label: table.columns.createdAt,
        variant: "dateRange",
        icon: CalendarIcon,
      },
      enableColumnFilter: true,
    },
    {
      id: "actions",
      cell: function Cell({ row }) {
        const [showDropdown, setShowDropdown] = React.useState(false)

        return (
          <DropdownMenu open={showDropdown} onOpenChange={setShowDropdown}>
            <DropdownMenuTrigger asChild>
              <Button
                aria-label={dictionary.actions.view}
                variant="ghost"
                className="flex size-8 p-0 data-[state=open]:bg-muted"
              >
                <MoreHorizontal className="size-4" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem asChild>
                <Link
                  href={localizeHrefForCurrentPathname(
                    `/dashboards/admin/products/${row.original.id}`
                  )}
                >
                  <Eye className="mr-2 size-4" aria-hidden="true" />
                  {dictionary.actions.view}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link
                  href={localizeHrefForCurrentPathname(
                    `/dashboards/admin/products/${row.original.id}/edit`
                  )}
                >
                  <Edit className="mr-2 size-4" aria-hidden="true" />
                  {dictionary.actions.edit}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() => {
                  setRowAction({ row, variant: "delete" })
                  setShowDropdown(false)
                }}
              >
                <Trash2 className="mr-2 size-4" aria-hidden="true" />
                {dictionary.actions.delete}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
      size: 40,
    },
  ]
}
