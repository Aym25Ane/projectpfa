"use client"

import * as React from "react"
import Link from "next/link"
import { CalendarIcon, CreditCard, User, Warehouse } from "lucide-react"

import type {
  Customer,
  DeliveryFee,
  Order,
  OrderItem,
  User as PrismaUser,
  Warehouse as PrismaWarehouse,
  Product,
  ProductVariant,
} from "@prisma/client"
import type { ColumnDef } from "@tanstack/react-table"

import { formatDate, formatPrice } from "@/lib/format"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header"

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

interface GetShippedOrdersTableColumnsProps {
  statusCounts: Record<string, number>
  paymentStatusCounts: Record<string, number>
  warehouseOptions?: Array<{ id: number; name: string; city: string }>
  isWarehouseContext?: boolean
  isSellerContext?: boolean
}

export function getShippedOrdersTableColumns({
  statusCounts: _statusCounts,
  paymentStatusCounts,
  warehouseOptions = [],
  isWarehouseContext = false,
  isSellerContext = false,
}: GetShippedOrdersTableColumnsProps): ColumnDef<OrderWithRelations>[] {
  const columns: ColumnDef<OrderWithRelations>[] = [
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
              className="text-sm whitespace-nowrap overflow-hidden text-ellipsis"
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
        <DataTableColumnHeader column={column} title="Total Quantity" />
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
    // Note column
    {
      id: "note",
      accessorFn: (row) => row.notes || "",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Note" />
      ),
      cell: ({ row }) =>
        row.original.notes ? (
          <span className="italic text-amber-600">{row.original.notes}</span>
        ) : null,
      enableColumnFilter: false,
      enableSorting: false,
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
      cell: () => {
        return (
          <Badge variant="outline" className="bg-green-100 text-green-800">
            Shipped
          </Badge>
        )
      },
      enableColumnFilter: false, // No filter since all are shipped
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
        ] || { color: "bg-gray-100 text-gray-800", label: paymentStatus }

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
