"use client"

import * as React from "react"
import Link from "next/link"
import {
  CalendarIcon,
  Download,
  Ellipsis,
  Eye,
  FileText,
  Package,
  Phone,
  RefreshCw,
  Truck,
  User,
  Warehouse,
} from "lucide-react"

import type { InternalDeliveryStatus } from "@prisma/client"
import type { ColumnDef } from "@tanstack/react-table"
import type { DeliveryOrderWithRelations } from "../_lib/queries"

import { DELIVERY_STATUS_CONFIG } from "@/constants/delivery-status"
import { localizeHrefForCurrentPathname } from "@/lib/i18n"
import { getDeliveryNotePdfUrls } from "@/lib/ozone-api"
import {
  formatDeliveryDate,
  formatDeliveryRelativeTime,
  getLocalizedDeliveryStatusLabel,
} from "@/app/[lang]/(delivery-layout)/delivery/_lib/delivery-i18n"
import type { DictionaryType } from "@/lib/get-dictionary"
import type { LocaleType } from "@/types"
import { formatPrice } from "@/lib/format"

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
import { DeliveryStatusBadge } from "./delivery-status-badge"

export type DeliveryOrderRow = DeliveryOrderWithRelations

// Custom row action type for delivery list
interface DeliveryRowAction {
  row: DeliveryOrderRow
  type: "update-status" | "view"
}

interface GetDeliveryTableColumnsProps {
  statusCounts?: Record<string, number>
  companies?: Array<{ id: number; name: string; code: string }>
  warehouses?: Array<{ id: number; name: string; city: string | null }>
  setRowAction?: React.Dispatch<React.SetStateAction<DeliveryRowAction | null>>
  /** Optional: limit status filter options to these statuses */
  categoryStatuses?: InternalDeliveryStatus[]
  locale?: LocaleType
  deliveryDictionary?: DictionaryType["delivery"]
  dictionary?: Record<string, any>
}

export function getDeliveryTableColumns({
  statusCounts,
  companies,
  warehouses,
  setRowAction,
  categoryStatuses,
  locale = "en",
  deliveryDictionary,
  dictionary,
}: GetDeliveryTableColumnsProps = {}): ColumnDef<DeliveryOrderRow>[] {
  const columnsDictionary = dictionary?.legacyColumns ?? {}
  const fallbackStatusLabel = (status: string) => {
    if (!deliveryDictionary) {
      return DELIVERY_STATUS_CONFIG[status as keyof typeof DELIVERY_STATUS_CONFIG]
        ?.name
    }

    return getLocalizedDeliveryStatusLabel(status, locale, deliveryDictionary)
  }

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
          aria-label={columnsDictionary.selectAll ?? "Select all"}
          className="translate-y-0.5"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={columnsDictionary.selectRow ?? "Select row"}
          className="translate-y-0.5"
        />
      ),
      enableSorting: false,
      enableHiding: false,
      size: 40,
    },
    {
      id: "trackingNumber",
      accessorKey: "trackingNumber",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={columnsDictionary.trackingNumber ?? "Tracking #"}
        />
      ),
      cell: ({ row }) => {
        const trackingNumber = row.original.trackingNumber
        const orderNumber = row.original.order?.orderNumber
        return (
          <div className="flex flex-col gap-1">
            <span className="font-medium font-mono text-sm">
              {trackingNumber || "—"}
            </span>
            {orderNumber && (
              <span className="text-xs text-muted-foreground">
                {columnsDictionary.order ?? "Order"}: {orderNumber}
              </span>
            )}
          </div>
        )
      },
      enableColumnFilter: false, // Unified search handles this
      enableSorting: true,
    },
    {
      id: "currentInternalStatus",
      accessorKey: "currentInternalStatus",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={columnsDictionary.status ?? "Status"}
        />
      ),
      cell: ({ row }) => (
        <DeliveryStatusBadge status={row.original.currentInternalStatus} />
      ),
      meta: {
        label: "Status",
        variant: "multiSelect",
        // Filter options based on categoryStatuses if provided
        options: Object.entries(DELIVERY_STATUS_CONFIG)
          .filter(
            ([value]) =>
              !categoryStatuses ||
              categoryStatuses.includes(value as InternalDeliveryStatus)
          )
          .map(([value, config]) => ({
            value,
            label: fallbackStatusLabel(value) ?? config.name,
            count: statusCounts?.[value as InternalDeliveryStatus],
          })),
        icon: RefreshCw,
      },
      filterFn: (row, id, value: string[]) => {
        return value.includes(row.getValue(id))
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    {
      id: "recipient",
      accessorFn: (row) => `${row.recipientName} ${row.recipientPhone}`,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={columnsDictionary.recipient ?? "Recipient"}
        />
      ),
      cell: ({ row }) => {
        const name = row.original.recipientName
        const phone = row.original.recipientPhone
        const city = row.original.recipientCity
        return (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <User className="h-3 w-3 text-muted-foreground" />
              <span className="font-medium">{name}</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Phone className="h-3 w-3" />
              {phone}
            </div>
            {city && (
              <span className="text-xs text-muted-foreground">{city}</span>
            )}
          </div>
        )
      },
      enableColumnFilter: false, // Unified search handles this
      enableSorting: false,
    },
    {
      id: "company",
      accessorFn: (row) => row.company?.name ?? "",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={columnsDictionary.company ?? "Company"}
        />
      ),
      cell: ({ row }) => {
        const company = row.original.company
        if (!company) return <span className="text-muted-foreground">—</span>
        return (
          <div className="flex items-center gap-2">
            <Truck className="h-4 w-4 text-muted-foreground" />
            <span className="font-medium">{company.name}</span>
          </div>
        )
      },
      meta: {
        label: columnsDictionary.company ?? "Company",
        variant: "select",
        icon: Truck,
        options:
          companies?.map((c) => ({
            value: c.name,
            label: c.name,
          })) ?? [],
      },
      filterFn: (row, id, value: string) => {
        return row.getValue(id) === value
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    {
      id: "warehouse",
      accessorFn: (row) => row.warehouse?.name ?? "",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={columnsDictionary.warehouse ?? "Warehouse"}
        />
      ),
      cell: ({ row }) => {
        const warehouse = row.original.warehouse
        if (!warehouse) return <span className="text-muted-foreground">—</span>
        return (
          <div className="flex flex-col gap-0.5">
            <span className="font-medium">{warehouse.name}</span>
            {warehouse.city && (
              <span className="text-xs text-muted-foreground">
                {warehouse.city}
              </span>
            )}
          </div>
        )
      },
      meta: {
        label: columnsDictionary.warehouse ?? "Warehouse",
        variant: "select",
        icon: Warehouse,
        options:
          warehouses?.map((w) => ({
            value: w.name,
            label: `${w.name}${w.city ? ` (${w.city})` : ""}`,
          })) ?? [],
      },
      filterFn: (row, id, value: string) => {
        return row.getValue(id) === value
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    {
      id: "seller",
      accessorFn: (row) =>
        row.order?.seller
          ? `${row.order.seller.firstName} ${row.order.seller.lastName}`
          : "",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={columnsDictionary.seller ?? "Seller"}
        />
      ),
      cell: ({ row }) => {
        const seller = row.original.order?.seller
        if (!seller) return <span className="text-muted-foreground">—</span>
        return (
          <div className="flex flex-col gap-0.5">
            <span className="font-medium">
              {seller.firstName} {seller.lastName}
            </span>
            {seller.storeName && (
              <span className="text-xs text-muted-foreground">
                {seller.storeName}
              </span>
            )}
          </div>
        )
      },
      enableSorting: false,
    },
    {
      id: "codAmount",
      accessorKey: "codAmount",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={columnsDictionary.codAmount ?? "COD Amount"}
        />
      ),
      cell: ({ row }) => {
        const codAmount = row.original.codAmount
        if (!codAmount) return <span className="text-muted-foreground">—</span>
        return (
          <div className="flex flex-col gap-1">
            <span className="font-medium">
              {formatPrice(Number(codAmount))}
            </span>
            <Badge variant="outline" className="text-xs w-fit">
              {columnsDictionary.codBadge ?? "COD"}
            </Badge>
          </div>
        )
      },
      enableSorting: true,
    },
    {
      id: "statusHistory",
      accessorFn: (row) => row._count?.statusHistory ?? 0,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={columnsDictionary.updates ?? "Updates"}
        />
      ),
      cell: ({ row }) => {
        const count = row.original._count?.statusHistory ?? 0
        return (
          <Badge variant="secondary" className="font-mono">
            {count}
          </Badge>
        )
      },
      enableSorting: true,
    },
    {
      id: "createdAt",
      accessorKey: "createdAt",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={columnsDictionary.created ?? "Created"}
        />
      ),
      cell: ({ row }) => {
        const date = row.original.createdAt
        return (
          <div className="flex flex-col gap-0.5">
            <span className="text-sm">
              {formatDeliveryDate(date, locale, "MMM d, yyyy")}
            </span>
            <span className="text-xs text-muted-foreground">
              {deliveryDictionary
                ? formatDeliveryRelativeTime(date, locale, deliveryDictionary)
                : ""}
            </span>
          </div>
        )
      },
      meta: {
        label: columnsDictionary.createdDate ?? "Created Date",
        variant: "dateRange",
        icon: CalendarIcon,
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    {
      id: "updatedAt",
      accessorKey: "updatedAt",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={columnsDictionary.lastUpdate ?? "Last Update"}
        />
      ),
      cell: ({ row }) => {
        const date = row.original.updatedAt
        if (!date) return <span className="text-muted-foreground">—</span>
        return (
          <div className="flex flex-col gap-0.5">
            <span className="text-sm">
              {deliveryDictionary
                ? formatDeliveryRelativeTime(date, locale, deliveryDictionary)
                : ""}
            </span>
          </div>
        )
      },
      enableSorting: true,
    },
    {
      id: "deliveryNoteRef",
      accessorKey: "deliveryNoteRef",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={columnsDictionary.bl ?? "BL"}
        />
      ),
      cell: ({ row }) => {
        const blRef = row.original.deliveryNoteRef
        if (!blRef) return <span className="text-muted-foreground">—</span>

        const pdfUrls = getDeliveryNotePdfUrls(blRef)

        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs"
              >
                <FileText className="h-3.5 w-3.5" />
                {blRef}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem asChild>
                <a
                  href={pdfUrls.standard}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Download className="mr-2 h-4 w-4" />
                  {columnsDictionary.downloadPdf ?? "Download PDF"}
                </a>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <a
                  href={pdfUrls.labelsA4}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Download className="mr-2 h-4 w-4" />
                  {columnsDictionary.labelsA4 ?? "Labels A4"}
                </a>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <a
                  href={pdfUrls.labels10x10}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Download className="mr-2 h-4 w-4" />
                  {columnsDictionary.labels10x10 ?? "Labels 10x10cm"}
                </a>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
      enableSorting: true,
    },
    {
      id: "actions",
      cell: ({ row }) => {
        const deliveryOrder = row.original
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className="flex size-8 p-0 data-[state=open]:bg-muted"
              >
                <Ellipsis className="size-4" />
                <span className="sr-only">
                  {columnsDictionary.openMenu ?? "Open menu"}
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem asChild>
                <Link
                  href={localizeHrefForCurrentPathname(
                    `/dashboards/admin/delivery/${deliveryOrder.id}`
                  )}
                >
                  <Eye className="mr-2 size-4" />
                  {columnsDictionary.viewDetails ?? "View Details"}
                </Link>
              </DropdownMenuItem>
              {deliveryOrder.order && (
                <DropdownMenuItem asChild>
                  <Link
                    href={localizeHrefForCurrentPathname(
                      `/dashboards/admin/orders/${deliveryOrder.order.id}`
                    )}
                  >
                    <Package className="mr-2 size-4" />
                    {columnsDictionary.viewOrder ?? "View Order"}
                  </Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() =>
                  setRowAction?.({
                    row: row.original,
                    type: "update-status",
                  })
                }
              >
                <RefreshCw className="mr-2 size-4" />
                {columnsDictionary.updateStatus ?? "Update Status"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
      size: 40,
    },
  ]
}
