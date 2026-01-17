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

import type { DataTableRowAction } from "@/types/data-table"
import type { ColumnDef } from "@tanstack/react-table"
import type { ProductWithRelations } from "../types"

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
}

export function getProductsTableColumns({
  setRowAction,
  statusCounts,
  categoryCounts,
  variantTypeCounts,
}: GetProductsTableColumnsProps): ColumnDef<ProductTableData>[] {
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
      accessorFn: (row) => `${row.name} ${row.code} ${row.description || ""}`,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Product" />
      ),
      cell: ({ row }) => {
        const images = row.original.images
        const firstImage = images?.[0]

        return (
          <Link
            href={`/dashboards/admin/products/${row.original.id}`}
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
        label: "Product Name or Code",
        placeholder: "Search products...",
        variant: "text",
        icon: Package,
      },
      enableColumnFilter: true,
      enableSorting: false,
    },
    {
      accessorKey: "name",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Name" />
      ),
      cell: ({ row }) => {
        return (
          <Link
            href={`/dashboards/admin/products/${row.original.id}`}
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
        <DataTableColumnHeader column={column} title="Status" />
      ),
      cell: ({ row }) => {
        const status = row.getValue("status") as string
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
            {status}
          </Badge>
        )
      },
      meta: {
        label: "Status",
        variant: "multiSelect",
        options: Object.entries(statusCounts).map(([status, count]) => ({
          label: status,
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
        <DataTableColumnHeader column={column} title="Category" />
      ),
      cell: ({ row }) => {
        const category = row.original.category
        return <Badge variant="outline">{category.name}</Badge>
      },
      meta: {
        label: "Category",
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
        <DataTableColumnHeader column={column} title="Variant Type" />
      ),
      cell: ({ row }) => {
        const variantType = row.getValue("variantType") as string
        return (
          <Badge variant="secondary">{variantType.replace("_", " ")}</Badge>
        )
      },
      meta: {
        label: "Variant Type",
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
        <DataTableColumnHeader column={column} title="Visibility" />
      ),
      cell: ({ row }) => {
        const isPublic = row.getValue("isPublic") as boolean
        return (
          <Badge variant={isPublic ? "default" : "secondary"}>
            {isPublic ? "Public" : "Private"}
          </Badge>
        )
      },
      meta: {
        label: "Visibility",
        variant: "select",
        options: [
          {
            label: "Public",
            value: "true",
            icon: Globe,
          },
          {
            label: "Private",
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
        <DataTableColumnHeader column={column} title="Buy Price" />
      ),
      cell: ({ row }) => formatCurrency(row.getValue("buyPrice")),
      enableHiding: true,
    },
    {
      id: "sellingPrice",
      accessorKey: "sellingPrice",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Selling Price" />
      ),
      cell: ({ row }) => formatCurrency(row.getValue("sellingPrice")),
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
    },
    {
      id: "actions",
      cell: function Cell({ row }) {
        const [showDropdown, setShowDropdown] = React.useState(false)

        return (
          <DropdownMenu open={showDropdown} onOpenChange={setShowDropdown}>
            <DropdownMenuTrigger asChild>
              <Button
                aria-label="Open menu"
                variant="ghost"
                className="flex size-8 p-0 data-[state=open]:bg-muted"
              >
                <MoreHorizontal className="size-4" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem asChild>
                <Link href={`/dashboards/admin/products/${row.original.id}`}>
                  <Eye className="mr-2 size-4" aria-hidden="true" />
                  View
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link
                  href={`/dashboards/admin/products/${row.original.id}/edit`}
                >
                  <Edit className="mr-2 size-4" aria-hidden="true" />
                  Edit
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
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
      size: 40,
    },
  ]
}
