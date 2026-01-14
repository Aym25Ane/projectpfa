"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import {
  CalendarIcon,
  CreditCard,
  Ellipsis,
  Filter,
  User,
  Warehouse,
} from "lucide-react"

import type { DataTableRowAction } from "@/types/data-table"
import type { ColumnDef } from "@tanstack/react-table"
import type { OrderWithRelations } from "../../_components/orders-table-columns"

import { formatDate, formatPrice } from "@/lib/format"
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
import { updateOrder } from "../../_lib/actions"

interface GetNewOrdersTableColumnsProps {
  statusCounts: Record<string, number>
  paymentStatusCounts: Record<string, number>
  warehouseOptions?: Array<{ id: number; name: string; city: string }>
  isWarehouseContext?: boolean
  isSellerContext?: boolean
  setRowAction: React.Dispatch<
    React.SetStateAction<DataTableRowAction<OrderWithRelations> | null>
  >
}

export function getNewOrdersTableColumns({
  statusCounts,
  paymentStatusCounts,
  warehouseOptions = [],
  isWarehouseContext = false,
  isSellerContext = false,
  setRowAction,
}: GetNewOrdersTableColumnsProps): ColumnDef<OrderWithRelations>[] {
  // Filter status counts to only show PENDING and CONFIRMED
  // Note: statusCounts keys are lowercase from the query
  const filteredStatusCounts = Object.fromEntries(
    Object.entries(statusCounts).filter(([status]) =>
      ["pending", "confirmed"].includes(status.toLowerCase())
    )
  )

  const columns: ColumnDef<OrderWithRelations>[] = [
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
    // Combined search column for order number, customer name, and phone
    {
      id: "search",
      accessorFn: (row) =>
        `${row.orderNumber} ${row.customer.name} ${row.customer.phone}`,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Order" />
      ),
      cell: ({ row }) => {
        const { customer, orderNumber } = row.original
        return (
          <div className="flex flex-col gap-1">
            <Button
              variant="link"
              asChild
              className="h-auto p-0 font-medium text-primary hover:underline justify-start"
            >
              <Link
                href={`/dashboards/${isSellerContext ? "seller" : isWarehouseContext ? "warehouse" : "admin"}/orders/${row.original.id}`}
              >
                {orderNumber}
              </Link>
            </Button>
            <div className="flex items-center gap-2">
              <span className="text-sm">{customer.name}</span>
              {customer.isBlacklisted && (
                <Badge variant="destructive" className="text-xs">
                  Blacklisted
                </Badge>
              )}
            </div>
            <span className="font-mono text-xs text-muted-foreground">
              {customer.phone}
            </span>
          </div>
        )
      },
      meta: {
        label: "Search",
        placeholder: "Search by order, name, or phone...",
        variant: "text",
        icon: User,
      },
      enableColumnFilter: true,
      enableSorting: false,
    },
    // City & Delivery Fee column
    {
      id: "cityDelivery",
      accessorFn: (row) =>
        `${row.deliveryFee.city} (${formatPrice(row.deliveryFeeAmount)})`,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="City" />
      ),
      cell: ({ row }) => (
        <div className="flex flex-col gap-1">
          <span className="font-medium">{row.original.deliveryFee.city}</span>
          <span className="text-xs text-green-600">
            Delivery: {formatPrice(row.original.deliveryFeeAmount)}
          </span>
        </div>
      ),
      enableColumnFilter: true,
      enableSorting: true,
    },
    // Address column
    {
      id: "address",
      accessorKey: "address",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Address" />
      ),
      cell: ({ row }) => (
        <span
          className="max-w-[200px] truncate text-sm"
          title={row.original.address}
        >
          {row.original.address}
        </span>
      ),
      enableColumnFilter: false,
      enableSorting: false,
    },
    // Order Items column
    {
      id: "orderItems",
      accessorFn: (row) =>
        row.orderItems
          .map(
            (item) =>
              `${item.productVariantAssignment.product.name} (${item.quantity} / ${item.productVariantAssignment.productVariant.name})`
          )
          .join(", "),
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Order Items" />
      ),
      cell: ({ row }) => (
        <div className="whitespace-nowrap">
          {row.original.orderItems.map((item) => (
            <div key={item.id} className="text-sm">
              <span className="font-medium">
                ● {item.productVariantAssignment.product.name}
              </span>
              <span className="text-muted-foreground">
                {" "}
                ({item.quantity} /{" "}
                {item.productVariantAssignment.productVariant.name})
              </span>
            </div>
          ))}
        </div>
      ),
      enableColumnFilter: false,
      enableSorting: false,
    },
    {
      id: "seller",
      accessorFn: (row) => `${row.seller.firstName} ${row.seller.lastName}`,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Seller" />
      ),
      cell: ({ row }) => {
        const { seller } = row.original
        return (
          <div className="flex flex-col gap-1">
            <span className="font-medium">
              {seller.firstName} {seller.lastName}
            </span>
            <span className="text-xs text-muted-foreground">
              {seller.email}
            </span>
          </div>
        )
      },
      enableColumnFilter: false,
      enableSorting: true,
    },
    {
      id: "warehouseId",
      accessorFn: (row) => row.fulfillmentWarehouse.name,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Warehouse" />
      ),
      cell: ({ row }) => {
        const { fulfillmentWarehouse } = row.original
        return (
          <div className="flex flex-col gap-1">
            <span className="font-medium">{fulfillmentWarehouse.name}</span>
            <span className="text-xs text-muted-foreground">
              {fulfillmentWarehouse.city}
            </span>
          </div>
        )
      },
      meta: {
        label: "Warehouse",
        variant: "multiSelect",
        options: warehouseOptions.map((warehouse) => ({
          label: `${warehouse.name} (${warehouse.city})`,
          value: warehouse.id.toString(),
          count: 0,
          icon: Warehouse,
        })),
        icon: Warehouse,
      },
      enableColumnFilter: !isWarehouseContext,
      enableSorting: true,
    },
    {
      id: "items",
      accessorFn: (row) =>
        row.orderItems.reduce((sum, item) => sum + item.quantity, 0),
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Qty" />
      ),
      cell: ({ row }) => {
        const totalQuantity = row.original.orderItems.reduce(
          (sum, item) => sum + item.quantity,
          0
        )
        return (
          <div className="flex flex-col items-center gap-1">
            <span className="font-large text-bold text-purple-600">
              {totalQuantity}
            </span>
          </div>
        )
      },
      enableColumnFilter: false,
      enableSorting: true,
    },
    {
      id: "totalPrice",
      accessorKey: "totalPrice",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Total" />
      ),
      cell: ({ row }) => {
        const totalPrice = row.getValue<number>("totalPrice")
        return (
          <div className="flex flex-col gap-1">
            <span className="font-medium text-green-600">
              {formatPrice(totalPrice)}
            </span>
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
        <DataTableColumnHeader column={column} title="Status" />
      ),
      cell: ({ row }) => {
        const status = row.getValue<string>("status")
        const statusConfig: Record<string, { color: string; label: string }> = {
          PENDING: { color: "bg-yellow-100 text-yellow-800", label: "Pending" },
          CONFIRMED: { color: "bg-blue-100 text-blue-800", label: "Confirmed" },
        }
        const config = statusConfig[status] || {
          color: "bg-gray-100 text-gray-800",
          label: status,
        }
        return (
          <Badge variant="outline" className={config.color}>
            {config.label}
          </Badge>
        )
      },
      meta: {
        label: "Status",
        variant: "multiSelect",
        options: Object.entries(filteredStatusCounts).map(
          ([status, count]) => ({
            label:
              status.charAt(0).toUpperCase() + status.slice(1).toLowerCase(),
            value: status.toUpperCase(),
            count,
            icon: Filter,
          })
        ),
        icon: Filter,
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    {
      id: "paymentStatus",
      accessorKey: "paymentStatus",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Payment" />
      ),
      cell: ({ row }) => {
        const paymentStatus = row.getValue<string>("paymentStatus")
        const paymentMethod = row.original.paymentMethod

        const statusConfig = {
          UNPAID: { color: "bg-red-100 text-red-800", label: "Unpaid" },
          PAID: { color: "bg-green-100 text-green-800", label: "Paid" },
          REFUNDED: {
            color: "bg-orange-100 text-orange-800",
            label: "Refunded",
          },
        }

        const config = statusConfig[
          paymentStatus as keyof typeof statusConfig
        ] || {
          color: "bg-gray-100 text-gray-800",
          label: paymentStatus,
        }

        return (
          <div className="flex flex-col gap-1">
            <Badge variant="outline" className={config.color}>
              {config.label}
            </Badge>
            <span className="text-xs text-muted-foreground">
              {paymentMethod.replace(/_/g, " ")}
            </span>
          </div>
        )
      },
      meta: {
        label: "Payment Status",
        variant: "multiSelect",
        options: Object.entries(paymentStatusCounts).map(([status]) => ({
          label: status.charAt(0).toUpperCase() + status.slice(1),
          value: status.toUpperCase(),
          icon: CreditCard,
        })),
        icon: CreditCard,
      },
      enableColumnFilter: true,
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
      enableSorting: true,
    },
    {
      id: "actions",
      cell: function Cell({ row }) {
        const [isUpdatePending, startUpdateTransition] = React.useTransition()
        const status = row.original.status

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
              <DropdownMenuItem asChild>
                <Link
                  href={`/dashboards/${isSellerContext ? "seller" : isWarehouseContext ? "warehouse" : "admin"}/orders/${row.original.id}/edit`}
                >
                  Edit Order
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>Quick Actions</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  {status === "PENDING" && (
                    <DropdownMenuItem
                      onClick={() => {
                        startUpdateTransition(() => {
                          toast.promise(
                            updateOrder({
                              id: row.original.id,
                              status: "CONFIRMED",
                            }),
                            {
                              loading: "Confirming order...",
                              success: "Order confirmed",
                              error: (err) => getErrorMessage(err),
                            }
                          )
                        })
                      }}
                      disabled={isUpdatePending}
                    >
                      Confirm Order
                    </DropdownMenuItem>
                  )}
                  {status === "CONFIRMED" && !isSellerContext && (
                    <DropdownMenuItem
                      onClick={() => {
                        startUpdateTransition(() => {
                          toast.promise(
                            updateOrder({
                              id: row.original.id,
                              status: "PROCESSING",
                            }),
                            {
                              loading: "Sending to processing...",
                              success: "Order sent to processing",
                              error: (err) => getErrorMessage(err),
                            }
                          )
                        })
                      }}
                      disabled={isUpdatePending}
                    >
                      Send to Processing
                    </DropdownMenuItem>
                  )}
                  {status === "CONFIRMED" && (
                    <DropdownMenuItem
                      onClick={() => {
                        startUpdateTransition(() => {
                          toast.promise(
                            updateOrder({
                              id: row.original.id,
                              status: "PENDING",
                            }),
                            {
                              loading: "Returning to pending...",
                              success: "Order returned to pending",
                              error: (err) => getErrorMessage(err),
                            }
                          )
                        })
                      }}
                      disabled={isUpdatePending}
                    >
                      Return to Pending
                    </DropdownMenuItem>
                  )}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>Payment Status</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuRadioGroup
                    value={row.original.paymentStatus}
                    onValueChange={(value) => {
                      startUpdateTransition(() => {
                        toast.promise(
                          updateOrder({
                            id: row.original.id,
                            paymentStatus: value as
                              | "UNPAID"
                              | "PAID"
                              | "REFUNDED",
                          }),
                          {
                            loading: "Updating...",
                            success: "Payment status updated",
                            error: (err) => getErrorMessage(err),
                          }
                        )
                      })
                    }}
                  >
                    <DropdownMenuRadioItem
                      value="UNPAID"
                      disabled={isUpdatePending}
                    >
                      Unpaid
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem
                      value="PAID"
                      disabled={isUpdatePending}
                    >
                      Paid
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem
                      value="REFUNDED"
                      disabled={isUpdatePending}
                    >
                      Refunded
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

  // Filter columns based on context
  if (isWarehouseContext) {
    return columns.filter((col) => col.id !== "warehouseId")
  }

  if (isSellerContext) {
    return columns.filter((col) => col.id !== "seller")
  }

  return columns
}
