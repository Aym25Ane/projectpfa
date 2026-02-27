"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  CalendarIcon,
  CreditCard,
  DollarSign,
  Ellipsis,
  Loader2,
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
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { returnToConfirmed, updateOrder, updateOrderDeliveryCity } from "../../_lib/actions"
import { CitySelector } from "../../new/_components/city-selector"
import { calculateDeliveryFee } from "../../new/_lib/delivery-utils"

interface GetProcessingOrdersTableColumnsProps {
  statusCounts: Record<string, number>
  paymentStatusCounts: Record<string, number>
  warehouseOptions?: Array<{ id: number; name: string; city: string }>
  isWarehouseContext?: boolean
  isSellerContext?: boolean
  onEditPrices?: (order: OrderWithRelations) => void
  setRowAction: React.Dispatch<
    React.SetStateAction<DataTableRowAction<OrderWithRelations> | null>
  >
}

function InlineCityCell({ order }: { order: OrderWithRelations }) {
  const router = useRouter()
  const [isEditing, setIsEditing] = React.useState(false)
  const [selectedCity, setSelectedCity] = React.useState(order.deliveryFee.city)
  const [isPending, startTransition] = React.useTransition()

  React.useEffect(() => {
    setSelectedCity(order.deliveryFee.city)
  }, [order.deliveryFee.city])

  const handleCitySelect = React.useCallback(
    (cityName: string) => {
      setSelectedCity(cityName)

      startTransition(async () => {
        const feeResult = await calculateDeliveryFee(
          order.fulfillmentWarehouseId,
          cityName
        )

        if (!feeResult) {
          toast.error("No delivery fee found for this city")
          return
        }

        const result = await updateOrderDeliveryCity({
          orderId: order.id,
          deliveryFeeId: feeResult.deliveryFeeId,
        })

        if (result.error) {
          toast.error(result.error)
          return
        }

        toast.success("Delivery city updated")
        setIsEditing(false)
        router.refresh()
      })
    },
    [order.fulfillmentWarehouseId, order.id, router]
  )

  if (isEditing) {
    return (
      <div className="min-w-[220px]">
        <CitySelector
          warehouseId={order.fulfillmentWarehouseId}
          value={selectedCity}
          onSelect={handleCitySelect}
          disabled={isPending}
          placeholder="Select city"
          searchPlaceholder="Search cities..."
          noResultsText="No city found."
        />
        <div className="mt-1 flex items-center gap-2">
          {isPending ? (
            <span className="inline-flex items-center text-xs text-muted-foreground">
              <Loader2 className="mr-1 size-3 animate-spin" /> Updating...
            </span>
          ) : (
            <button
              type="button"
              className="text-xs text-muted-foreground underline"
              onClick={() => {
                setSelectedCity(order.deliveryFee.city)
                setIsEditing(false)
              }}
            >
              Cancel
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <button
      type="button"
      className="whitespace-nowrap text-sm underline decoration-dotted underline-offset-2"
      onClick={() => setIsEditing(true)}
      title="Click to edit city"
    >
      {order.deliveryFee.city}
    </button>
  )
}

export function getProcessingOrdersTableColumns({
  paymentStatusCounts,
  warehouseOptions = [],
  isWarehouseContext = false,
  isSellerContext = false,
  onEditPrices,
  setRowAction: _setRowAction,
}: GetProcessingOrdersTableColumnsProps): ColumnDef<OrderWithRelations>[] {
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
    // 1. Date & Time column
    {
      id: "createdAt",
      accessorKey: "createdAt",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Date" />
      ),
      cell: ({ cell }) => {
        const date = cell.getValue<Date>()
        const dateStr = formatDate(date, {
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
    // 2. Order ID column (search enabled across order, name, phone)
    {
      id: "search",
      accessorFn: (row) =>
        `${row.orderNumber} ${row.customer.name} ${row.customer.phone}`,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Order" />
      ),
      cell: ({ row }) => (
        <Button
          variant="link"
          asChild
          className="h-auto p-0 font-medium text-primary hover:underline whitespace-nowrap"
        >
          <Link
            href={`/dashboards/${isSellerContext ? "seller" : isWarehouseContext ? "warehouse" : "admin"}/orders/${row.original.id}`}
          >
            {row.original.orderNumber}
          </Link>
        </Button>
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
    // 3. Customer Name column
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
    // 4. Phone column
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
    // 5. Address column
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
    // 6. Price column
    {
      id: "totalPrice",
      accessorKey: "totalPrice",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Price" />
      ),
      cell: ({ row }) => {
        const productsTotal = row.getValue<number>("totalPrice")
        const deliveryFee = row.original.deliveryFeeAmount || 0
        const grandTotal = productsTotal + deliveryFee

        return (
          <div className="flex flex-col gap-0.5 whitespace-nowrap">
            <span className="font-medium text-green-600">
              {Math.round(grandTotal)} DH
            </span>
            <span className="text-xs text-muted-foreground">
              Items: {Math.round(productsTotal)} DH • Delivery: {Math.round(deliveryFee)} DH
            </span>
          </div>
        )
      },
      enableColumnFilter: false,
      enableSorting: true,
    },
    // 7. City column
    {
      id: "cityDelivery",
      accessorFn: (row) =>
        `${row.deliveryFee.city} (${formatPrice(row.deliveryFeeAmount)})`,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="City" />
      ),
      cell: ({ row }) => (
        <InlineCityCell order={row.original} />
      ),
      enableColumnFilter: true,
      enableSorting: true,
    },
    // 8. Order Items column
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
        <DataTableColumnHeader column={column} title="Items" />
      ),
      cell: ({ row }) => (
        <div className="whitespace-nowrap">
          {row.original.orderItems.map((item) => (
            <div key={item.id} className="text-sm">
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="font-medium underline decoration-dotted underline-offset-2">
                    ● {item.productVariantAssignment.product.name}
                  </span>
                </TooltipTrigger>
                <TooltipContent>
                  Seller price: {formatPrice(item.price)} • Qty: {item.quantity}
                </TooltipContent>
              </Tooltip>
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
    // 9. Note column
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
    // 10. Quantity column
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
          <span className="font-bold text-purple-600">{totalQuantity}</span>
        )
      },
      enableColumnFilter: false,
      enableSorting: true,
    },
    // 11. Status column
    {
      id: "status",
      accessorKey: "status",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Status" />
      ),
      cell: () => (
        <Badge
          variant="outline"
          className="bg-orange-100 text-orange-800 whitespace-nowrap"
        >
          Processing
        </Badge>
      ),
      enableColumnFilter: false,
      enableSorting: false,
    },
    // === HIDDEN COLUMNS BY DEFAULT (after status) ===
    // Seller column (hidden by default)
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
    // Warehouse column (hidden by default)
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
    // Payment Status column (hidden by default)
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
    // Actions column
    {
      id: "actions",
      cell: function Cell({ row }) {
        const [isUpdatePending, startUpdateTransition] = React.useTransition()

        // Sellers can only view, not edit processing orders
        if (isSellerContext) {
          return null
        }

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
                  href={
                    isSellerContext
                      ? `/dashboards/seller/orders/${row.original.id}`
                      : isWarehouseContext
                        ? `/dashboards/warehouse/orders/${row.original.id}`
                        : `/dashboards/admin/orders/${row.original.id}`
                  }
                >
                  View Details
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link
                  href={
                    isWarehouseContext
                      ? `/dashboards/warehouse/orders/${row.original.id}/edit`
                      : `/dashboards/admin/orders/${row.original.id}/edit`
                  }
                >
                  Edit Order
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>Quick Actions</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuItem
                    onClick={() => onEditPrices?.(row.original)}
                    disabled={isUpdatePending}
                  >
                    <DollarSign className="mr-2 h-4 w-4" />
                    Edit Product Prices
                  </DropdownMenuItem>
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

  // Filter columns based on context
  if (isWarehouseContext) {
    return columns.filter((col) => col.id !== "warehouseId")
  }

  if (isSellerContext) {
    return columns.filter((col) => col.id !== "seller" && col.id !== "select")
  }

  return columns
}
