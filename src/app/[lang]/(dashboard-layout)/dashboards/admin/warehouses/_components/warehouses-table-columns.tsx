"use client"

import * as React from "react"
import {
  Building2,
  CalendarIcon,
  Cpu,
  Ellipsis,
  Eye,
  EyeOff,
  GitBranch,
  Truck,
} from "lucide-react"

import type { DataTableRowAction } from "@/types/data-table"
import type { ColumnDef } from "@tanstack/react-table"
import type { DeliveryCompanyBasic, WarehouseWithManagers } from "../types"

import { formatDate } from "@/lib/format"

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

export type WarehouseRow = WarehouseWithManagers

interface GetWarehousesTableColumnsProps {
  setRowAction: React.Dispatch<
    React.SetStateAction<DataTableRowAction<WarehouseWithManagers> | null>
  >
  deliveryCompanies?: DeliveryCompanyBasic[]
  onDeliveryCompanyChange?: (
    warehouseId: number,
    companyId: number | null
  ) => Promise<{ error?: string | null }>
}

export function getWarehousesTableColumns({
  setRowAction,
  deliveryCompanies: _deliveryCompanies,
  onDeliveryCompanyChange: _onDeliveryCompanyChange,
}: GetWarehousesTableColumnsProps): ColumnDef<WarehouseWithManagers>[] {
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
      accessorFn: (row) => `${row.name} ${row.address} ${row.city}`,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Name / Address" />
      ),
      cell: ({ row }) => {
        return (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="font-medium">{row.original.name}</span>
              <span className="text-[10px] text-muted-foreground">
                #{row.original.id}
              </span>
            </div>
            <span className="text-sm text-muted-foreground">
              {row.original.address}, {row.original.city}
            </span>
            {row.original.isSystem ? (
              <span className="text-xs text-muted-foreground">
                {row.original.systemType ?? "SYSTEM"}
              </span>
            ) : null}
          </div>
        )
      },
      meta: {
        label: "Name or Address",
        placeholder: "Search names or addresses...",
        variant: "text",
        icon: Building2,
      },
      enableColumnFilter: true,
      enableSorting: false,
    },
    {
      id: "name",
      accessorKey: "name",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Name" />
      ),
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <span className="max-w-32 truncate font-medium">
            {row.getValue("name")}
          </span>
          <span className="text-[10px] text-muted-foreground">
            #{row.original.id}
          </span>
        </div>
      ),
      enableColumnFilter: false,
      enableHiding: true,
      enableSorting: true,
    },
    {
      id: "address",
      accessorKey: "address",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Address" />
      ),
      cell: ({ row }) => (
        <span className="max-w-48 truncate">{row.getValue("address")}</span>
      ),
      enableColumnFilter: false,
      enableSorting: true,
    },
    {
      id: "city",
      accessorKey: "city",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="City" />
      ),
      cell: ({ row }) => (
        <span className="max-w-32 truncate">{row.getValue("city")}</span>
      ),
      enableColumnFilter: false,
      enableHiding: true,
      enableSorting: true,
    },
    {
      id: "routingPriority",
      accessorKey: "routingPriority",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Routing Priority" />
      ),
      cell: ({ row }) => (
        <Badge variant="outline">{row.original.routingPriority}</Badge>
      ),
      enableColumnFilter: false,
      enableSorting: true,
    },
    {
      id: "type",
      accessorFn: (row) => (row.isSystem ? "System" : "Regular"),
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Type" />
      ),
      cell: ({ row }) =>
        row.original.isSystem ? (
          <Badge variant="secondary" className="gap-1">
            <Cpu className="h-3 w-3" />
            {row.original.systemType ?? "SYSTEM"}
          </Badge>
        ) : (
          <Badge variant="outline">Regular</Badge>
        ),
      enableColumnFilter: false,
      enableSorting: false,
    },
    {
      id: "manager",
      accessorFn: (row) =>
        row.managers?.length > 0
          ? row.managers.map((m) => `${m.firstName} ${m.lastName}`).join(", ")
          : "No Managers",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Managers" />
      ),
      cell: ({ row }) => {
        const managers = row.original.managers

        if (!managers || managers.length === 0) {
          return <Badge variant="outline">No Managers</Badge>
        }

        return (
          <div className="flex flex-col gap-1">
            {managers.map((manager) => (
              <div key={manager.id} className="flex flex-col">
                <span className="font-medium">
                  {manager.firstName} {manager.lastName}
                </span>
                <span className="text-sm text-muted-foreground">
                  {manager.email}
                </span>
              </div>
            ))}
          </div>
        )
      },
      enableColumnFilter: false,
      enableSorting: false,
    },
    {
      id: "isVisibleToSeller",
      accessorKey: "isVisibleToSeller",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Seller Dashboard" />
      ),
      cell: ({ row }) => {
        const isVisibleToSeller = row.original.isVisibleToSeller

        return isVisibleToSeller ? (
          <Badge variant="secondary" className="gap-1">
            <Eye className="h-3 w-3" />
            Visible
          </Badge>
        ) : (
          <Badge variant="outline" className="gap-1 text-muted-foreground">
            <EyeOff className="h-3 w-3" />
            Hidden
          </Badge>
        )
      },
      meta: {
        label: "Seller Dashboard",
        variant: "multiSelect",
        options: [
          {
            label: "Visible",
            value: "true",
            icon: Eye,
          },
          {
            label: "Hidden",
            value: "false",
            icon: EyeOff,
          },
        ],
        icon: Eye,
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    {
      id: "deliveryCompany",
      accessorFn: (row) => row.deliveryCompany?.name || "",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Delivery Company" />
      ),
      cell: ({ row }) => {
        const company = row.original.deliveryCompany

        if (!company) {
          return (
            <Badge variant="outline" className="text-muted-foreground">
              <Truck className="mr-1 h-3 w-3" />
              Not assigned
            </Badge>
          )
        }

        return (
          <div className="flex items-center gap-2">
            <Truck className="h-4 w-4 text-muted-foreground" />
            <span className="font-medium">{company.name}</span>
            <Badge variant="secondary" className="text-xs">
              {company.code}
            </Badge>
          </div>
        )
      },
      enableColumnFilter: false,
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
      enableColumnFilter: true,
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
              <DropdownMenuItem
                onSelect={(event) => {
                  event.preventDefault()
                  setTimeout(() => {
                    setRowAction({ row, variant: "routing" })
                  }, 0)
                }}
              >
                Routing priorities
                <DropdownMenuShortcut>
                  <GitBranch className="h-3 w-3" />
                </DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                disabled={row.original.isSystem}
                onSelect={(event) => {
                  if (row.original.isSystem) return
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
