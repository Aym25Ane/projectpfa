"use client"

import * as React from "react"
import { CalendarIcon, Ellipsis, MapPin } from "lucide-react"

import type { DataTableRowAction } from "@/types/data-table"
import type { ColumnDef } from "@tanstack/react-table"
import type { CityWithRelations } from "../types"

import { formatDate } from "@/lib/format"
import { formatCurrency } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header"

interface GetCitiesTableColumnsProps {
  statusCounts: Record<string, number>
  setRowAction: React.Dispatch<
    React.SetStateAction<DataTableRowAction<CityWithRelations> | null>
  >
}

export function getCitiesTableColumns({
  statusCounts,
  setRowAction,
}: GetCitiesTableColumnsProps): ColumnDef<CityWithRelations>[] {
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
      size: 40,
    },
    {
      id: "search",
      accessorFn: (row) => `${row.name} ${row.normalizedName}`,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="City" />
      ),
      cell: ({ row }) => {
        return (
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-muted-foreground" />
            <div className="flex flex-col">
              <span className="font-medium">{row.original.name}</span>
              <span className="text-xs text-muted-foreground font-mono">
                {row.original.normalizedName}
              </span>
            </div>
          </div>
        )
      },
      meta: {
        label: "City",
        placeholder: "Search cities...",
        variant: "text",
        icon: MapPin,
      },
      enableColumnFilter: true,
      enableSorting: false,
    },
    {
      id: "isActive",
      accessorKey: "isActive",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Status" />
      ),
      cell: ({ row }) => {
        const isActive = row.original.isActive
        return (
          <Badge variant={isActive ? "default" : "secondary"}>
            {isActive ? "Active" : "Inactive"}
          </Badge>
        )
      },
      meta: {
        label: "Status",
        variant: "multiSelect",
        options: [
          {
            label: "Active",
            value: "true",
            count: statusCounts.true || 0,
            icon: MapPin,
          },
          {
            label: "Inactive",
            value: "false",
            count: statusCounts.false || 0,
            icon: MapPin,
          },
        ],
        icon: MapPin,
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    {
      id: "references",
      accessorFn: (row) =>
        row._count.deliveryFees +
        row._count.companyCities +
        row._count.warehousePolicies +
        row._count.pricingPolicies +
        row._count.warehousePricingOverrides +
        row._count.orders,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="References" />
      ),
      cell: ({ row }) => {
        const counts = row.original._count
        const total =
          counts.deliveryFees +
          counts.companyCities +
          counts.warehousePolicies +
          counts.pricingPolicies +
          counts.warehousePricingOverrides +
          counts.orders

        return <Badge variant="outline">{total}</Badge>
      },
      enableSorting: true,
    },
    {
      id: "activePricing",
      accessorFn: (row) => row.pricingPolicies[0]?.baseFee ?? 0,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Active Pricing" />
      ),
      cell: ({ row }) => {
        const policy = row.original.pricingPolicies[0]

        if (!policy) {
          return <Badge variant="secondary">No active policy</Badge>
        }

        return (
          <div className="flex flex-col gap-1 text-xs">
            <span className="font-medium text-foreground">
              Base{" "}
              {formatCurrency(policy.baseFee, { currency: policy.currency })}
            </span>
            <span className="text-muted-foreground">
              Local{" "}
              {typeof policy.localFee === "number"
                ? formatCurrency(policy.localFee, { currency: policy.currency })
                : "N/A"}
            </span>
          </div>
        )
      },
      enableSorting: false,
    },
    {
      id: "returnFee",
      accessorFn: (row) => row.pricingPolicies[0]?.returnFee ?? 0,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Return Fee" />
      ),
      cell: ({ row }) => {
        const policy = row.original.pricingPolicies[0]

        if (!policy) {
          return <Badge variant="secondary">No active policy</Badge>
        }

        return (
          <span className="text-xs font-medium">
            {formatCurrency(policy.returnFee, { currency: policy.currency })}
          </span>
        )
      },
      enableSorting: false,
    },
    {
      id: "localLinks",
      accessorFn: (row) => row.warehousePricingOverrides.length,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Local Links" />
      ),
      cell: ({ row }) => {
        const activeLinks = row.original.warehousePricingOverrides

        if (activeLinks.length === 0) {
          return <Badge variant="outline">No local links</Badge>
        }

        return (
          <div className="flex flex-col gap-1 text-xs">
            {activeLinks.slice(0, 2).map((override) => (
              <span key={override.warehouseId} className="text-foreground">
                {override.warehouse.name}
                {typeof override.overrideLocalFee === "number"
                  ? ` · ${formatCurrency(override.overrideLocalFee)}`
                  : " · linked"}
              </span>
            ))}
            {activeLinks.length > 2 ? (
              <span className="text-muted-foreground">
                +{activeLinks.length - 2} more
              </span>
            ) : null}
          </div>
        )
      },
      enableSorting: false,
    },
    {
      id: "createdAt",
      accessorKey: "createdAt",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Created At" />
      ),
      cell: ({ cell }) => formatDate(cell.getValue<Date>()),
      meta: {
        label: "Created At",
        variant: "dateRange",
        icon: CalendarIcon,
      },
      enableColumnFilter: false,
      enableSorting: true,
    },
    {
      id: "actions",
      cell: function Cell({ row }) {
        return (
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button
                aria-label="Open menu"
                variant="ghost"
                className="flex size-8 p-0 data-[state=open]:bg-muted"
              >
                <Ellipsis className="size-4" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem
                onSelect={(event) => {
                  event.preventDefault()
                  setTimeout(() => {
                    setRowAction({ row, variant: "update" })
                  }, 0)
                }}
              >
                Edit
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={(event) => {
                  event.preventDefault()
                  setTimeout(() => {
                    setRowAction({ row, variant: "delete" })
                  }, 0)
                }}
              >
                Delete
                <DropdownMenuShortcut>⌘⌫</DropdownMenuShortcut>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
      size: 30,
    },
  ]
}
