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
  setRowAction: React.Dispatch<React.SetStateAction<POSSaleRowAction | null>>
}

// Status badge component
function SaleStatusBadge({ status }: { status: POSSaleStatus }) {
  const config = {
    COMPLETED: {
      color: "bg-green-100 text-green-800 border-green-200",
      label: "Completed",
      icon: CheckCircle,
    },
    RETURNED: {
      color: "bg-red-100 text-red-800 border-red-200",
      label: "Returned",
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
}: {
  method: POSPaymentMethod
  paidAt: Date | null
}) {
  const config: Record<
    POSPaymentMethod,
    { color: string; label: string; icon: any }
  > = {
    CASH: {
      color: "bg-green-100 text-green-800 border-green-200",
      label: "Cash",
      icon: Banknote,
    },
    CARD: {
      color: "bg-blue-100 text-blue-800 border-blue-200",
      label: "Card",
      icon: CreditCard,
    },
    BANK_TRANSFER: {
      color: "bg-purple-100 text-purple-800 border-purple-200",
      label: "Bank Transfer",
      icon: CreditCard,
    },
    MOBILE_PAYMENT: {
      color: "bg-indigo-100 text-indigo-800 border-indigo-200",
      label: "Mobile",
      icon: CreditCard,
    },
    LOAN: {
      color: paidAt
        ? "bg-green-100 text-green-800 border-green-200"
        : "bg-yellow-100 text-yellow-800 border-yellow-200",
      label: paidAt ? "Loan (Paid)" : "Loan (Unpaid)",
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
  setRowAction,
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
    // Sale Number column
    {
      accessorKey: "saleNumber",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Sale #" />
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
      accessorFn: (row) => row.customer?.name || row.customerName || "Walk-in",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Customer" />
      ),
      cell: ({ row }) => {
        const { customer, customerName, customerPhone } = row.original
        const name = customer?.name || customerName || "Walk-in Customer"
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
        label: "Customer",
        placeholder: "Search customer...",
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
        <DataTableColumnHeader column={column} title="Items" />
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
        <DataTableColumnHeader column={column} title="Cashier" />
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
    // Total Amount column
    {
      id: "totalAmount",
      accessorKey: "totalAmount",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Total" />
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
        <DataTableColumnHeader column={column} title="Payment" />
      ),
      cell: ({ row }) => {
        const { paymentMethod, paidAt } = row.original
        return <PaymentMethodBadge method={paymentMethod} paidAt={paidAt} />
      },
      meta: {
        label: "Payment Method",
        variant: "multiSelect",
        options: [
          {
            label: "Cash",
            value: "CASH",
            count: paymentMethodCounts["CASH"] || 0,
            icon: Banknote,
          },
          {
            label: "Card",
            value: "CARD",
            count: paymentMethodCounts["CARD"] || 0,
            icon: CreditCard,
          },
          {
            label: "Bank Transfer",
            value: "BANK_TRANSFER",
            count: paymentMethodCounts["BANK_TRANSFER"] || 0,
            icon: CreditCard,
          },
          {
            label: "Mobile Payment",
            value: "MOBILE_PAYMENT",
            count: paymentMethodCounts["MOBILE_PAYMENT"] || 0,
            icon: CreditCard,
          },
          {
            label: "Loan",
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
        <DataTableColumnHeader column={column} title="Status" />
      ),
      cell: ({ row }) => {
        const status = row.getValue<POSSaleStatus>("status")
        return <SaleStatusBadge status={status} />
      },
      meta: {
        label: "Status",
        variant: "multiSelect",
        options: [
          {
            label: "Completed",
            value: "COMPLETED",
            count: statusCounts["COMPLETED"] || 0,
            icon: CheckCircle,
          },
          {
            label: "Returned",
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
        <DataTableColumnHeader column={column} title="Loyalty" />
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
              <span className="text-green-600">+{loyaltyPointsEarned} pts</span>
            )}
            {loyaltyPointsUsed > 0 && (
              <span className="text-orange-600">-{loyaltyPointsUsed} pts</span>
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
        <DataTableColumnHeader column={column} title="Date" />
      ),
      cell: ({ row }) => {
        const date = row.getValue<Date>("createdAt")
        return (
          <div className="flex flex-col gap-0.5">
            <span className="text-sm">{formatDate(date)}</span>
            <span className="text-xs text-muted-foreground">
              {new Date(date).toLocaleTimeString("en-US", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>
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
    // Notes column
    {
      id: "notes",
      accessorKey: "notes",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Notes" />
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
            toast.error("Impossible d'ouvrir la fenêtre d'impression")
          }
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
                See Details
              </DropdownMenuItem>

              <DropdownMenuSeparator />

              {/* Print receipt */}
              <DropdownMenuItem onSelect={handlePrint}>
                <Printer className="mr-2 h-4 w-4 text-blue-600" />
                Imprimer
              </DropdownMenuItem>

              <DropdownMenuSeparator />

              {/* Mark loan as paid */}
              {isUnpaidLoan && (
                <DropdownMenuItem
                  onSelect={async (e) => {
                    e.preventDefault()
                    const result = await markLoanAsPaid(sale.id)
                    if (result.success) {
                      toast.success("Loan marked as paid")
                    } else {
                      toast.error(result.error || "Failed to mark loan as paid")
                    }
                  }}
                >
                  <CheckCircle className="mr-2 h-4 w-4 text-green-600" />
                  Mark Paid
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
                  Return Sale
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
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
      size: 40,
    },
  ]
}
