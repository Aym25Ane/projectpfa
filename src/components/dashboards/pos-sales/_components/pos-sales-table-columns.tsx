"use client"

import * as React from "react"
import { toast } from "sonner"
import {
  Banknote,
  CalendarIcon,
  CheckCircle,
  Clock,
  CreditCard,
  Ellipsis,
  Eye,
  Printer,
  Undo2,
  User,
  Warehouse,
} from "lucide-react"

import type {
  Customer,
  POSPaymentMethod,
  POSSale,
  POSSaleItem,
  POSSaleStatus,
  User as PrismaUser,
  Warehouse as PrismaWarehouse,
} from "@prisma/client"
import type { ColumnDef } from "@tanstack/react-table"
import type { POSPrintableSale } from "../_lib/print-utils"

import { formatDate, formatPrice } from "@/lib/format"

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
import { markLoanAsPaid } from "../_lib/actions"
import { printOrderReceipt } from "../_lib/print-utils"

// Type for POS sale with relations
export type POSSaleWithRelations = POSSale &
  POSPrintableSale & {
    customer: Pick<Customer, "id" | "name" | "phone"> | null
    cashier: Pick<PrismaUser, "id" | "firstName" | "lastName" | "email">
    warehouse: Pick<PrismaWarehouse, "id" | "name" | "city">
    items: Pick<
      POSSaleItem,
      | "id"
      | "productName"
      | "variantName"
      | "sku"
      | "quantity"
      | "unitPrice"
      | "totalPrice"
    >[]
    _count: {
      items: number
    }
  }

// Extended row action type for POS sales
export interface POSSaleRowAction {
  row: {
    original: POSSaleWithRelations
    toggleSelected: (value?: boolean) => void
  }
  variant: "update" | "delete" | "return" | "view"
}

interface GetPOSSalesTableColumnsProps {
  statusCounts: Record<string, number>
  paymentMethodCounts: Record<string, number>
  warehouseCounts: Array<{
    id: number
    name: string
    city: string
    count: number
  }>
  setRowAction: React.Dispatch<React.SetStateAction<POSSaleRowAction | null>>
  labels: {
    ariaSelectAll: string
    ariaSelectRow: string
    saleNumber: string
    customer: string
    searchCustomerPlaceholder: string
    walkIn: string
    walkInCustomer: string
    items: string
    cashier: string
    total: string
    payment: string
    paymentMethod: string
    status: string
    loyalty: string
    date: string
    notes: string
    pointsSuffix: string
    openMenu: string
    actions: {
      details: string
      print: string
      markPaid: string
      returnSale: string
      delete: string
    }
    statusLabels: {
      completed: string
      returned: string
    }
    paymentLabels: {
      cash: string
      card: string
      bankTransfer: string
      mobilePayment: string
      loan: string
      loanPaid: string
      loanUnpaid: string
    }
    toasts: {
      printWindowError: string
      loanMarkedPaid: string
      markLoanPaidError: string
    }
  }
  locale: string
}

// Status badge component
function SaleStatusBadge({
  status,
  labels,
}: {
  status: POSSaleStatus
  labels: { completed: string; returned: string }
}) {
  const config = {
    COMPLETED: {
      color: "bg-green-100 text-green-800 border-green-200",
      label: labels.completed,
      icon: CheckCircle,
    },
    RETURNED: {
      color: "bg-red-100 text-red-800 border-red-200",
      label: labels.returned,
      icon: Undo2,
    },
  }

  const statusConfig = config[status] || {
    color: "bg-gray-100 text-gray-800",
    label: status,
  }
  const Icon = statusConfig.icon

  return (
    <Badge variant="outline" className={`${statusConfig.color} gap-1`}>
      {Icon && <Icon className="h-3 w-3" />}
      {statusConfig.label}
    </Badge>
  )
}

// Payment method badge component
function PaymentMethodBadge({
  method,
  paidAt,
  labels,
}: {
  method: POSPaymentMethod
  paidAt: Date | null
  labels: {
    cash: string
    card: string
    bankTransfer: string
    mobilePayment: string
    loanPaid: string
    loanUnpaid: string
  }
}) {
  const config: Record<
    POSPaymentMethod,
    { color: string; label: string; icon: any }
  > = {
    CASH: {
      color: "bg-green-100 text-green-800 border-green-200",
      label: labels.cash,
      icon: Banknote,
    },
    CARD: {
      color: "bg-blue-100 text-blue-800 border-blue-200",
      label: labels.card,
      icon: CreditCard,
    },
    BANK_TRANSFER: {
      color: "bg-purple-100 text-purple-800 border-purple-200",
      label: labels.bankTransfer,
      icon: CreditCard,
    },
    MOBILE_PAYMENT: {
      color: "bg-indigo-100 text-indigo-800 border-indigo-200",
      label: labels.mobilePayment,
      icon: CreditCard,
    },
    LOAN: {
      color: paidAt
        ? "bg-green-100 text-green-800 border-green-200"
        : "bg-yellow-100 text-yellow-800 border-yellow-200",
      label: paidAt ? labels.loanPaid : labels.loanUnpaid,
      icon: paidAt ? CheckCircle : Clock,
    },
  }

  const methodConfig = config[method] || {
    color: "bg-gray-100 text-gray-800",
    label: method,
    icon: CreditCard,
  }
  const Icon = methodConfig.icon

  return (
    <Badge variant="outline" className={`${methodConfig.color} gap-1`}>
      {Icon && <Icon className="h-3 w-3" />}
      {methodConfig.label}
    </Badge>
  )
}

export function getPOSSalesTableColumns({
  statusCounts,
  paymentMethodCounts,
  warehouseCounts,
  setRowAction,
  labels,
  locale,
}: GetPOSSalesTableColumnsProps): ColumnDef<POSSaleWithRelations>[] {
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
          aria-label={labels.ariaSelectAll}
          className="translate-y-0.5"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={labels.ariaSelectRow}
          className="translate-y-0.5"
        />
      ),
      enableSorting: false,
      enableHiding: false,
      size: 40,
    },
    // Sale Number column
    {
      accessorKey: "saleNumber",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={labels.saleNumber} />
      ),
      cell: ({ row }) => {
        const saleNumber = row.original.saleNumber
        return (
          <span className="font-mono font-medium text-primary">
            {saleNumber}
          </span>
        )
      },
      enableSorting: true,
      enableHiding: false,
    },
    // Customer column
    {
      id: "customerName",
      accessorFn: (row) =>
        row.customer?.name || row.customerName || labels.walkIn,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={labels.customer} />
      ),
      cell: ({ row }) => {
        const { customer, customerName, customerPhone } = row.original
        const name = customer?.name || customerName || labels.walkInCustomer
        const phone = customer?.phone || customerPhone
        return (
          <div className="flex flex-col gap-0.5">
            <span className="font-medium">{name}</span>
            {phone && (
              <span className="text-xs text-muted-foreground font-mono">
                {phone}
              </span>
            )}
          </div>
        )
      },
      meta: {
        label: labels.customer,
        placeholder: labels.searchCustomerPlaceholder,
        variant: "text",
        icon: User,
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    // Items column
    {
      id: "items",
      accessorFn: (row) =>
        row.items
          .map((item) => `${item.productName} (${item.quantity})`)
          .join(", "),
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={labels.items} />
      ),
      cell: ({ row }) => {
        const items = row.original.items

        // Helper to simplify variant name: "Color: noir • Size: M" -> "noir - M"
        const formatVariant = (variantName: string | null | undefined) => {
          if (!variantName) return null
          // Remove "Color: " and "Size: " prefixes, replace " • " with " - "
          return variantName
            .replace(/Color:\s*/gi, "")
            .replace(/Size:\s*/gi, "")
            .replace(/\s*•\s*/g, " - ")
            .trim()
        }

        return (
          <div className="min-w-[180px] max-w-[280px]">
            {items.map((item) => {
              const variant = formatVariant(item.variantName)
              return (
                <div
                  key={item.id}
                  className="flex items-center gap-1 text-xs whitespace-nowrap overflow-hidden"
                >
                  <span className="text-muted-foreground flex-shrink-0">•</span>
                  <span className="font-medium truncate">
                    {item.productName}
                  </span>
                  <span className="text-muted-foreground flex-shrink-0">
                    ({item.quantity}
                    {variant && ` / ${variant}`})
                  </span>
                </div>
              )
            })}
          </div>
        )
      },
      enableColumnFilter: false,
      enableSorting: false,
    },
    // Cashier column
    {
      id: "cashierName",
      accessorFn: (row) => `${row.cashier.firstName} ${row.cashier.lastName}`,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={labels.cashier} />
      ),
      cell: ({ row }) => {
        const { cashier } = row.original
        return (
          <div className="flex flex-col gap-0.5">
            <span className="font-medium">
              {cashier.firstName} {cashier.lastName}
            </span>
          </div>
        )
      },
      enableColumnFilter: false,
      enableSorting: true,
    },
    // Warehouse column
    {
      id: "warehouseId",
      accessorFn: (row) => row.warehouse.name,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Warehouse" />
      ),
      cell: ({ row }) => {
        const { warehouse } = row.original
        return (
          <div className="flex flex-col gap-0.5">
            <span className="font-medium">{warehouse.name}</span>
            <span className="text-xs text-muted-foreground">
              {warehouse.city}
            </span>
          </div>
        )
      },
      meta: {
        label: "Warehouse",
        variant: "multiSelect",
        options: warehouseCounts.map((warehouse) => ({
          label: `${warehouse.name} (${warehouse.city})`,
          value: warehouse.id.toString(),
          count: warehouse.count,
          icon: Warehouse,
        })),
        icon: Warehouse,
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    // Total Amount column
    {
      id: "totalAmount",
      accessorKey: "totalAmount",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={labels.total} />
      ),
      cell: ({ row }) => {
        const { subtotal, discountAmount, loyaltyDiscount, totalAmount } =
          row.original
        const hasDiscount = discountAmount > 0 || loyaltyDiscount > 0
        return (
          <div className="flex flex-col gap-0.5">
            <span className="font-semibold text-green-600">
              {formatPrice(totalAmount)}
            </span>
            {hasDiscount && (
              <span className="text-xs text-muted-foreground line-through">
                {formatPrice(subtotal)}
              </span>
            )}
          </div>
        )
      },
      enableColumnFilter: false,
      enableSorting: true,
    },
    // Payment Method column
    {
      id: "paymentMethod",
      accessorKey: "paymentMethod",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={labels.payment} />
      ),
      cell: ({ row }) => {
        const { paymentMethod, paidAt } = row.original
        return (
          <PaymentMethodBadge
            method={paymentMethod}
            paidAt={paidAt}
            labels={labels.paymentLabels}
          />
        )
      },
      meta: {
        label: labels.paymentMethod,
        variant: "multiSelect",
        options: [
          {
            label: labels.paymentLabels.cash,
            value: "CASH",
            count: paymentMethodCounts["CASH"] || 0,
            icon: Banknote,
          },
          {
            label: labels.paymentLabels.card,
            value: "CARD",
            count: paymentMethodCounts["CARD"] || 0,
            icon: CreditCard,
          },
          {
            label: labels.paymentLabels.bankTransfer,
            value: "BANK_TRANSFER",
            count: paymentMethodCounts["BANK_TRANSFER"] || 0,
            icon: CreditCard,
          },
          {
            label: labels.paymentLabels.mobilePayment,
            value: "MOBILE_PAYMENT",
            count: paymentMethodCounts["MOBILE_PAYMENT"] || 0,
            icon: CreditCard,
          },
          {
            label: labels.paymentLabels.loan,
            value: "LOAN",
            count: paymentMethodCounts["LOAN"] || 0,
            icon: Clock,
          },
        ],
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    // Status column
    {
      id: "status",
      accessorKey: "status",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={labels.status} />
      ),
      cell: ({ row }) => {
        const status = row.getValue<POSSaleStatus>("status")
        return <SaleStatusBadge status={status} labels={labels.statusLabels} />
      },
      meta: {
        label: labels.status,
        variant: "multiSelect",
        options: [
          {
            label: labels.statusLabels.completed,
            value: "COMPLETED",
            count: statusCounts["COMPLETED"] || 0,
            icon: CheckCircle,
          },
          {
            label: labels.statusLabels.returned,
            value: "RETURNED",
            count: statusCounts["RETURNED"] || 0,
            icon: Undo2,
          },
        ],
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    // Loyalty Points column
    {
      id: "loyaltyPoints",
      accessorFn: (row) => row.loyaltyPointsEarned,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={labels.loyalty} />
      ),
      cell: ({ row }) => {
        const { loyaltyPointsEarned, loyaltyPointsUsed, customer } =
          row.original
        // Walk-in customers (no customer.id) should not show loyalty points
        const isWalkIn = !customer?.id
        if (
          isWalkIn ||
          (loyaltyPointsEarned === 0 && loyaltyPointsUsed === 0)
        ) {
          return <span className="text-muted-foreground">-</span>
        }
        return (
          <div className="flex flex-col gap-0.5 text-xs">
            {loyaltyPointsEarned > 0 && (
              <span className="text-green-600">
                +{loyaltyPointsEarned} {labels.pointsSuffix}
              </span>
            )}
            {loyaltyPointsUsed > 0 && (
              <span className="text-orange-600">
                -{loyaltyPointsUsed} {labels.pointsSuffix}
              </span>
            )}
          </div>
        )
      },
      enableColumnFilter: false,
      enableSorting: true,
    },
    // Created At column
    {
      id: "createdAt",
      accessorKey: "createdAt",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={labels.date} />
      ),
      cell: ({ row }) => {
        const date = row.getValue<Date>("createdAt")
        return (
          <div className="flex flex-col gap-0.5">
            <span className="text-sm">{formatDate(date)}</span>
            <span className="text-xs text-muted-foreground">
              {new Date(date).toLocaleTimeString(locale, {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>
        )
      },
      meta: {
        label: labels.date,
        variant: "dateRange",
        icon: CalendarIcon,
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    // Notes column
    {
      id: "notes",
      accessorKey: "notes",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={labels.notes} />
      ),
      cell: ({ row }) => {
        const notes = row.original.notes
        if (!notes) return <span className="text-muted-foreground">-</span>
        return (
          <span className="text-sm text-muted-foreground italic max-w-32 truncate block">
            {notes}
          </span>
        )
      },
      enableColumnFilter: false,
      enableSorting: false,
    },
    // Actions column
    {
      id: "actions",
      cell: ({ row }) => {
        const sale = row.original
        const isLoan = sale.paymentMethod === "LOAN"
        const isUnpaidLoan = isLoan && !sale.paidAt
        const canReturn = sale.status === "COMPLETED"

        const handlePrint = () => {
          const printerWidth =
            (localStorage.getItem("thermal-printer-width") as
              | "58mm"
              | "80mm") || "80mm"
          const success = printOrderReceipt(sale, printerWidth)
          if (!success) {
            toast.error(labels.toasts.printWindowError)
          }
        }

        return (
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button
                aria-label={labels.openMenu}
                variant="ghost"
                className="flex size-8 p-0 data-[state=open]:bg-muted"
              >
                <Ellipsis className="size-4" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              {/* See Details */}
              <DropdownMenuItem
                onSelect={(e) => {
                  e.preventDefault()
                  setTimeout(() => {
                    setRowAction({ row, variant: "view" })
                  }, 0)
                }}
              >
                <Eye className="mr-2 h-4 w-4 text-primary" />
                {labels.actions.details}
              </DropdownMenuItem>

              <DropdownMenuSeparator />

              {/* Print receipt */}
              <DropdownMenuItem onSelect={handlePrint}>
                <Printer className="mr-2 h-4 w-4 text-blue-600" />
                {labels.actions.print}
              </DropdownMenuItem>

              <DropdownMenuSeparator />

              {/* Mark loan as paid */}
              {isUnpaidLoan && (
                <DropdownMenuItem
                  onSelect={async (e) => {
                    e.preventDefault()
                    const result = await markLoanAsPaid(sale.id)
                    if (result.success) {
                      toast.success(labels.toasts.loanMarkedPaid)
                    } else {
                      toast.error(
                        result.error || labels.toasts.markLoanPaidError
                      )
                    }
                  }}
                >
                  <CheckCircle className="mr-2 h-4 w-4 text-green-600" />
                  {labels.actions.markPaid}
                </DropdownMenuItem>
              )}

              {/* Return sale */}
              {canReturn && (
                <DropdownMenuItem
                  onSelect={(e) => {
                    e.preventDefault()
                    // Use setTimeout to ensure dropdown closes before opening dialog
                    setTimeout(() => {
                      setRowAction({ row, variant: "return" as const })
                    }, 0)
                  }}
                >
                  <Undo2 className="mr-2 h-4 w-4 text-orange-600" />
                  {labels.actions.returnSale}
                </DropdownMenuItem>
              )}

              {(isUnpaidLoan || canReturn) && <DropdownMenuSeparator />}

              {/* Delete */}
              <DropdownMenuItem
                onSelect={(e) => {
                  e.preventDefault()
                  // Use setTimeout to ensure dropdown closes before opening dialog
                  setTimeout(() => {
                    setRowAction({ row, variant: "delete" })
                  }, 0)
                }}
                className="text-destructive focus:text-destructive"
              >
                {labels.actions.delete}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
      size: 40,
    },
  ]
}
