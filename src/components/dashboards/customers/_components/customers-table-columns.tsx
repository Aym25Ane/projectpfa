"use client"

import * as React from "react"
import {
  Ban,
  CheckCircle,
  CreditCard,
  Eye,
  Gift,
  MoreHorizontal,
  Phone,
  ShoppingCart,
  Star,
  Trash2,
  User,
} from "lucide-react"

import type { ColumnDef } from "@tanstack/react-table"
import type {
  CustomerFilterCounts,
  CustomerRowAction,
  CustomerTableConfig,
  CustomerTableData,
} from "../_lib/types"

import { formatCurrency, formatDate } from "@/lib/utils"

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

// Customer status badge component
function CustomerStatusBadge({ isBlacklisted }: { isBlacklisted: boolean }) {
  return isBlacklisted ? (
    <Badge
      variant="destructive"
      className="bg-red-100 text-red-800 hover:bg-red-200"
    >
      <Ban className="mr-1 h-3 w-3" />
      Blacklisted
    </Badge>
  ) : (
    <Badge
      variant="secondary"
      className="bg-green-100 text-green-800 hover:bg-green-200"
    >
      <CheckCircle className="mr-1 h-3 w-3" />
      Active
    </Badge>
  )
}

// Loyalty card badge
function LoyaltyCardBadge({
  hasCard,
  points,
}: {
  hasCard: boolean
  points: number
}) {
  if (!hasCard) {
    return <span className="text-muted-foreground text-sm">No card</span>
  }

  return (
    <Badge
      variant="outline"
      className="bg-purple-50 text-purple-800 border-purple-200"
    >
      <Star className="mr-1 h-3 w-3 fill-yellow-400 text-yellow-400" />
      {points.toLocaleString()} pts
    </Badge>
  )
}

interface GetCustomersTableColumnsProps {
  setRowAction: React.Dispatch<React.SetStateAction<CustomerRowAction | null>>
  filterCounts: CustomerFilterCounts
  config: CustomerTableConfig
}

export function getCustomersTableColumns({
  setRowAction,
  filterCounts,
  config,
}: GetCustomersTableColumnsProps): ColumnDef<CustomerTableData>[] {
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
      accessorFn: (row) => `${row.phone} ${row.name || ""}`,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Customer" />
      ),
      cell: ({ row }) => {
        const customer = row.original
        return (
          <button
            onClick={() => setRowAction({ row: customer, variant: "view" })}
            className="flex items-center space-x-3 hover:bg-muted/50 rounded-md p-1 -m-1 transition-colors text-left w-full"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
              <User className="h-5 w-5 text-muted-foreground" />
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="max-w-32 truncate font-medium sm:max-w-72 md:max-w-[31rem] hover:text-primary transition-colors">
                {customer.name || "Unknown"}
              </span>
              <span className="text-sm text-muted-foreground flex items-center gap-1">
                <Phone className="h-3 w-3" />
                {customer.phone}
              </span>
            </div>
          </button>
        )
      },
      meta: {
        label: "Search",
        placeholder: "Search by name or phone...",
        variant: "text",
        icon: User,
      },
      enableColumnFilter: true,
      enableSorting: false,
    },
    {
      accessorKey: "phone",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Phone" />
      ),
      cell: ({ row }) => {
        return (
          <div className="flex items-center gap-2">
            <Phone className="h-4 w-4 text-muted-foreground" />
            <span className="font-mono">{row.getValue("phone")}</span>
          </div>
        )
      },
      enableSorting: true,
    },
    {
      accessorKey: "name",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Name" />
      ),
      cell: ({ row }) => {
        return (
          <span className="truncate max-w-[200px]">
            {row.getValue("name") || "-"}
          </span>
        )
      },
      enableSorting: true,
    },
    {
      id: "status",
      accessorKey: "isBlacklisted",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Status" />
      ),
      cell: ({ row }) => {
        return (
          <CustomerStatusBadge isBlacklisted={row.original.isBlacklisted} />
        )
      },
      meta: {
        label: "Status",
        variant: "multiSelect",
        options: [
          {
            label: "Active",
            value: "active",
            count: filterCounts.activeCount,
            icon: CheckCircle,
          },
          {
            label: "Blacklisted",
            value: "blacklisted",
            count: filterCounts.blacklistedCount,
            icon: Ban,
          },
        ],
        icon: User,
      },
      enableColumnFilter: true,
    },
    {
      id: "hasLoyaltyCard",
      accessorFn: (row) => (row.loyaltyCard ? "yes" : "no"),
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Loyalty" />
      ),
      cell: ({ row }) => {
        const customer = row.original
        return (
          <LoyaltyCardBadge
            hasCard={!!customer.loyaltyCard}
            points={customer.stats.loyaltyPoints}
          />
        )
      },
      meta: {
        label: "Loyalty Card",
        variant: "multiSelect",
        options: [
          {
            label: "Has Card",
            value: "yes",
            count: filterCounts.withLoyaltyCount,
            icon: CreditCard,
          },
          {
            label: "No Card",
            value: "no",
            count: filterCounts.withoutLoyaltyCount,
            icon: CreditCard,
          },
        ],
        icon: CreditCard,
      },
      enableColumnFilter: true,
    },
    {
      id: "totalOrders",
      accessorFn: (row) => row.stats.totalOrders,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Orders" />
      ),
      cell: ({ row }) => {
        const count = row.original.stats.totalOrders
        return (
          <div className="flex items-center gap-2">
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
            <span className="font-medium">{count}</span>
          </div>
        )
      },
      enableSorting: false,
    },
    {
      id: "totalPOSSales",
      accessorFn: (row) => row.stats.totalPOSSales,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="POS Sales" />
      ),
      cell: ({ row }) => {
        const count = row.original.stats.totalPOSSales
        return (
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-muted-foreground" />
            <span className="font-medium">{count}</span>
          </div>
        )
      },
      enableSorting: false,
    },
    {
      id: "totalSpent",
      accessorFn: (row) => row.stats.totalSpent,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Total Spent" />
      ),
      cell: ({ row }) => {
        const amount = row.original.stats.totalSpent
        return (
          <span className="font-medium text-green-600">
            {formatCurrency(amount)}
          </span>
        )
      },
      enableSorting: false,
    },
    {
      accessorKey: "createdAt",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Registered" />
      ),
      cell: ({ row }) => {
        return (
          <span className="text-sm text-muted-foreground">
            {formatDate(row.getValue("createdAt"))}
          </span>
        )
      },
      meta: {
        label: "Registered",
        variant: "dateRange",
      },
      enableColumnFilter: true,
    },
    {
      id: "actions",
      cell: function ActionsCell({ row }) {
        const customer = row.original
        const [showDropdown, setShowDropdown] = React.useState(false)

        return (
          <DropdownMenu
            open={showDropdown}
            onOpenChange={setShowDropdown}
            modal={false}
          >
            <DropdownMenuTrigger asChild>
              <Button
                aria-label="Open menu"
                variant="ghost"
                className="flex h-8 w-8 p-0 data-[state=open]:bg-muted"
              >
                <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem
                onSelect={() => {
                  setTimeout(() => {
                    setRowAction({ row: customer, variant: "view" })
                  }, 0)
                  setShowDropdown(false)
                }}
              >
                <Eye className="mr-2 size-4" aria-hidden="true" />
                View Details
              </DropdownMenuItem>

              {/* Loyalty card actions */}
              {!customer.loyaltyCard && config.showAdminActions && (
                <DropdownMenuItem
                  onSelect={() => {
                    setTimeout(() => {
                      setRowAction({ row: customer, variant: "loyalty" })
                    }, 0)
                    setShowDropdown(false)
                  }}
                >
                  <Gift className="mr-2 size-4" aria-hidden="true" />
                  Create Loyalty Card
                </DropdownMenuItem>
              )}

              <DropdownMenuSeparator />

              {/* Blacklist/Unblacklist */}
              {customer.isBlacklisted ? (
                <DropdownMenuItem
                  onSelect={() => {
                    setTimeout(() => {
                      setRowAction({ row: customer, variant: "unblacklist" })
                    }, 0)
                    setShowDropdown(false)
                  }}
                  className="text-green-600 focus:text-green-600"
                >
                  <CheckCircle className="mr-2 size-4" aria-hidden="true" />
                  Remove from Blacklist
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem
                  onSelect={() => {
                    setTimeout(() => {
                      setRowAction({ row: customer, variant: "blacklist" })
                    }, 0)
                    setShowDropdown(false)
                  }}
                  className="text-orange-600 focus:text-orange-600"
                >
                  <Ban className="mr-2 size-4" aria-hidden="true" />
                  Blacklist Customer
                </DropdownMenuItem>
              )}

              {config.showAdminActions && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={() => {
                      setTimeout(() => {
                        setRowAction({ row: customer, variant: "delete" })
                      }, 0)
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
}

export type { CustomerRowAction }
