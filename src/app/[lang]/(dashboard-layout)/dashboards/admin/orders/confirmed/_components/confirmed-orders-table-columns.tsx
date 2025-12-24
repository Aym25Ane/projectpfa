"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import {
  CalendarIcon,
  CreditCard,
  Ellipsis,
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
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header"
import { sendToProcessing, updateOrder } from "../../_lib/actions"

interface GetConfirmedOrdersTableColumnsProps {
  statusCounts: Record<string, number>
  paymentStatusCounts: Record<string, number>
  warehouseOptions?: Array<{ id: number; name: string; city: string }>
  isWarehouseContext?: boolean
  isSellerContext?: boolean
  setRowAction: React.Dispatch<
    React.SetStateAction<DataTableRowAction<OrderWithRelations> | null>
  >
}

export function getConfirmedOrdersTableColumns({
  paymentStatusCounts,
  warehouseOptions = [],
  isWarehouseContext = false,
  isSellerContext = false,
  setRowAction: _setRowAction,
}: GetConfirmedOrdersTableColumnsProps): ColumnDef<OrderWithRelations>[] {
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
    // Order Number column
    {
      accessorKey: "orderNumber",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Order Number" />
      ),
      cell: ({ row }) => {
        const orderNumber = row.original.orderNumber
        return (
          <Button
            variant="link"
            asChild
            className="h-auto p-0 font-medium text-primary hover:underline"
          >
            <Link
              href={`/dashboards/${isSellerContext ? "seller" : isWarehouseContext ? "warehouse" : "admin"}/orders/${row.original.id}`}
            >
              {orderNumber}
            </Link>
          </Button>
        )
      },
      enableSorting: true,
      enableHiding: false,
    },
    // Customer Name column
    {
      id: "customerName",
      accessorFn: (row) => row.customer.name,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Customer Name" />
      ),
      cell: ({ row }) => {
        const { customer } = row.original
        return (
          <div className="flex items-center gap-2">
            <span className="font-medium">{customer.name}</span>
            {customer.isBlacklisted && (
              <Badge variant="destructive" className="text-xs">
                Blacklisted
              </Badge>
            )}
          </div>
        )
      },
      meta: {
        label: "Customer Name",
        placeholder: "Search by name...",
        variant: "text",
        icon: User,
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    // Customer Phone column
    {
      id: "customerPhone",
      accessorFn: (row) => row.customer.phone,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Phone" />
      ),
      cell: ({ row }) => {
        const { customer } = row.original
        return <span className="font-mono text-sm">{customer.phone}</span>
      },
      meta: {
        label: "Customer Phone",
        placeholder: "Search by phone...",
        variant: "text",
        icon: User,
      },
      enableColumnFilter: true,
      enableSorting: true,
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
        <div className="max-w-60">
          {row.original.orderItems.map((item) => (
            <div
              key={item.id}
              className="overflow-hidden text-ellipsis whitespace-nowrap text-sm"
            >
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
      cell: () => (
        <Badge variant="outline" className="bg-blue-100 text-blue-800">
          Confirmed
        </Badge>
      ),
      enableColumnFilter: false,
      enableSorting: false,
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
        options: Object.entries(paymentStatusCounts).map(([status, count]) => ({
          label: status.charAt(0).toUpperCase() + status.slice(1),
          value: status.toUpperCase(),
          count,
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
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem asChild>
                <Link
                  href={`/dashboards/${isSellerContext ? "seller" : isWarehouseContext ? "warehouse" : "admin"}/orders/${row.original.id}/edit`}
                >
                  Edit Order
                </Link>
              </DropdownMenuItem>
              {!isSellerContext && (
                <>
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger>
                      Quick Actions
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent>
                      <DropdownMenuItem
                        onClick={() => {
                          startUpdateTransition(() => {
                            toast.promise(
                              sendToProcessing({
                                ids: [row.original.id],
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
                      <DropdownMenuItem
                        onClick={() => {
                          startUpdateTransition(() => {
                            toast.promise(
                              updateOrder({
                                id: row.original.id,
                                status: "PENDING",
                              }),
                              {
                                loading: "Moving to pending...",
                                success: "Order moved to pending",
                                error: (err) => getErrorMessage(err),
                              }
                            )
                          })
                        }}
                        disabled={isUpdatePending}
                      >
                        Move to Pending
                      </DropdownMenuItem>
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger>
                      Payment Status
                    </DropdownMenuSubTrigger>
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
                </>
              )}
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
    return columns.filter((col) => col.id !== "seller" && col.id !== "select")
  }

  return columns
}
