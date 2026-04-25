"use client"

import * as React from "react"
import Link from "next/link"
import { updateSellerOrderStatusWithRisk } from "@/app/[lang]/(dashboard-layout)/dashboards/seller/orders/_lib/actions"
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
import { SplitGroupBadge } from "../../_components/split-group-badge"
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header"
import { updateOrder } from "../../_lib/actions"

interface GetNewOrdersTableColumnsProps {
  statusCounts: Record<string, number>
  paymentStatusCounts: Record<string, number>
  warehouseOptions?: Array<{ id: number; name: string; city: string }>
  isWarehouseContext?: boolean
  isSellerContext?: boolean
  dictionary?: Record<string, any>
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
  dictionary,
  setRowAction,
}: GetNewOrdersTableColumnsProps): ColumnDef<OrderWithRelations>[] {
  // Filter status counts to only show NOT_CONFIRMED and CONFIRMED
  // Note: statusCounts keys are lowercase from the query
  const filteredStatusCounts = Object.fromEntries(
    Object.entries(statusCounts).filter(([status]) =>
      ["not_confirmed", "force_confirmed", "confirmed"].includes(
        status.toLowerCase()
      )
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
    // 1. Date & Time column (single line)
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
            basePath={`/dashboards/${isSellerContext ? "seller" : isWarehouseContext ? "warehouse" : "admin"}/orders/new-orders`}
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
      cell: ({ row }) => (
        <span className="whitespace-nowrap font-medium text-green-600">
          {Math.round(row.getValue<number>("totalPrice"))}{" "}
          {dictionary?.columns?.currency ?? "DH"}
        </span>
      ),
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
        <span className="whitespace-nowrap text-sm">
          {row.original.destinationCityName ?? "Unknown city"}
        </span>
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
      cell: ({ row }) => {
        const status = row.getValue<string>("status")
        const statusConfig: Record<string, { color: string; label: string }> = {
          NOT_CONFIRMED: {
            color: "bg-yellow-100 text-yellow-800",
            label: dictionary?.statusLabels?.NOT_CONFIRMED ?? "Not Confirmed",
          },
          FORCE_CONFIRMED: {
            color: "bg-amber-100 text-amber-800",
            label:
              dictionary?.statusLabels?.FORCE_CONFIRMED ?? "Force Confirmed",
          },
          CONFIRMED: {
            color: "bg-blue-100 text-blue-800",
            label: dictionary?.statusLabels?.CONFIRMED ?? "Confirmed",
          },
        }
        const config = statusConfig[status] || {
          color: "bg-gray-100 text-gray-800",
          label: status,
        }
        return (
          <Badge
            variant="outline"
            className={`${config.color} whitespace-nowrap`}
          >
            {config.label}
          </Badge>
        )
      },
      meta: {
        label: dictionary?.columns?.status ?? "Status",
        variant: "multiSelect",
        options: Object.entries(filteredStatusCounts).map(([status, count]) => {
          const statusLabelMap: Record<string, string> = {
            NOT_CONFIRMED:
              dictionary?.statusLabels?.NOT_CONFIRMED ?? "Not Confirmed",
            FORCE_CONFIRMED:
              dictionary?.statusLabels?.FORCE_CONFIRMED ?? "Force Confirmed",
            CONFIRMED: dictionary?.statusLabels?.CONFIRMED ?? "Confirmed",
          }
          return {
            label:
              statusLabelMap[status.toUpperCase()] ??
              status.charAt(0).toUpperCase() +
                status.slice(1).toLowerCase().replace(/_/g, " "),
            value: status.toUpperCase(),
            count,
            icon: Filter,
          }
        }),
        icon: Filter,
      },
      enableColumnFilter: true,
      enableSorting: true,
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
        const status = row.original.status as string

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
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem asChild>
                <Link
                  href={`/dashboards/${isSellerContext ? "seller" : isWarehouseContext ? "warehouse" : "admin"}/orders/${row.original.id}/edit`}
                >
                  {dictionary?.actions?.editOrder ?? "Edit Order"}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  {dictionary?.actions?.quickActions ?? "Quick Actions"}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  {(status === "NOT_CONFIRMED" ||
                    (status === "FORCE_CONFIRMED" && !isSellerContext)) && (
                    <DropdownMenuItem
                      onClick={() => {
                        startUpdateTransition(() => {
                          const runUpdate = async () => {
                            toast.loading(
                              dictionary?.toasts?.confirming ??
                                "Confirming order..."
                            )

                            const response = isSellerContext
                              ? await updateSellerOrderStatusWithRisk({
                                  id: row.original.id,
                                  status: "CONFIRMED",
                                })
                              : await updateOrder({
                                  id: row.original.id,
                                  status: "CONFIRMED",
                                })

                            toast.dismiss()

                            if (response.error) {
                              toast.error(response.error)
                              return
                            }

                            const forceResult = response.data as
                              | { status?: string }
                              | null
                              | undefined

                            if (forceResult?.status === "FORCE_CONFIRMED") {
                              toast.warning(
                                dictionary?.toasts?.forceConfirmedBlocked ??
                                  "Order remains Force Confirmed by policy"
                              )
                              return
                            }

                            toast.success(
                              dictionary?.toasts?.confirmed ?? "Order confirmed"
                            )
                          }

                          void runUpdate()
                        })
                      }}
                      disabled={isUpdatePending}
                    >
                      {dictionary?.actions?.confirmOrder ?? "Confirm Order"}
                    </DropdownMenuItem>
                  )}
                  {status === "FORCE_CONFIRMED" && isSellerContext && (
                    <DropdownMenuItem
                      onClick={() => {
                        startUpdateTransition(() => {
                          const runUpdate = async () => {
                            toast.loading(
                              dictionary?.toasts?.returning ??
                                "Returning to not confirmed..."
                            )

                            const response =
                              await updateSellerOrderStatusWithRisk({
                                id: row.original.id,
                                status: "NOT_CONFIRMED",
                              })

                            toast.dismiss()

                            if (response.error) {
                              toast.error(response.error)
                              return
                            }

                            toast.success(
                              dictionary?.toasts?.returned ??
                                "Order returned to not confirmed"
                            )
                          }

                          void runUpdate()
                        })
                      }}
                      disabled={isUpdatePending}
                    >
                      {dictionary?.actions?.markAsPending ??
                        "Mark as Not Confirmed"}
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
                              loading:
                                dictionary?.toasts?.sendingToProcessing ??
                                "Sending to processing...",
                              success:
                                dictionary?.toasts?.sentToProcessing ??
                                "Order sent to processing",
                              error: (err) => getErrorMessage(err),
                            }
                          )
                        })
                      }}
                      disabled={isUpdatePending}
                    >
                      {dictionary?.actions?.sendToProcessing ??
                        "Send to Processing"}
                    </DropdownMenuItem>
                  )}
                  {status === "CONFIRMED" && (
                    <DropdownMenuItem
                      onClick={() => {
                        startUpdateTransition(() => {
                          toast.promise(
                            updateOrder({
                              id: row.original.id,
                              status: "NOT_CONFIRMED",
                            }),
                            {
                              loading:
                                dictionary?.toasts?.returning ??
                                "Returning to not confirmed...",
                              success:
                                dictionary?.toasts?.returned ??
                                "Order returned to not confirmed",
                              error: (err) => getErrorMessage(err),
                            }
                          )
                        })
                      }}
                      disabled={isUpdatePending}
                    >
                      {dictionary?.actions?.returnToNotConfirmed ??
                        "Return to Not Confirmed"}
                    </DropdownMenuItem>
                  )}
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
                              dictionary?.toasts?.paymentUpdated ??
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
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() => setRowAction({ row, variant: "delete" })}
              >
                {dictionary?.actions?.delete ?? "Delete"}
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
