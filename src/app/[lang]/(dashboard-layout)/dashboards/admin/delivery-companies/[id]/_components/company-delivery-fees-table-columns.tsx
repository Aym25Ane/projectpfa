"use client"

import * as React from "react"
import { Building, Ellipsis, MapPin, Truck } from "lucide-react"

import type { DataTableRowAction } from "@/types/data-table"
import type { ColumnDef } from "@tanstack/react-table"
import type { DeliveryFeeWithRelations } from "../../../deliveryFee/types"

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

interface GetCompanyDeliveryFeesTableColumnsProps {
  warehouseCounts: Record<string, number>
  deliveryTypeCounts: Record<string, number>
  setRowAction: React.Dispatch<
    React.SetStateAction<DataTableRowAction<DeliveryFeeWithRelations> | null>
  >
}

export function getCompanyDeliveryFeesTableColumns({
  warehouseCounts: _warehouseCounts,
  deliveryTypeCounts,
  setRowAction,
}: GetCompanyDeliveryFeesTableColumnsProps): ColumnDef<DeliveryFeeWithRelations>[] {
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
      accessorFn: (row) => `${row.city} ${row.reference}`,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="City" />
      ),
      cell: ({ row }) => {
        return (
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-muted-foreground" />
            <div className="flex flex-col">
              <span className="font-medium">{row.original.city}</span>
              <span className="text-xs text-muted-foreground font-mono">
                {row.original.reference}
              </span>
            </div>
          </div>
        )
      },
      meta: {
        label: "City",
        placeholder: "Search city...",
        variant: "text",
        icon: MapPin,
      },
      enableColumnFilter: true,
      enableSorting: false,
    },
    {
      id: "fee",
      accessorKey: "fee",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Delivery Fee" />
      ),
      cell: ({ row }) => {
        const fee = row.getValue("fee") as number
        return <span className="font-medium text-green-600">{fee} DH</span>
      },
      enableSorting: true,
    },
    {
      id: "returnFee",
      accessorKey: "returnFee",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Return Fee" />
      ),
      cell: ({ row }) => {
        const returnFee = row.getValue("returnFee") as number
        return (
          <span className="font-medium text-orange-600">{returnFee} DH</span>
        )
      },
      enableSorting: true,
    },
    {
      id: "localFee",
      accessorKey: "localFee",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Local Fee" />
      ),
      cell: ({ row }) => {
        const localFee = row.getValue("localFee") as number | null
        return localFee ? (
          <span className="font-medium">{localFee} DH</span>
        ) : (
          <span className="text-muted-foreground">-</span>
        )
      },
      enableSorting: true,
    },
    {
      id: "deliveryType",
      accessorKey: "deliveryType",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Type" />
      ),
      cell: ({ row }) => {
        const deliveryType = row.getValue("deliveryType") as string
        return (
          <Badge
            variant={deliveryType === "LOCAL" ? "default" : "secondary"}
            className={
              deliveryType === "LOCAL"
                ? "bg-green-100 text-green-800"
                : "bg-blue-100 text-blue-800"
            }
          >
            {deliveryType === "LOCAL" ? "Local" : "Inter-City"}
          </Badge>
        )
      },
      meta: {
        label: "Delivery Type",
        variant: "select",
        options: [
          {
            label: "Local",
            value: "LOCAL",
            count: deliveryTypeCounts.LOCAL || 0,
            icon: Truck,
          },
          {
            label: "Inter-City",
            value: "INTER_CITY",
            count: deliveryTypeCounts.INTER_CITY || 0,
            icon: Truck,
          },
        ],
        icon: Truck,
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    {
      id: "warehouse",
      accessorFn: (row) =>
        row.warehouses?.map((w) => w.warehouse.name).join(", ") || "General",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Warehouses" />
      ),
      cell: ({ row }) => {
        const warehouses = row.original.warehouses
        if (!warehouses || warehouses.length === 0) {
          return <Badge variant="outline">General</Badge>
        }

        if (warehouses.length === 1) {
          return (
            <div className="flex items-center gap-2">
              <Building className="h-4 w-4 text-muted-foreground" />
              <span>{warehouses[0].warehouse.name}</span>
            </div>
          )
        }

        return (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <Building className="h-4 w-4 text-muted-foreground" />
              <span>{warehouses[0].warehouse.name}</span>
            </div>
            <Badge variant="secondary" className="w-fit text-xs">
              +{warehouses.length - 1} more
            </Badge>
          </div>
        )
      },
      enableSorting: false,
    },
    {
      id: "isDefault",
      accessorKey: "isDefault",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Default" />
      ),
      cell: ({ row }) => {
        const isDefault = row.getValue("isDefault") as boolean
        return (
          <Badge variant={isDefault ? "default" : "outline"}>
            {isDefault ? "Yes" : "No"}
          </Badge>
        )
      },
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
                onSelect={() => setRowAction({ row, variant: "update" })}
              >
                Edit
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() => setRowAction({ row, variant: "delete" })}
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
