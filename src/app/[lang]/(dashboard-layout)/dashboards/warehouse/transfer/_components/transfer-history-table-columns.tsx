"use client"

import * as React from "react"
import { format, formatDistanceToNow } from "date-fns"
import {
  Calendar,
  Clock,
  Hash,
  Package,
  StickyNote,
  Tag,
  User,
} from "lucide-react"

import type { ColumnDef } from "@tanstack/react-table"
import type { TransferHistoryItem } from "../types"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header"

interface GetTransferHistoryTableColumnsProps {
  categoryCounts: Record<string, number>
  periodCounts: Record<string, number>
}

export function getTransferHistoryTableColumns({
  categoryCounts,
  periodCounts,
}: GetTransferHistoryTableColumnsProps): ColumnDef<TransferHistoryItem>[] {
  return [
    {
      id: "search",
      accessorFn: (row) =>
        `${row.product.name} ${row.product.code} ${row.variant.name}`,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Product" />
      ),
      cell: ({ row }) => {
        const transfer = row.original
        const product = transfer.product
        const variant = transfer.variant

        return (
          <div className="flex items-center space-x-3">
            <Avatar className="h-10 w-10 shrink-0 rounded-lg">
              <AvatarImage
                src={product.image}
                alt={product.name}
                className="object-cover"
              />
              <AvatarFallback className="rounded-lg">
                <Package className="h-5 w-5" />
              </AvatarFallback>
            </Avatar>

            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-medium truncate max-w-32 sm:max-w-72 md:max-w-[31rem]">
                  {product.name}
                </span>
                {transfer.isNew && (
                  <Badge
                    variant="default"
                    className="shrink-0 bg-green-600 text-white hover:bg-green-700"
                  >
                    New
                  </Badge>
                )}
              </div>

              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Hash className="h-3 w-3" />
                <span className="font-mono">{product.code}</span>
                {variant.colorHex && (
                  <div
                    className="h-3 w-3 rounded-full border border-border"
                    style={{ backgroundColor: variant.colorHex }}
                    title={variant.colorName}
                  />
                )}
              </div>
            </div>
          </div>
        )
      },
      meta: {
        label: "Product Name, Code, or Variant",
        placeholder: "Search transfers...",
        variant: "text",
        icon: Package,
      },
      enableColumnFilter: true,
      enableSorting: false,
    },
    {
      id: "variant",
      accessorFn: (row) => row.variant.name,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Variant" />
      ),
      cell: ({ row }) => {
        const variant = row.original.variant

        return (
          <div className="space-y-1">
            <div className="font-medium">{variant.name}</div>
            {(variant.colorName || variant.sizeName) && (
              <div className="text-sm text-muted-foreground">
                {[variant.colorName, variant.sizeName]
                  .filter(Boolean)
                  .join(" • ")}
              </div>
            )}
          </div>
        )
      },
      enableSorting: false,
    },
    {
      id: "category",
      accessorFn: (row) => row.product.categoryName,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Category" />
      ),
      cell: ({ row }) => {
        const categoryName = row.original.product.categoryName

        return (
          <div className="flex items-center gap-2">
            <Tag className="h-4 w-4 text-muted-foreground" />
            <Badge variant="outline">{categoryName}</Badge>
          </div>
        )
      },
      meta: {
        label: "Category",
        variant: "multiSelect",
        options: Object.entries(categoryCounts).map(([category, count]) => ({
          label: category,
          value: category,
          count,
          icon: Tag,
        })),
        icon: Tag,
      },
      enableColumnFilter: true,
      filterFn: (row, id, value) => {
        return value.includes(row.getValue(id))
      },
    },
    {
      id: "quantity",
      accessorKey: "quantity",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Quantity" />
      ),
      cell: ({ row }) => {
        const quantity = row.getValue("quantity") as number

        const getQuantityBadgeVariant = (qty: number) => {
          if (qty >= 50) return "default"
          if (qty >= 20) return "secondary"
          return "outline"
        }

        return (
          <Badge
            variant={getQuantityBadgeVariant(quantity)}
            className="font-mono"
          >
            <Package className="mr-1 h-3 w-3" />
            {quantity}
          </Badge>
        )
      },
    },
    {
      id: "transferredBy",
      accessorFn: (row) => row.transferredBy.name,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Transferred By" />
      ),
      cell: ({ row }) => {
        const transferredBy = row.original.transferredBy

        return (
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-muted-foreground" />
            <span className="font-medium">{transferredBy.name}</span>
          </div>
        )
      },
      enableSorting: false,
    },
    {
      id: "transferredAt",
      accessorKey: "transferredAt",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Transfer Date" />
      ),
      cell: ({ row }) => {
        const date = new Date(row.getValue("transferredAt") as string | Date)

        return (
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">
                {formatDistanceToNow(date, { addSuffix: true })}
              </span>
            </div>
            <div className="text-sm text-muted-foreground">
              {format(date, "MMM dd, yyyy 'at' HH:mm")}
            </div>
          </div>
        )
      },
      meta: {
        label: "Transfer Date",
        variant: "dateRange",
        icon: Calendar,
      },
      enableColumnFilter: true,
      sortingFn: "datetime",
    },
    {
      id: "period",
      accessorFn: (row) => {
        const date = new Date(row.transferredAt)
        const now = new Date()
        const diffHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60)

        if (diffHours <= 24) return "24h"
        if (diffHours <= 48) return "48h"
        if (diffHours <= 168) return "week" // 7 days
        if (diffHours <= 720) return "month" // 30 days
        return "older"
      },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Period" />
      ),
      cell: ({ row }) => {
        const period = row.getValue("period") as string
        const isNew = row.original.isNew

        const getPeriodLabel = (p: string) => {
          switch (p) {
            case "24h":
              return "Last 24h"
            case "48h":
              return "Last 48h"
            case "week":
              return "This week"
            case "month":
              return "This month"
            default:
              return "Older"
          }
        }

        return (
          <Badge
            variant={isNew ? "default" : "secondary"}
            className={
              isNew ? "bg-green-600 text-white hover:bg-green-700" : ""
            }
          >
            {getPeriodLabel(period)}
          </Badge>
        )
      },
      meta: {
        label: "Period",
        variant: "multiSelect",
        options: Object.entries(periodCounts).map(([period, count]) => ({
          label:
            period === "24h"
              ? "Last 24 Hours"
              : period === "48h"
                ? "Last 48 Hours"
                : period === "week"
                  ? "Last Week"
                  : period === "month"
                    ? "Last Month"
                    : period,
          value: period,
          count,
          icon: Clock,
        })),
        icon: Clock,
      },
      enableColumnFilter: true,
      filterFn: (row, id, value) => {
        return value.includes(row.getValue(id))
      },
    },
    {
      id: "notes",
      accessorKey: "notes",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Notes" />
      ),
      cell: ({ row }) => {
        const notes = row.getValue("notes") as string | undefined

        if (!notes) {
          return <span className="text-muted-foreground">—</span>
        }

        return (
          <div className="flex items-center gap-2">
            <StickyNote className="h-4 w-4 text-muted-foreground" />
            <div className="max-w-[200px] truncate" title={notes}>
              {notes}
            </div>
          </div>
        )
      },
      enableSorting: false,
    },
  ]
}
