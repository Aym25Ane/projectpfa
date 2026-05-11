"use client"

import * as React from "react"
import Link from "next/link"
import {
  Building2,
  CalendarIcon,
  Eye,
  Home,
  Package,
  Phone,
  RefreshCw,
  Truck,
  User,
  UserPlus,
  Warehouse,
} from "lucide-react"

import type { InternalDeliveryStatus } from "@prisma/client"
import type { ColumnDef } from "@tanstack/react-table"
import type { UnifiedDelivery } from "../_lib/unified-queries"

import { DELIVERY_STATUS_CONFIG } from "@/constants/delivery-status"
import { formatPrice, formatRelativeTime } from "@/lib/format"
import { localizeHrefForCurrentPathname } from "@/lib/i18n"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header"
import { DeliveryStatusBadge } from "./delivery-status-badge"

// Row action type for unified list
interface UnifiedRowAction {
  row: UnifiedDelivery
  type: "update-status" | "view" | "assign"
}

interface GetUnifiedDeliveryColumnsProps {
  statusCounts?: Record<string, number>
  typeCounts?: { internal: number; external: number; total: number }
  companies?: Array<{ id: number; name: string; code: string }>
  warehouses?: Array<{ id: number; name: string; city: string | null }>
  setRowAction?: React.Dispatch<React.SetStateAction<UnifiedRowAction | null>>
  categoryStatuses?: InternalDeliveryStatus[]
  orderBasePath?: string
  dictionary?: {
    columns?: Record<string, string>
    types?: Record<string, string>
    cells?: Record<string, string>
    statusLabels?: Record<string, string>
  }
}

export function getUnifiedDeliveryColumns({
  statusCounts,
  typeCounts,
  companies,
  warehouses,
  setRowAction,
  categoryStatuses,
  orderBasePath = "/dashboards/admin/orders",
  dictionary,
}: GetUnifiedDeliveryColumnsProps = {}): ColumnDef<UnifiedDelivery>[] {
  const d = dictionary ?? {}
  const col = d.columns ?? {}
  const typ = d.types ?? {}
  const cel = d.cells ?? {}
  const labels = d.statusLabels ?? {}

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
          aria-label={cel.selectAll ?? "Select all"}
          className="translate-y-0.5"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={cel.selectRow ?? "Select row"}
          className="translate-y-0.5"
        />
      ),
      enableSorting: false,
      enableHiding: false,
      size: 40,
    },
    {
      id: "type",
      accessorKey: "type",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={col.type ?? "Type"} />
      ),
      cell: ({ row }) => {
        const type = row.original.type
        return (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                <Badge
                  variant={type === "INTERNAL" ? "default" : "secondary"}
                  className="gap-1"
                >
                  {type === "INTERNAL" ? (
                    <>
                      <Home className="h-3 w-3" />
                      <span className="hidden sm:inline">
                        {typ.internal ?? "Internal"}
                      </span>
                    </>
                  ) : (
                    <>
                      <Truck className="h-3 w-3" />
                      <span className="hidden sm:inline">
                        {typ.external ?? "External"}
                      </span>
                    </>
                  )}
                </Badge>
              </TooltipTrigger>
              <TooltipContent>
                {type === "INTERNAL"
                  ? (typ.internalTooltip ??
                    "Internal delivery by our personnel")
                  : `${typ.externalTooltipPrefix ?? "External delivery via"} ${row.original.companyName || (typ.externalTooltipDefault ?? "delivery company")}`}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )
      },
      meta: {
        label: col.type ?? "Type",
        variant: "select",
        icon: Truck,
        options: [
          {
            value: "INTERNAL",
            label: typ.internal ?? "Internal",
            count: typeCounts?.internal,
          },
          {
            value: "EXTERNAL",
            label: typ.external ?? "External",
            count: typeCounts?.external,
          },
        ],
      },
      filterFn: (row, id, value: string) => {
        return row.getValue(id) === value
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    {
      id: "deliveryNumber",
      accessorKey: "deliveryNumber",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={col.deliveryNumber ?? "Delivery #"}
        />
      ),
      cell: ({ row }) => {
        const deliveryNumber = row.original.deliveryNumber
        const orderNumber = row.original.orderNumber
        const type = row.original.type
        return (
          <div className="flex flex-col gap-1">
            <span className="font-medium font-mono text-sm">
              {type === "INTERNAL" ? (
                <span className="text-primary">{deliveryNumber || "—"}</span>
              ) : (
                <span className="text-blue-600">{deliveryNumber || "—"}</span>
              )}
            </span>
            <Link
              href={localizeHrefForCurrentPathname(
                `${orderBasePath}/${row.original.orderId}`
              )}
              className="text-xs text-muted-foreground hover:underline"
            >
              {cel.orderPrefix ?? "Order"}: {orderNumber}
            </Link>
          </div>
        )
      },
      enableColumnFilter: false,
      enableSorting: true,
    },
    {
      id: "status",
      accessorKey: "status",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={col.status ?? "Status"} />
      ),
      cell: ({ row }) => <DeliveryStatusBadge status={row.original.status} />,
      meta: {
        label: col.status ?? "Status",
        variant: "multiSelect",
        options: Object.entries(DELIVERY_STATUS_CONFIG)
          .filter(
            ([value]) =>
              !categoryStatuses ||
              categoryStatuses.includes(value as InternalDeliveryStatus)
          )
          .map(([value, config]) => ({
            value,
            label: labels[value] ?? config.name,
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
          title={col.recipient ?? "Recipient"}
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
              <span className="font-medium text-sm">{name}</span>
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
      enableColumnFilter: false,
      enableSorting: false,
    },
    {
      id: "personnel",
      accessorFn: (row) => row.personnelName || row.companyName || "",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={col.assignedTo ?? "Assigned To"}
        />
      ),
      cell: ({ row }) => {
        const type = row.original.type

        if (type === "INTERNAL") {
          const personnelName = row.original.personnelName
          const personnelImage = row.original.personnelImage

          if (!personnelName) {
            return (
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-amber-600">
                  <Package className="mr-1 h-3 w-3" />
                  {cel.unassigned ?? "Unassigned"}
                </Badge>
                {setRowAction && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() =>
                      setRowAction({ row: row.original, type: "assign" })
                    }
                  >
                    <UserPlus className="h-3 w-3 mr-1" />
                    {cel.assign ?? "Assign"}
                  </Button>
                )}
              </div>
            )
          }

          return (
            <div className="flex items-center gap-2">
              <Avatar className="h-6 w-6">
                <AvatarImage src={personnelImage || undefined} />
                <AvatarFallback className="text-[10px]">
                  {personnelName
                    .split(" ")
                    .map((n) => n[0])
                    .join("")}
                </AvatarFallback>
              </Avatar>
              <span className="text-sm font-medium">{personnelName}</span>
            </div>
          )
        }

        // External delivery
        const companyName = row.original.companyName
        const companyCode = row.original.companyCode
        return (
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-muted-foreground" />
            <div className="flex flex-col">
              <span className="text-sm font-medium">{companyName}</span>
              {companyCode && (
                <span className="text-xs text-muted-foreground">
                  {companyCode}
                </span>
              )}
            </div>
          </div>
        )
      },
      enableColumnFilter: false,
      enableSorting: false,
    },
    {
      id: "warehouseId",
      accessorKey: "warehouseId",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={col.warehouse ?? "Warehouse"}
        />
      ),
      cell: ({ row }) => {
        const warehouseName = row.original.warehouseName
        const warehouseCity = row.original.warehouseCity
        return (
          <div className="flex items-center gap-2">
            <Warehouse className="h-4 w-4 text-muted-foreground" />
            <div className="flex flex-col">
              <span className="text-sm font-medium">{warehouseName}</span>
              {warehouseCity && (
                <span className="text-xs text-muted-foreground">
                  {warehouseCity}
                </span>
              )}
            </div>
          </div>
        )
      },
      meta: {
        label: col.warehouse ?? "Warehouse",
        variant: "multiSelect",
        icon: Warehouse,
        options:
          warehouses?.map((w) => ({
            value: String(w.id),
            label: w.name,
          })) ?? [],
      },
      filterFn: (row, id, value: string[]) => {
        return value.includes(String(row.getValue(id)))
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    {
      id: "companyId",
      accessorKey: "companyId",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={col.company ?? "Company"}
        />
      ),
      cell: ({ row }) => {
        const companyName = row.original.companyName
        const companyCode = row.original.companyCode
        if (!companyName) {
          return <span className="text-muted-foreground">—</span>
        }
        return (
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-muted-foreground" />
            <div className="flex flex-col">
              <span className="text-sm font-medium">{companyName}</span>
              {companyCode && (
                <span className="text-xs text-muted-foreground">
                  {companyCode}
                </span>
              )}
            </div>
          </div>
        )
      },
      meta: {
        label: col.company ?? "Company",
        variant: "multiSelect",
        icon: Building2,
        options:
          companies?.map((c) => ({
            value: String(c.id),
            label: c.name,
          })) ?? [],
      },
      filterFn: (row, id, value: string[]) => {
        const companyId = row.getValue(id)
        if (!companyId) return false
        return value.includes(String(companyId))
      },
      enableColumnFilter: true,
      enableSorting: false,
    },
    {
      id: "codAmount",
      accessorKey: "codAmount",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={col.cod ?? "COD"} />
      ),
      cell: ({ row }) => {
        const amount = row.original.codAmount
        if (amount === null || amount === 0) {
          return <span className="text-muted-foreground">—</span>
        }
        return (
          <span className="font-medium text-green-600">
            {formatPrice(amount)}
          </span>
        )
      },
      enableColumnFilter: false,
      enableSorting: true,
    },
    {
      id: "createdAt",
      accessorKey: "createdAt",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={col.created ?? "Created"}
        />
      ),
      cell: ({ row }) => {
        const date = row.original.createdAt
        return (
          <div className="flex items-center gap-1 text-sm text-muted-foreground">
            <CalendarIcon className="h-3 w-3" />
            {formatRelativeTime(date)}
          </div>
        )
      },
      meta: {
        label: col.created ?? "Created",
        variant: "dateRange",
        icon: CalendarIcon,
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    {
      id: "actions",
      header: () => <span className="sr-only">{cel.actions ?? "Actions"}</span>,
      cell: ({ row }) => {
        const _type = row.original.type
        const orderId = row.original.orderId

        return (
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" asChild>
              <Link
                href={localizeHrefForCurrentPathname(
                  `${orderBasePath}/${orderId}`
                )}
              >
                <Eye className="h-4 w-4" />
                <span className="sr-only">
                  {cel.viewOrder ?? "View order"}
                </span>
              </Link>
            </Button>
            {setRowAction && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() =>
                  setRowAction({ row: row.original, type: "update-status" })
                }
              >
                <RefreshCw className="h-4 w-4" />
                <span className="sr-only">
                  {cel.updateStatus ?? "Update status"}
                </span>
              </Button>
            )}
          </div>
        )
      },
      enableSorting: false,
      enableHiding: false,
      size: 80,
    },
  ]
}
