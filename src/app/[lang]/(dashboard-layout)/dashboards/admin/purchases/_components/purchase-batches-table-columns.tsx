"use client"

import * as React from "react"
import {
  CalendarIcon,
  Package,
  ShoppingCart,
  User,
} from "lucide-react"

import type { ColumnDef } from "@tanstack/react-table"
import type { PurchaseBatchWithRelations } from "../types"
import type { AdminDashboardDictionary } from "@/types"
import type { Warehouse } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/stock/transfer/types"

import {
  isPurchaseBatchPartiallyTransferred,
  isPurchaseBatchTransferred,
} from "@/lib/purchase-transfer"
import { formatCurrency, formatDate } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header"
import { PurchaseBatchActions } from "./purchase-batch-actions"

export type PurchaseBatchTableData = PurchaseBatchWithRelations

interface GetPurchaseBatchesTableColumnsProps {
  adminCounts: {
    byName: Record<string, number>
    byId: Record<string, string>
  }
  warehouses: Warehouse[]
  dictionary: AdminDashboardDictionary["purchases"]["list"]["table"]
}

export function getPurchaseBatchesTableColumns({
  adminCounts,
  warehouses,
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
        const isTransferred = isPurchaseBatchTransferred(row.original)
        const isPartiallyTransferred = isPurchaseBatchPartiallyTransferred(
          row.original
        )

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
              {isTransferred && (
                <Badge variant="secondary" className="text-xs w-fit">
                  {dictionary.transferredBadge}
                </Badge>
              )}
              {isPartiallyTransferred && (
                <Badge variant="secondary" className="text-xs w-fit">
                  {dictionary.partialTransferredBadge}
                </Badge>
              )}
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
        <PurchaseBatchActions
          batch={row.original}
          warehouses={warehouses}
          dictionary={dictionary}
        />
      ),
      enableSorting: false,
      enableHiding: false,
    },
  ]
}
