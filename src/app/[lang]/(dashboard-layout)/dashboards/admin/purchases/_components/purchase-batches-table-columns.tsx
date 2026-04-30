"use client"

import * as React from "react"
import Link from "next/link"
import {
  CalendarIcon,
  Eye,
  MoreHorizontal,
  Package,
  ShoppingCart,
  User,
} from "lucide-react"

import type { ColumnDef } from "@tanstack/react-table"
import type { PurchaseBatchWithRelations } from "../types"
import type { AdminDashboardDictionary } from "@/types"

import { localizeHrefForCurrentPathname } from "@/lib/i18n"
import { formatCurrency, formatDate } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header"

export type PurchaseBatchTableData = PurchaseBatchWithRelations

interface GetPurchaseBatchesTableColumnsProps {
  adminCounts: {
    byName: Record<string, number>
    byId: Record<string, string>
  }
  dictionary: AdminDashboardDictionary["purchases"]["list"]["table"]
}

export function getPurchaseBatchesTableColumns({
  adminCounts,
  dictionary,
}: GetPurchaseBatchesTableColumnsProps): ColumnDef<PurchaseBatchTableData>[] {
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
          aria-label={dictionary.columns.selectAll}
          className="translate-y-0.5"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={dictionary.columns.selectRow}
          className="translate-y-0.5"
        />
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      id: "search",
      accessorFn: (row) =>
        `${row.admin.firstName} ${row.admin.lastName} ${row.admin.email} ${row.notes || ""}`,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={dictionary.columns.purchaseBatch}
        />
      ),
      cell: ({ row }) => {
        return (
          <div className="flex items-center space-x-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-muted">
              <ShoppingCart className="h-5 w-5 text-muted-foreground" />
            </div>
            <div className="flex flex-col gap-1">
              <span className="max-w-32 truncate font-medium sm:max-w-72 md:max-w-[31rem]">
                {dictionary.batchNumber.replace(
                  "{id}",
                  row.original.id.toString()
                )}
              </span>
              <Badge variant="outline" className="text-xs w-fit">
                {dictionary.itemsCount.replace(
                  "{count}",
                  row.original._count.purchases.toString()
                )}
              </Badge>
            </div>
          </div>
        )
      },
      meta: {
        label: dictionary.filters.adminNameOrNotes,
        placeholder: dictionary.filters.searchPlaceholder,
        variant: "text",
        icon: ShoppingCart,
      },
      enableColumnFilter: true,
      enableSorting: false,
    },
    {
      id: "admin",
      accessorFn: (row) => `${row.admin.firstName} ${row.admin.lastName}`,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={dictionary.columns.admin} />
      ),
      cell: ({ row }) => {
        const admin = row.original.admin
        return (
          <div className="flex flex-col gap-1">
            <span className="font-medium">
              {admin.firstName} {admin.lastName}
            </span>
            <span className="text-xs text-muted-foreground">{admin.email}</span>
          </div>
        )
      },
      meta: {
        label: dictionary.columns.admin,
        variant: "multiSelect",
        options: Object.entries(adminCounts.byName).map(([admin, count]) => ({
          label: admin,
          value:
            Object.keys(adminCounts.byId).find(
              (id) => adminCounts.byId[id] === admin
            ) || admin,
          count,
          icon: User,
        })),
        icon: User,
      },
      enableColumnFilter: true,
    },
    {
      accessorKey: "_count.purchases",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={dictionary.columns.items} />
      ),
      cell: ({ row }) => {
        const count = row.original._count.purchases
        return (
          <div className="flex items-center space-x-2">
            <Package className="h-4 w-4 text-muted-foreground" />
            <Badge variant="secondary">{count}</Badge>
          </div>
        )
      },
      enableSorting: false,
    },
    {
      accessorKey: "totalQuantity",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={dictionary.columns.totalQuantity}
        />
      ),
      cell: ({ row }) => {
        const totalQuantity = row.original.purchases.reduce(
          (sum, purchase) => sum + purchase.quantity,
          0
        )
        return <Badge variant="secondary">{totalQuantity}</Badge>
      },
      enableSorting: false,
    },
    {
      accessorKey: "totalPrice",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={dictionary.columns.totalPrice}
        />
      ),
      cell: ({ row }) => formatCurrency(row.original.totalPrice),
      enableSorting: true,
    },
    {
      accessorKey: "notes",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={dictionary.columns.notes} />
      ),
      cell: ({ row }) => {
        const notes = row.original.notes
        return (
          <span className="max-w-32 truncate sm:max-w-72 md:max-w-[31rem]">
            {notes || "-"}
          </span>
        )
      },
      enableSorting: false,
    },
    {
      accessorKey: "createdAt",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={dictionary.columns.createdAt}
        />
      ),
      cell: ({ row }) => {
        return (
          <div className="flex items-center space-x-2">
            <CalendarIcon className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm">
              {formatDate(row.original.createdAt)}
            </span>
          </div>
        )
      },
    },
    {
      id: "actions",
      cell: ({ row }) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              aria-label={dictionary.actions.openMenu}
              variant="ghost"
              className="flex size-8 p-0 data-[state=open]:bg-muted"
            >
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            <DropdownMenuItem asChild>
              <Link
                href={localizeHrefForCurrentPathname(
                  `/dashboards/admin/purchases/${row.original.id}`
                )}
              >
                <Eye className="mr-2 size-4" />
                {dictionary.actions.viewDetails}
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
      enableSorting: false,
      enableHiding: false,
    },
  ]
}
