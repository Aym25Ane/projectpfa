"use client"

import * as React from "react"
import { toast } from "sonner"
import Link from "next/link"
import {
  CalendarIcon,
  CreditCard,
  Ellipsis,
  Package,
  User,
  Warehouse,
} from "lucide-react"

import type { DataTableRowAction } from "@/types/data-table"
import type { Order, Customer, User as PrismaUser, Warehouse as PrismaWarehouse, DeliveryFee, OrderItem, Product, ProductVariant } from "@prisma/client"
import type { ColumnDef } from "@tanstack/react-table"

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
import { updateOrder } from "../_lib/actions"

export type OrderWithRelations = Order & {
  customer: Pick<Customer, "id" | "name" | "phone" | "isBlacklisted">
  seller: Pick<PrismaUser, "id" | "firstName" | "lastName" | "email">
  fulfillmentWarehouse: Pick<PrismaWarehouse, "id" | "name" | "city">
  deliveryFee: Pick<DeliveryFee, "id" | "city" | "fee">
  orderItems: (Pick<OrderItem, "id" | "quantity" | "price" | "totalPrice"> & {
    productVariantAssignment: {
      product: Pick<Product, "name">
      productVariant: Pick<ProductVariant, "name">
    }
  })[]
  _count: {
    orderItems: number
  }
}

export type OrderRow = OrderWithRelations

interface GetOrdersTableColumnsProps {
  statusCounts: Record<string, number>
  paymentStatusCounts: Record<string, number>
  warehouseOptions?: Array<{ id: number; name: string; city: string }>
  isWarehouseContext?: boolean
  setRowAction: React.Dispatch<
    React.SetStateAction<DataTableRowAction<OrderWithRelations> | null>
  >
}

export function getOrdersTableColumns({
  statusCounts,
  paymentStatusCounts,
  warehouseOptions = [],
  isWarehouseContext = false,
  setRowAction,
}: GetOrdersTableColumnsProps): ColumnDef<OrderWithRelations>[] {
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
          <Link href={`/dashboards/admin/orders/${row.original.id}`}>
            {orderNumber}
          </Link>
        </Button>
      )
    },
    enableSorting: true,
    enableHiding: false,
  },
    {
      id: "customer",
      accessorFn: (row) => `${row.customer.name} - ${row.customer.phone}`,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Customer" />
      ),
      cell: ({ row }) => {
        const { customer } = row.original
        return (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="font-medium">{customer.name}</span>
              {customer.isBlacklisted && (
                <Badge variant="destructive" className="text-xs">
                  Blacklisted
                </Badge>
              )}
            </div>
            <span className="text-sm text-muted-foreground">
              {customer.phone}
            </span>
          </div>
        )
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
    // Address column
    {
      id: "address",
      accessorFn: (row) => row.address,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Address" />
      ),
      cell: ({ row }) => <span>{row.original.address}</span>,
      enableColumnFilter: true,
      enableSorting: true,
    },
    // City & Delivery Fee column
    {
      id: "cityDelivery",
      accessorFn: (row) => `${row.deliveryFee.city} (${formatPrice(row.deliveryFee.fee)})`,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="City" />
      ),
      cell: ({ row }) => (
        <span>
          {row.original.deliveryFee.city} <span className="text-green-600">({formatPrice(row.original.deliveryFee.fee)})</span>
        </span>
      ),
      enableColumnFilter: true,
      enableSorting: true,
    },
    // Order Items column
    {
      id: "orderItems",
      accessorFn: (row) => row.orderItems.map(item => `${item.productVariantAssignment.product.name} (${item.productVariantAssignment.productVariant.name}) x${item.quantity}`).join(", "),
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Order Items" />
      ),
      cell: ({ row }) => (
        <div className="w-40">
          {row.original.orderItems.map((item) => (
            <div key={item.id} className="text-sm  rounded px-2 py-1">
              <span className="font-medium">● {item.productVariantAssignment.product.name}</span>
              <span> ({item.productVariantAssignment.productVariant.name}) </span>
              <span className="font-medium">Qty: {item.quantity}</span>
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
      id: "warehouse",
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
        options: warehouseOptions.map(warehouse => ({
          label: `${warehouse.name} (${warehouse.city})`,
          value: warehouse.id.toString(),
          count: 0, // Will be calculated separately if needed
          icon: Warehouse,
        })),
        icon: Warehouse,
      },
      enableColumnFilter: !isWarehouseContext, // Hide filter in warehouse context
      enableSorting: true,
    },
    {
      id: "items",
      accessorFn: (row) => row.orderItems.reduce((sum, item) => sum + item.quantity, 0),
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Total Quantity" />
      ),
      cell: ({ row }) => {
        const totalQuantity = row.original.orderItems.reduce((sum, item) => sum + item.quantity, 0)
        const itemCount = row.original._count.orderItems
        return (
          <div className="flex flex-col items-center gap-1">
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium text-purple-600">{totalQuantity}</span>
            </div>
            <span className="text-xs text-muted-foreground">
              {itemCount} item{itemCount !== 1 ? 's' : ''}
            </span>
          </div>
        )
      },
      enableColumnFilter: false,
      enableSorting: true,
    },
    // Note column
    {
      id: "note",
      accessorFn: (row) => row.notes || "",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Note" />
      ),
      cell: ({ row }) => row.original.notes ? <span className="italic text-amber-600">{row.original.notes}</span> : null,
      enableColumnFilter: false,
      enableSorting: false,
    },
    {
      id: "finalPrice",
      accessorKey: "finalPrice",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Final Price" />
      ),
      cell: ({ row }) => {
        const finalPrice = row.getValue<number>("finalPrice")
        const deliveryFee = row.original.deliveryFee.fee
        return (
          <div className="flex flex-col gap-1">
            <span className="font-medium text-green-600">
              {formatPrice(finalPrice)}
            </span>
            <span className="text-xs text-muted-foreground">
              includes {formatPrice(deliveryFee)} delivery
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
        const statusConfig = {
          PENDING: { color: "bg-yellow-100 text-yellow-800", label: "Pending" },
          CONFIRMED: { color: "bg-blue-100 text-blue-800", label: "Confirmed" },
          PROCESSING: { color: "bg-purple-100 text-purple-800", label: "Processing" },
          SHIPPED: { color: "bg-indigo-100 text-indigo-800", label: "Shipped" },
          DELIVERED: { color: "bg-green-100 text-green-800", label: "Delivered" },
          CANCELLED: { color: "bg-red-100 text-red-800", label: "Cancelled" },
        }
        
        const config = statusConfig[status as keyof typeof statusConfig] || { color: "bg-gray-100 text-gray-800", label: status }
        
        return (
          <Badge variant="outline" className={config.color}>
            {config.label}
          </Badge>
        )
      },
      meta: {
        label: "Order Status",
        variant: "multiSelect",
        options: Object.entries(statusCounts).map(([status, count]) => ({
          label: status.charAt(0).toUpperCase() + status.slice(1),
          value: status.toUpperCase(),
          count,
          icon: Package,
        })),
        icon: Package,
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
          REFUNDED: { color: "bg-orange-100 text-orange-800", label: "Refunded" },
        }
        
        const config = statusConfig[paymentStatus as keyof typeof statusConfig] || { color: "bg-gray-100 text-gray-800", label: paymentStatus }
        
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
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem
                onSelect={() => setRowAction({ row, variant: "update" })}
              >
                Edit
              </DropdownMenuItem>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>Order Status</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuRadioGroup
                    value={row.original.status}
                    onValueChange={(value) => {
                      startUpdateTransition(() => {
                        toast.promise(
                          updateOrder({
                            id: row.original.id,
                            status: value as any,
                          }),
                          {
                            loading: "Updating...",
                            success: "Order status updated",
                            error: (err) => getErrorMessage(err),
                          }
                        )
                      })
                    }}
                  >
                    <DropdownMenuRadioItem value="PENDING" disabled={isUpdatePending}>
                      Pending
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="CONFIRMED" disabled={isUpdatePending}>
                      Confirmed
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="PROCESSING" disabled={isUpdatePending}>
                      Processing
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="SHIPPED" disabled={isUpdatePending}>
                      Shipped
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="DELIVERED" disabled={isUpdatePending}>
                      Delivered
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="CANCELLED" disabled={isUpdatePending}>
                      Cancelled
                    </DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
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
                            paymentStatus: value as any,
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
                    <DropdownMenuRadioItem value="UNPAID" disabled={isUpdatePending}>
                      Unpaid
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="PAID" disabled={isUpdatePending}>
                      Paid
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="REFUNDED" disabled={isUpdatePending}>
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

  // Filter out warehouse column if in warehouse context
  return isWarehouseContext 
    ? columns.filter(col => col.id !== "warehouse")
    : columns
}
