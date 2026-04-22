"use client"

import * as React from "react"
import Link from "next/link"
import {
  Building,
  Calculator,
  CalendarIcon,
  Check,
  Eye,
  FileText,
  Flag,
  MoreHorizontal,
  Package,
  Trash2,
  X,
} from "lucide-react"

import type { ColumnDef } from "@tanstack/react-table"
import type {
  StockRequestRowAction,
  StockRequestTableConfig,
  StockRequestTableData,
} from "../_lib/types"

import { formatDate } from "@/lib/utils"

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

// Status badge component
function StockRequestStatusBadge({ status }: { status: string }) {
  const statusConfig = {
    PENDING: {
      label: "Pending",
      variant: "secondary" as const,
      className: "bg-yellow-100 text-yellow-800 hover:bg-yellow-200",
    },
    REVIEWING: {
      label: "Under Review",
      variant: "secondary" as const,
      className: "bg-blue-100 text-blue-800 hover:bg-blue-200",
    },
    APPROVED: {
      label: "Approved",
      variant: "default" as const,
      className: "bg-green-100 text-green-800 hover:bg-green-200",
    },
    PARTIALLY_APPROVED: {
      label: "Partially Approved",
      variant: "secondary" as const,
      className: "bg-orange-100 text-orange-800 hover:bg-orange-200",
    },
    REJECTED: {
      label: "Rejected",
      variant: "destructive" as const,
      className: "bg-red-100 text-red-800 hover:bg-red-200",
    },
    FULFILLING: {
      label: "Fulfilling",
      variant: "secondary" as const,
      className: "bg-purple-100 text-purple-800 hover:bg-purple-200",
    },
    COMPLETED: {
      label: "Completed",
      variant: "default" as const,
      className: "bg-green-100 text-green-800 hover:bg-green-200",
    },
    CANCELLED: {
      label: "Cancelled",
      variant: "secondary" as const,
      className: "bg-gray-100 text-gray-800 hover:bg-gray-200",
    },
  }

  const config =
    statusConfig[status as keyof typeof statusConfig] || statusConfig.PENDING

  return (
    <Badge variant={config.variant} className={config.className}>
      {config.label}
    </Badge>
  )
}

// Priority badge component
function StockRequestPriorityBadge({ priority }: { priority: string }) {
  const priorityConfig = {
    LOW: {
      label: "Low",
      className: "bg-gray-100 text-gray-800 hover:bg-gray-200",
    },
    NORMAL: {
      label: "Normal",
      className: "bg-blue-100 text-blue-800 hover:bg-blue-200",
    },
    HIGH: {
      label: "High",
      className: "bg-orange-100 text-orange-800 hover:bg-orange-200",
    },
    URGENT: {
      label: "Urgent",
      className: "bg-red-100 text-red-800 hover:bg-red-200",
    },
  }

  const config =
    priorityConfig[priority as keyof typeof priorityConfig] ||
    priorityConfig.NORMAL

  return (
    <Badge variant="outline" className={config.className}>
      {config.label}
    </Badge>
  )
}

interface GetStockRequestsTableColumnsProps {
  setRowAction: React.Dispatch<
    React.SetStateAction<StockRequestRowAction | null>
  >
  statusCounts: Record<string, number>
  priorityCounts: Record<string, number>
  sourceTypeCounts: Record<string, number>
  requestingWarehouses: { id: number; name: string; city: string }[]
  sourceWarehouses: { id: number; name: string; city: string }[]
  config: StockRequestTableConfig
}

export function getStockRequestsTableColumns({
  setRowAction,
  statusCounts,
  priorityCounts,
  sourceTypeCounts,
  requestingWarehouses,
  sourceWarehouses,
  config,
}: GetStockRequestsTableColumnsProps): ColumnDef<StockRequestTableData>[] {
  // Define all possible columns
  const allColumns: ColumnDef<StockRequestTableData>[] = [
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
      accessorFn: (row) =>
        `${row.requestNumber} ${row.requestNotes || ""} ${row.adminNotes || ""}`,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Request" />
      ),
      cell: ({ row }) => {
        return (
          <Link
            href={`/dashboards/admin/stock-requests/${row.original.id}`}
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
            href={`${config.baseUrl}/${row.original.id}`}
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
      id: "requestingWarehouse",
      accessorFn: (row) => row.requestingWarehouse.name,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Requesting Warehouse" />
      ),
      cell: ({ row }) => {
        const warehouse = row.original.requestingWarehouse
        return (
          <div className="flex flex-col gap-1">
            <span className="font-medium">{warehouse.name}</span>
            <span className="text-xs text-muted-foreground">
              {warehouse.city}
            </span>
          </div>
        )
      },
      meta: {
        label: "Requesting Warehouse",
        variant: "multiSelect",
        options: requestingWarehouses.map((warehouse) => ({
          label: warehouse.name,
          value: warehouse.name,
          count: 0, // TODO: Calculate counts
          icon: Building,
        })),
        icon: Building,
      },
      enableColumnFilter: true,
    },
    {
      id: "sourceType",
      accessorKey: "sourceType",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Source" />
      ),
      cell: ({ row }) => {
        const sourceType = row.getValue("sourceType") as string
        const sourceWarehouse = row.original.sourceWarehouse

        return (
          <div className="flex flex-col gap-1">
            <Badge
              variant={sourceType === "MAIN_STOCK" ? "default" : "secondary"}
            >
              {sourceType === "MAIN_STOCK" ? "Main Warehouse" : "Warehouse"}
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
        options: Object.entries(sourceTypeCounts).map(
          ([sourceType, count]) => ({
            label: sourceType === "MAIN_STOCK" ? "Main Warehouse" : "Warehouse",
            value: sourceType,
            count,
            icon: Building,
          })
        ),
        icon: Building,
      },
      enableColumnFilter: true,
    },
    {
      id: "sourceWarehouse",
      accessorFn: (row) => row.sourceWarehouse?.name || "Main Warehouse",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Source Warehouse" />
      ),
      cell: ({ row }) => {
        const sourceWarehouse = row.original.sourceWarehouse
        if (!sourceWarehouse) {
          return <Badge variant="default">Main Warehouse</Badge>
        }

        return (
          <div className="flex flex-col gap-1">
            <span className="font-medium">{sourceWarehouse.name}</span>
            <span className="text-xs text-muted-foreground">
              {sourceWarehouse.city}
            </span>
          </div>
        )
      },
      meta: {
        label: "Source Warehouse",
        variant: "multiSelect",
        options: [
          {
            label: "Main Warehouse",
            value: "Main Warehouse",
            count: 0,
            icon: Building,
          },
          ...sourceWarehouses.map((warehouse) => ({
            label: warehouse.name,
            value: warehouse.name,
            count: 0, // TODO: Calculate counts
            icon: Building,
          })),
        ],
        icon: Building,
      },
      enableColumnFilter: true,
    },
    {
      id: "requester",
      accessorFn: (row) =>
        `${row.requester.firstName} ${row.requester.lastName}`,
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
        const totalRequested = items.reduce(
          (sum, item) => sum + item.requestedQuantity,
          0
        )
        const totalApproved = items.reduce(
          (sum, item) => sum + (item.approvedQuantity || 0),
          0
        )

        return (
          <div className="flex flex-col gap-1">
            <span className="font-medium">
              {items.length} item{items.length !== 1 ? "s" : ""}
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
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem asChild>
                <Link href={`${config.baseUrl}/${row.original.id}`}>
                  <Eye className="mr-2 size-4" aria-hidden="true" />
                  View Details
                </Link>
              </DropdownMenuItem>

              {/* Admin-only actions */}
              {config.showAdminActions && status === "PENDING" && (
                <>
                  <DropdownMenuItem
                    onSelect={() => {
                      setRowAction({ row, variant: "approve" })
                      setShowDropdown(false)
                    }}
                  >
                    <Check className="mr-2 size-4" aria-hidden="true" />
                    Approve
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => {
                      setRowAction({ row, variant: "reject" })
                      setShowDropdown(false)
                    }}
                  >
                    <X className="mr-2 size-4" aria-hidden="true" />
                    Reject
                  </DropdownMenuItem>
                </>
              )}

              {config.showAdminActions && status === "APPROVED" && (
                <DropdownMenuItem
                  onSelect={() => {
                    setRowAction({ row, variant: "fulfill" })
                    setShowDropdown(false)
                  }}
                >
                  <Package className="mr-2 size-4" aria-hidden="true" />
                  Mark as Fulfilled
                </DropdownMenuItem>
              )}

              {/* All actions for both admin and warehouse contexts */}
              {(config.showWarehouseActions || config.showAdminActions) && (
                <>
                  {/* Review pending requests */}
                  {status === "PENDING" && (
                    <DropdownMenuItem
                      onSelect={() => {
                        setRowAction({ row, variant: "review" })
                        setShowDropdown(false)
                      }}
                    >
                      <Check className="mr-2 size-4" aria-hidden="true" />
                      Review Request
                    </DropdownMenuItem>
                  )}
                  {/* Approve or reject reviewing requests */}
                  {status === "REVIEWING" && (
                    <>
                      <DropdownMenuItem
                        onSelect={() => {
                          setRowAction({ row, variant: "approve" })
                          setShowDropdown(false)
                        }}
                      >
                        <Check className="mr-2 size-4" aria-hidden="true" />
                        Approve All
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onSelect={() => {
                          setRowAction({ row, variant: "partial" })
                          setShowDropdown(false)
                        }}
                      >
                        <Calculator
                          className="mr-2 size-4"
                          aria-hidden="true"
                        />
                        Partial Approval
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onSelect={() => {
                          setRowAction({ row, variant: "reject" })
                          setShowDropdown(false)
                        }}
                      >
                        <X className="mr-2 size-4" aria-hidden="true" />
                        Reject
                      </DropdownMenuItem>
                    </>
                  )}
                  {/* Start fulfillment for approved requests */}
                  {(status === "APPROVED" ||
                    status === "PARTIALLY_APPROVED") && (
                    <DropdownMenuItem
                      onSelect={() => {
                        setRowAction({ row, variant: "fulfill" })
                        setShowDropdown(false)
                      }}
                    >
                      <Package className="mr-2 size-4" aria-hidden="true" />
                      Start Fulfillment
                    </DropdownMenuItem>
                  )}
                  {/* Complete fulfilling requests */}
                  {status === "FULFILLING" && (
                    <DropdownMenuItem
                      onSelect={() => {
                        setRowAction({ row, variant: "complete" })
                        setShowDropdown(false)
                      }}
                    >
                      <Check className="mr-2 size-4" aria-hidden="true" />
                      Mark Complete
                    </DropdownMenuItem>
                  )}
                </>
              )}

              {/* Common actions */}
              {config.showAdminActions && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={() => {
                      setRowAction({ row, variant: "delete" })
                      setShowDropdown(false)
                    }}
                    className="text-destructive focus:text-destructive"
                  >
                    <Trash2 className="mr-2 size-4" aria-hidden="true" />
                    Delete
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
      size: 40,
    },
  ]

  // Filter columns based on context
  return allColumns.filter((column) => {
    const columnId = column.id

    // For warehouse context, hide the "requestingWarehouse" column
    // since all requests are TO the current warehouse
    if (config.context === "warehouse" && columnId === "requestingWarehouse") {
      return false
    }

    // Show all other columns
    return true
  })
}
