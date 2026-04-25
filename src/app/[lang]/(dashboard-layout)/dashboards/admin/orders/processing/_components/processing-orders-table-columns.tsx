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
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { SplitGroupBadge } from "../../_components/split-group-badge"
import { CitySelector } from "../../new/_components/city-selector"
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header"
import {
  returnToConfirmed,
  updateOrder,
  updateOrderDeliveryCity,
} from "../../_lib/actions"

interface GetProcessingOrdersTableColumnsProps {
  statusCounts: Record<string, number>
  paymentStatusCounts: Record<string, number>
  warehouseOptions?: Array<{ id: number; name: string; city: string }>
  isWarehouseContext?: boolean
  isSellerContext?: boolean
  onEditPrices?: (order: OrderWithRelations) => void
  dictionary?: Record<string, any>
  setRowAction: React.Dispatch<
    React.SetStateAction<DataTableRowAction<OrderWithRelations> | null>
  >
}

function InlineCityCell({
  order,
  dictionary,
}: {
  order: OrderWithRelations
  dictionary?: Record<string, any>
}) {
  const router = useRouter()
  const [isEditing, setIsEditing] = React.useState(false)
  const originalCityName = order.destinationCityName ?? "Unknown city"

  const [selectedCity, setSelectedCity] = React.useState(
    order.destinationCityName ?? ""
  )
  const [isPending, startTransition] = React.useTransition()

  React.useEffect(() => {
    setSelectedCity(order.destinationCityName ?? "")
  }, [order.destinationCityName])

  const handleCitySelect = React.useCallback(
    (selection: { city: string; cityId: number }) => {
      setSelectedCity(selection.city)

      startTransition(async () => {
        const result = await updateOrderDeliveryCity({
          orderId: order.id,
          destinationCityId: selection.cityId,
        })

        if (result.error) {
          toast.error(result.error)
          return
        }

        toast.success(
          dictionary?.inlineCity?.updated ?? "Delivery city updated"
        )
        setIsEditing(false)
        router.refresh()
      })
    },
    [order.id, router, dictionary]
  )

  if (isEditing) {
    return (
      <div className="min-w-[220px]">
        <CitySelector
          warehouseId={order.fulfillmentWarehouseId}
          value={selectedCity}
          onSelect={handleCitySelect}
          disabled={isPending}
          placeholder={dictionary?.inlineCity?.selectCity ?? "Select city"}
          searchPlaceholder={
            dictionary?.inlineCity?.searchCities ?? "Search cities..."
          }
          noResultsText={
            dictionary?.inlineCity?.noCityFound ?? "No city found."
          }
        />
        <div className="mt-1 flex items-center gap-2">
          {isPending ? (
            <span className="inline-flex items-center text-xs text-muted-foreground">
              <Loader2 className="mr-1 size-3 animate-spin" />{" "}
              {dictionary?.inlineCity?.updating ?? "Updating..."}
            </span>
          ) : (
            <button
              type="button"
              className="text-xs text-muted-foreground underline"
              onClick={() => {
                setSelectedCity(order.destinationCityName ?? "")
                setIsEditing(false)
              }}
            >
              {dictionary?.inlineCity?.cancel ?? "Cancel"}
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
      title={dictionary?.inlineCity?.clickToEdit ?? "Click to edit city"}
    >
      {originalCityName}
    </button>
  )
}

export function getProcessingOrdersTableColumns({
  paymentStatusCounts,
  warehouseOptions = [],
  isWarehouseContext = false,
  isSellerContext = false,
  onEditPrices,
  dictionary,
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
          aria-label={dictionary?.columns?.selectAll ?? "Select all"}
          className="translate-y-0.5"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={dictionary?.columns?.selectRow ?? "Select row"}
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
        <DataTableColumnHeader
          column={column}
          title={dictionary?.columns?.date ?? "Date"}
        />
      ),
      cell: ({ cell }) => {
        const date = cell.getValue<Date>()
        const dateStr = formatDate(date, {
          month: "2-digit",
          day: "2-digit",
          year: "numeric",
        })
        const timeStr = new Date(date).toLocaleTimeString(
          dictionary?.locale ?? "en-US",
          {
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          }
        )
        return (
          <span className="whitespace-nowrap text-sm">
            {dateStr} {dictionary?.at ?? "at"} {timeStr}
          </span>
        )
      },
      meta: {
        label: dictionary?.columns?.date ?? "Date",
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
        <DataTableColumnHeader
          column={column}
          title={dictionary?.columns?.order ?? "Order"}
        />
      ),
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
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
          <SplitGroupBadge
            splitGroupId={row.original.splitGroupId}
            splitGroupTotal={row.original.splitGroup?._count.orders ?? 1}
            basePath={`/dashboards/${isSellerContext ? "seller" : isWarehouseContext ? "warehouse" : "admin"}/orders/processing`}
            tooltipText={dictionary?.splitGroup?.tooltip}
          />
        </div>
      ),
      meta: {
        label: dictionary?.columns?.search ?? "Search",
        placeholder:
          dictionary?.columns?.searchPlaceholder ??
          "Search by order, name, or phone...",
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
        <DataTableColumnHeader
          column={column}
          title={dictionary?.columns?.client ?? "Client"}
        />
      ),
      cell: ({ row }) => (
        <div className="flex items-center gap-2 whitespace-nowrap">
          <span className="text-sm">{row.original.customer.name}</span>
          {row.original.customer.isBlacklisted && (
            <Badge variant="destructive" className="text-xs">
              {dictionary?.columns?.blacklisted ?? "Blacklisted"}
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
        <DataTableColumnHeader
          column={column}
          title={dictionary?.columns?.phone ?? "Phone"}
        />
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
        <DataTableColumnHeader
          column={column}
          title={dictionary?.columns?.address ?? "Address"}
        />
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
        <DataTableColumnHeader
          column={column}
          title={dictionary?.columns?.price ?? "Price"}
        />
      ),
      cell: ({ row }) => {
        const grandTotal = row.getValue<number>("totalPrice")

        return (
          <div className="flex flex-col gap-0.5 whitespace-nowrap">
            <span className="font-medium text-green-600">
              {Math.round(grandTotal)} {dictionary?.columns?.currency ?? "DH"}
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
        `${row.destinationCityName ?? "Unknown city"} (${formatPrice(row.deliveryFeeAmount)})`,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={dictionary?.columns?.city ?? "City"}
        />
      ),
      cell: ({ row }) => (
        <InlineCityCell order={row.original} dictionary={dictionary} />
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
        <DataTableColumnHeader
          column={column}
          title={dictionary?.columns?.items ?? "Items"}
        />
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
                  {dictionary?.columns?.sellerPrice ?? "Seller price"}:{" "}
                  {formatPrice(item.price)} •{" "}
                  {dictionary?.columns?.qtyLabel ?? "Qty"}: {item.quantity}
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
        <DataTableColumnHeader
          column={column}
          title={dictionary?.columns?.note ?? "Note"}
        />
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
        <DataTableColumnHeader
          column={column}
          title={dictionary?.columns?.qty ?? "Qty"}
        />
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
        <DataTableColumnHeader
          column={column}
          title={dictionary?.columns?.status ?? "Status"}
        />
      ),
      cell: () => (
        <Badge
          variant="outline"
          className="bg-orange-100 text-orange-800 whitespace-nowrap"
        >
          {dictionary?.statusLabels?.PROCESSING ?? "Processing"}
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
        <DataTableColumnHeader
          column={column}
          title={dictionary?.columns?.seller ?? "Seller"}
        />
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
        <DataTableColumnHeader
          column={column}
          title={dictionary?.columns?.warehouse ?? "Warehouse"}
        />
      ),
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-sm">
          {row.original.fulfillmentWarehouse.name}
        </span>
      ),
      meta: {
        label: dictionary?.columns?.warehouse ?? "Warehouse",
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
        <DataTableColumnHeader
          column={column}
          title={dictionary?.columns?.payment ?? "Payment"}
        />
      ),
      cell: ({ row }) => {
        const paymentStatus = row.getValue<string>("paymentStatus")
        const paymentMethod = row.original.paymentMethod

        const statusConfig = {
          UNPAID: {
            color: "bg-red-100 text-red-800",
            label: dictionary?.paymentLabels?.UNPAID ?? "Unpaid",
          },
          PAID: {
            color: "bg-green-100 text-green-800",
            label: dictionary?.paymentLabels?.PAID ?? "Paid",
          },
          REFUNDED: {
            color: "bg-orange-100 text-orange-800",
            label: dictionary?.paymentLabels?.REFUNDED ?? "Refunded",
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
        label: dictionary?.columns?.paymentStatus ?? "Payment Status",
        variant: "multiSelect",
        options: Object.entries(paymentStatusCounts).map(([status]) => {
          const paymentLabelMap: Record<string, string> = {
            UNPAID: dictionary?.paymentLabels?.UNPAID ?? "Unpaid",
            PAID: dictionary?.paymentLabels?.PAID ?? "Paid",
            REFUNDED: dictionary?.paymentLabels?.REFUNDED ?? "Refunded",
          }
          return {
            label:
              paymentLabelMap[status.toUpperCase()] ??
              status.charAt(0).toUpperCase() + status.slice(1),
            value: status.toUpperCase(),
            icon: CreditCard,
          }
        }),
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
                aria-label={dictionary?.actions?.openMenu ?? "Open menu"}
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
                  {dictionary?.actions?.viewDetails ?? "View Details"}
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
                  {dictionary?.actions?.editOrder ?? "Edit Order"}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  {dictionary?.actions?.quickActions ?? "Quick Actions"}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuItem
                    onClick={() => onEditPrices?.(row.original)}
                    disabled={isUpdatePending}
                  >
                    <DollarSign className="mr-2 h-4 w-4" />
                    {dictionary?.actions?.editProductPrices ??
                      "Edit Product Prices"}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => {
                      startUpdateTransition(() => {
                        toast.promise(
                          returnToConfirmed({
                            ids: [row.original.id],
                          }),
                          {
                            loading:
                              dictionary?.toasts?.returningToConfirmed ??
                              "Returning to confirmed...",
                            success:
                              dictionary?.toasts?.returnedToConfirmed ??
                              "Order returned to confirmed",
                            error: (err) => getErrorMessage(err),
                          }
                        )
                      })
                    }}
                    disabled={isUpdatePending}
                  >
                    {dictionary?.actions?.returnToConfirmed ??
                      "Return to Confirmed"}
                  </DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  {dictionary?.actions?.paymentStatus ?? "Payment Status"}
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
                            loading:
                              dictionary?.toasts?.updating ?? "Updating...",
                            success:
                              dictionary?.toasts?.paymentStatusUpdated ??
                              "Payment status updated",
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
                      {dictionary?.paymentLabels?.UNPAID ?? "Unpaid"}
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem
                      value="PAID"
                      disabled={isUpdatePending}
                    >
                      {dictionary?.paymentLabels?.PAID ?? "Paid"}
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem
                      value="REFUNDED"
                      disabled={isUpdatePending}
                    >
                      {dictionary?.paymentLabels?.REFUNDED ?? "Refunded"}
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
