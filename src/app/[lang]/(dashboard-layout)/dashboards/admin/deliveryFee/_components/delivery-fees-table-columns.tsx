"use client"

import * as React from "react"
import { toast } from "sonner"
import {
  Building,
  CalendarIcon,
  Ellipsis,
  MapPin,
  Package,
  Truck,
} from "lucide-react"

import type { DataTableRowAction } from "@/types/data-table"
import type { ColumnDef } from "@tanstack/react-table"
import type { DeliveryFeeWithRelations } from "../types"

import { formatDate } from "@/lib/format"
import { getErrorMessage } from "@/lib/handle-error"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header"

interface GetDeliveryFeesTableColumnsProps {
  cityCounts: Record<string, number>
  warehouseCounts: Record<string, number>
  deliveryTypeCounts: Record<string, number>
  setRowAction: React.Dispatch<
    React.SetStateAction<DataTableRowAction<DeliveryFeeWithRelations> | null>
  >
}

export function getDeliveryFeesTableColumns({
  cityCounts,
  warehouseCounts,
  deliveryTypeCounts,
  setRowAction,
}: GetDeliveryFeesTableColumnsProps): ColumnDef<DeliveryFeeWithRelations>[] {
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
      accessorFn: (row) =>
        `${row.reference} ${row.city} ${row.linkedWarehouses?.map((w) => w.warehouseName).join(" ") || ""}`,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Reference / City" />
      ),
      cell: ({ row }) => {
        return (
          <div className="flex flex-col gap-1">
            <span className="font-medium">{row.original.reference}</span>
            <span className="text-sm text-muted-foreground">
              {row.original.city}
            </span>
          </div>
        )
      },
      meta: {
        label: "Reference or City",
        placeholder: "Search reference or city...",
        variant: "text",
        icon: Package,
      },
      enableColumnFilter: true,
      enableSorting: false,
    },
    {
      id: "reference",
      accessorKey: "reference",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Reference" />
      ),
      cell: ({ row }) => {
        return <div className="font-medium">{row.getValue("reference")}</div>
      },
      enableSorting: true,
      enableHiding: true,
    },
    {
      id: "city",
      accessorKey: "city",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="City" />
      ),
      cell: ({ row }) => {
        return <div className="font-medium">{row.getValue("city")}</div>
      },
      meta: {
        label: "City",
        variant: "select",
        options: Object.entries(cityCounts).map(([city, count]) => ({
          label: city,
          value: city,
          count,
          icon: MapPin,
        })),
        icon: MapPin,
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    {
      id: "warehouse",
      accessorFn: (row) =>
        row.linkedWarehouses?.map((w) => w.warehouseName).join(", ") ||
        "General",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Warehouse" />
      ),
      cell: ({ row }) => {
        const warehouses = row.original.linkedWarehouses
        return (
          <div>
            {warehouses && warehouses.length > 0 ? (
              <div className="flex flex-col gap-1">
                {warehouses.map((w, index) => (
                  <div key={index} className="flex flex-col">
                    <span className="font-medium">{w.warehouseName}</span>
                    <span className="text-sm text-muted-foreground">
                      {w.warehouseCity}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <Badge variant="outline">General</Badge>
            )}
          </div>
        )
      },
      meta: {
        label: "Warehouse",
        variant: "select",
        options: [
          {
            label: "General",
            value: "null",
            count: warehouseCounts.none || 0,
            icon: Building,
          },
          ...Object.entries(warehouseCounts)
            .filter(([key]) => key !== "none")
            .map(([warehouseId, count]) => ({
              label: `Warehouse ${warehouseId}`,
              value: warehouseId,
              count,
              icon: Building,
            })),
        ],
        icon: Building,
      },
      enableColumnFilter: true,
      enableSorting: false,
    },
    {
      id: "deliveryType",
      accessorKey: "deliveryType",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Delivery Type" />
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
      id: "fee",
      accessorKey: "fee",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Inter-City Fee" />
      ),
      cell: ({ row }) => {
        const fee = row.getValue("fee") as number
        return <div className="font-medium">${fee.toFixed(2)}</div>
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
        return (
          <div className="font-medium">
            {localFee ? (
              `$${localFee.toFixed(2)}`
            ) : (
              <span className="text-muted-foreground">Not set</span>
            )}
          </div>
        )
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
        return <div className="font-medium">${returnFee.toFixed(2)}</div>
      },
      enableSorting: true,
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
      enableColumnFilter: true,
    },
    {
      id: "actions",
      cell: function Cell({ row }) {
        const [isUpdatePending, startUpdateTransition] = React.useTransition()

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
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>Default Status</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuRadioGroup
                    value={row.original.isDefault ? "true" : "false"}
                    onValueChange={(_value) => {
                      startUpdateTransition(() => {
                        toast.promise(
                          // You'll need to implement updateDeliveryFee action
                          Promise.resolve(),
                          {
                            loading: "Updating...",
                            success: "Delivery fee updated",
                            error: (err) => getErrorMessage(err),
                          }
                        )
                      })
                    }}
                  >
                    <DropdownMenuRadioItem
                      value="true"
                      disabled={isUpdatePending}
                    >
                      Default
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem
                      value="false"
                      disabled={isUpdatePending}
                    >
                      Not Default
                    </DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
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
