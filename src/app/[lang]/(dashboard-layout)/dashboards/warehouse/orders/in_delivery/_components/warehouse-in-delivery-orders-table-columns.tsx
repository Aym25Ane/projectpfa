"use client"

import * as React from "react"
import Link from "next/link"
import {
  returnToConfirmed,
  updateOrder,
} from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/actions"
import { toast } from "sonner"
import {
  AlertTriangle,
  CalendarIcon,
  CreditCard,
  Ellipsis,
  User,
} from "lucide-react"

import type { OrderWithRelations } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_components/orders-table-columns"
import type { DataTableRowAction } from "@/types/data-table"
import type { ColumnDef } from "@tanstack/react-table"

import { formatPrice } from "@/lib/format"
import { getErrorMessage } from "@/lib/handle-error"
import { localizeHrefForCurrentPathname } from "@/lib/i18n"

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
import { SplitGroupBadge } from "../../../../admin/orders/_components/split-group-badge"
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header"

interface GetWarehouseInDeliveryOrdersTableColumnsProps {
  statusCounts: Record<string, number>
  paymentStatusCounts: Record<string, number>
  _warehouseOptions?: Array<{ id: number; name: string; city: string }>
  setRowAction: React.Dispatch<
    React.SetStateAction<DataTableRowAction<OrderWithRelations> | null>
  >
}

export function getWarehouseInDeliveryOrdersTableColumns({
  paymentStatusCounts,
  _warehouseOptions = [],
  setRowAction: _setRowAction,
}: GetWarehouseInDeliveryOrdersTableColumnsProps): ColumnDef<OrderWithRelations>[] {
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
    {
      id: "createdAt",
      accessorKey: "createdAt",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Date" />
      ),
      cell: ({ cell }) => {
        const date = cell.getValue<Date>()
        const dateStr = new Date(date).toLocaleDateString("en-US", {
          month: "2-digit",
          day: "2-digit",
          year: "numeric",
        })
        const timeStr = new Date(date).toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        })
        return (
          <span className="whitespace-nowrap text-sm">
            {dateStr} at {timeStr}
          </span>
        )
      },
      meta: {
        label: "Date",
        variant: "dateRange",
        icon: CalendarIcon,
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    {
      id: "search",
      accessorFn: (row) =>
        `${row.orderNumber} ${row.customer.name} ${row.customer.phone}`,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Order" />
      ),
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <Button
            variant="link"
            asChild
            className="h-auto p-0 font-medium text-primary hover:underline whitespace-nowrap"
          >
            <Link
              href={localizeHrefForCurrentPathname(
                `/dashboards/warehouse/orders/${row.original.id}`
              )}
            >
              {row.original.orderNumber}
            </Link>
          </Button>
          <SplitGroupBadge
            splitGroupId={row.original.splitGroupId}
            splitGroupTotal={row.original.splitGroup?._count.orders ?? 1}
            basePath="/dashboards/warehouse/orders/in_delivery"
          />
        </div>
      ),
      meta: {
        label: "Search",
        placeholder: "Search by order, name, or phone...",
        variant: "text",
        icon: User,
      },
      enableColumnFilter: true,
      enableSorting: false,
    },
    {
      id: "customerName",
      accessorFn: (row) => row.customer.name,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Client" />
      ),
      cell: ({ row }) => (
        <div className="flex items-center gap-2 whitespace-nowrap">
          <span className="text-sm">{row.original.customer.name}</span>
          {row.original.customer.isBlacklisted && (
            <Badge variant="destructive" className="text-xs">
              Blacklisted
            </Badge>
          )}
        </div>
      ),
      enableColumnFilter: false,
      enableSorting: true,
    },
    {
      id: "phone",
      accessorFn: (row) => row.customer.phone,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Phone" />
      ),
      cell: ({ row }) => (
        <span className="whitespace-nowrap font-mono text-sm">
          {row.original.customer.phone}
        </span>
      ),
      enableColumnFilter: false,
      enableSorting: false,
    },
    {
      id: "address",
      accessorKey: "address",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Address" />
      ),
      cell: ({ row }) => (
        <span
          className="whitespace-nowrap text-sm"
          title={row.original.address}
        >
          {row.original.address}
        </span>
      ),
      enableColumnFilter: false,
      enableSorting: false,
    },
    {
      id: "totalPrice",
      accessorKey: "totalPrice",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Price" />
      ),
      cell: ({ row }) => (
        <span className="whitespace-nowrap font-medium text-green-600">
          {Math.round(row.getValue<number>("totalPrice"))} DH
        </span>
      ),
      enableColumnFilter: false,
      enableSorting: true,
    },
    {
      id: "cityDelivery",
      accessorFn: (row) =>
        `${row.destinationCityName ?? "Unknown city"} (${formatPrice(row.deliveryFeeAmount)})`,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="City" />
      ),
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-sm">
          {row.original.destinationCityName ?? "Unknown city"}
        </span>
      ),
      enableColumnFilter: true,
      enableSorting: true,
    },
    {
      id: "orderItems",
      accessorFn: (row) =>
        row.orderItems
          .map(
            (item: any) =>
              `${item.productVariantAssignment.product.name} (${item.quantity} / ${item.productVariantAssignment.productVariant.name})`
          )
          .join(", "),
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Items" />
      ),
      cell: ({ row }) => (
        <div className="whitespace-nowrap">
          {row.original.orderItems.map((item: any) => (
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
      id: "note",
      accessorFn: (row) => row.notes || "",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Note" />
      ),
      cell: ({ row }) =>
        row.original.notes ? (
          <span
            className="whitespace-nowrap text-sm italic text-amber-600"
            title={row.original.notes}
          >
            {row.original.notes}
          </span>
        ) : (
          <span className="text-muted-foreground">-</span>
        ),
      enableColumnFilter: false,
      enableSorting: false,
    },
    {
      id: "items",
      accessorFn: (row) =>
        row.orderItems.reduce(
          (sum: number, item: any) => sum + item.quantity,
          0
        ),
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Qty" />
      ),
      cell: ({ row }) => {
        const totalQuantity = row.original.orderItems.reduce(
          (sum: number, item: any) => sum + item.quantity,
          0
        )
        return (
          <span className="font-bold text-purple-600">{totalQuantity}</span>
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
        <Badge
          variant="outline"
          className="bg-amber-100 text-amber-800 whitespace-nowrap"
        >
          <AlertTriangle className="mr-1 size-3" />
          Unassigned
        </Badge>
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
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-sm">
          {row.original.seller.firstName} {row.original.seller.lastName}
        </span>
      ),
      enableColumnFilter: false,
      enableSorting: true,
    },
    {
      id: "warehouseId",
      accessorFn: (row) => row.fulfillmentWarehouse.name,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Warehouse" />
      ),
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-sm">
          {row.original.fulfillmentWarehouse.name}
        </span>
      ),
      enableColumnFilter: false,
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
                  href={localizeHrefForCurrentPathname(
                    `/dashboards/warehouse/orders/${row.original.id}`
                  )}
                >
                  View Details
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link
                  href={localizeHrefForCurrentPathname(
                    `/dashboards/warehouse/orders/${row.original.id}/edit`
                  )}
                >
                  Edit Order
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>Quick Actions</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuItem
                    onClick={() => {
                      startUpdateTransition(() => {
                        toast.promise(
                          returnToConfirmed({
                            ids: [row.original.id],
                          }),
                          {
                            loading: "Returning to confirmed...",
                            success: "Order returned to confirmed",
                            error: (err) => getErrorMessage(err),
                          }
                        )
                      })
                    }}
                    disabled={isUpdatePending}
                  >
                    Return to Confirmed
                  </DropdownMenuItem>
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
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
      size: 30,
    },
  ]

  // Filter out warehouse column since it's not needed in warehouse context
  return columns.filter((col) => col.id !== "warehouseId")
}
