"use client"

import * as React from "react"
import Link from "next/link"
import type { ColumnDef } from "@tanstack/react-table"
import { 
  MoreHorizontal, 
  Eye, 
  Edit, 
  Trash2, 
  FileText, 
  Flag, 
  Building, 
  CalendarIcon,
  X,
} from "lucide-react"

import type { DataTableRowAction } from "@/types/data-table"

// Extend the base row action for warehouse-specific actions
interface WarehouseStockRequestRowAction extends Omit<DataTableRowAction<StockRequestTableData>, "variant"> {
  variant: "update" | "delete" | "cancel"
}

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
import { formatDate } from "@/lib/utils"
import { StockRequestStatusBadge, StockRequestPriorityBadge } from "../[id]/_components/stock-request-badges"

export type StockRequestTableData = {
  id: string
  requestNumber: string
  status: string
  priority: string
  sourceType: string
  createdAt: Date
  updatedAt: Date
  requestNotes?: string | null
  adminNotes?: string | null
  requester: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  sourceWarehouse?: {
    id: number
    name: string
    city: string
  } | null
  requestingWarehouse: {
    id: number
    name: string
    city: string
  }
  reviewer?: {
    id: string
    firstName: string
    lastName: string
    email: string
  } | null
  items: {
    id: number
    requestedQuantity: number
    approvedQuantity?: number | null
  }[]
}

interface GetStockRequestsTableColumnsProps {
  setRowAction: React.Dispatch<
    React.SetStateAction<WarehouseStockRequestRowAction | null>
  >
  statusCounts: Record<string, number>
  priorityCounts: Record<string, number>
  sourceTypeCounts: Record<string, number>
}

export function getStockRequestsTableColumns({
  setRowAction,
  statusCounts,
  priorityCounts,
  sourceTypeCounts,
}: GetStockRequestsTableColumnsProps): ColumnDef<StockRequestTableData>[] {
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
      accessorFn: (row) => `${row.requestNumber} ${row.requestNotes || ""} ${row.adminNotes || ""}`,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Request" />
      ),
      cell: ({ row }) => {
        return (
          <Link 
            href={`/dashboards/warehouse/stock-requests/${row.original.id}`}
            className="flex items-center space-x-3 hover:bg-muted/50 rounded-md p-1 -m-1 transition-colors"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-muted">
              <FileText className="h-5 w-5 text-muted-foreground" />
            </div>
            <div className="flex flex-col gap-1">
              <span className="max-w-32 truncate font-medium sm:max-w-72 md:max-w-[31rem] hover:text-primary transition-colors">
                {row.original.requestNumber}
              </span>
              <div className="flex items-center gap-2">
                <StockRequestStatusBadge status={row.original.status} />
                <StockRequestPriorityBadge priority={row.original.priority} />
              </div>
            </div>
          </Link>
        )
      },
      meta: {
        label: "Request Number",
        placeholder: "Search requests...",
        variant: "text",
        icon: FileText,
      },
      enableColumnFilter: true,
      enableSorting: false,
    },
    {
      accessorKey: "requestNumber",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Request #" />
      ),
      cell: ({ row }) => {
        return (
          <Link 
            href={`/dashboards/warehouse/stock-requests/${row.original.id}`}
            className="flex space-x-2 hover:text-primary transition-colors"
          >
            <span className="max-w-32 truncate font-medium sm:max-w-72 md:max-w-[31rem]">
              {row.getValue("requestNumber")}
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
        return <StockRequestStatusBadge status={status} />
      },
      meta: {
        label: "Status",
        variant: "multiSelect",
        options: Object.entries(statusCounts).map(([status, count]) => ({
          label: status.replace("_", " "),
          value: status,
          count,
          icon: FileText,
        })),
        icon: FileText,
      },
      enableColumnFilter: true,
    },
    {
      id: "priority",
      accessorKey: "priority",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Priority" />
      ),
      cell: ({ row }) => {
        const priority = row.getValue("priority") as string
        return <StockRequestPriorityBadge priority={priority} />
      },
      meta: {
        label: "Priority",
        variant: "multiSelect",
        options: Object.entries(priorityCounts).map(([priority, count]) => ({
          label: priority,
          value: priority,
          count,
          icon: Flag,
        })),
        icon: Flag,
      },
      enableColumnFilter: true,
    },
    {
      id: "sourceType",
      accessorKey: "sourceType",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Source Type" />
      ),
      cell: ({ row }) => {
        const sourceType = row.getValue("sourceType") as string
        const sourceWarehouse = row.original.sourceWarehouse
        
        return (
          <div className="flex flex-col gap-1">
            <Badge variant={sourceType === "MAIN_STOCK" ? "default" : "secondary"}>
              {sourceType === "MAIN_STOCK" ? "Main Stock" : "Warehouse"}
            </Badge>
            {sourceWarehouse && (
              <span className="text-xs text-muted-foreground">
                {sourceWarehouse.name}
              </span>
            )}
          </div>
        )
      },
      meta: {
        label: "Source Type",
        variant: "multiSelect",
        options: Object.entries(sourceTypeCounts).map(([sourceType, count]) => ({
          label: sourceType === "MAIN_STOCK" ? "Main Stock" : "Warehouse",
          value: sourceType,
          count,
          icon: Building,
        })),
        icon: Building,
      },
      enableColumnFilter: true,
    },
    {
      id: "requester",
      accessorFn: (row) => `${row.requester.firstName} ${row.requester.lastName}`,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Requester" />
      ),
      cell: ({ row }) => {
        const requester = row.original.requester
        return (
          <div className="flex flex-col gap-1">
            <span className="font-medium">
              {requester.firstName} {requester.lastName}
            </span>
            <span className="text-xs text-muted-foreground">
              {requester.email}
            </span>
          </div>
        )
      },
    },
    {
      id: "items",
      accessorFn: (row) => row.items.length,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Items" />
      ),
      cell: ({ row }) => {
        const items = row.original.items
        const totalRequested = items.reduce((sum, item) => sum + item.requestedQuantity, 0)
        const totalApproved = items.reduce((sum, item) => sum + (item.approvedQuantity || 0), 0)
        
        return (
          <div className="flex flex-col gap-1">
            <span className="font-medium">
              {items.length} item{items.length !== 1 ? 's' : ''}
            </span>
            <span className="text-xs text-muted-foreground">
              {totalRequested} requested
              {totalApproved > 0 && `, ${totalApproved} approved`}
            </span>
          </div>
        )
      },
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
        const status = row.original.status

        // Business logic for warehouse actions
        const canEdit = status === "PENDING" // Only edit if still pending
        const canCancel = ["PENDING", "REVIEWING"].includes(status) // Can cancel if not yet approved/rejected
        const canDelete = status === "CANCELLED" // Only delete cancelled requests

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
                <Link href={`/dashboards/warehouse/stock-requests/${row.original.id}`}>
                  <Eye className="mr-2 size-4" aria-hidden="true" />
                  View Details
                </Link>
              </DropdownMenuItem>
              
              {canEdit && (
                <DropdownMenuItem asChild>
                  <Link href={`/dashboards/warehouse/stock-requests/${row.original.id}/edit`}>
                    <Edit className="mr-2 size-4" aria-hidden="true" />
                    Edit Request
                  </Link>
                </DropdownMenuItem>
              )}
              
              {(canCancel || canDelete) && <DropdownMenuSeparator />}
              
              {canCancel && (
                <DropdownMenuItem
                  onSelect={() => {
                    setRowAction({ row, variant: "cancel" })
                    setShowDropdown(false)
                  }}
                  className="text-orange-600 focus:text-orange-600"
                >
                  <X className="mr-2 size-4" aria-hidden="true" />
                  Cancel Request
                </DropdownMenuItem>
              )}
              
              {canDelete && (
                <DropdownMenuItem
                  onSelect={() => {
                    setRowAction({ row, variant: "delete" })
                    setShowDropdown(false)
                  }}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="mr-2 size-4" aria-hidden="true" />
                  Delete Request
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
      size: 40,
    },
  ]
}
