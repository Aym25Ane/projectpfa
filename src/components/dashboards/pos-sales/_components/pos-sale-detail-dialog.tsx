"use client"

import * as React from "react"
import {
  Banknote,
  CalendarIcon,
  CheckCircle,
  Clock,
  CreditCard,
  Package,
  Receipt,
  Undo2,
  User,
  Warehouse,
} from "lucide-react"

import type { POSSaleWithRelations } from "./pos-sales-table-columns"

import { formatDate, formatPrice } from "@/lib/format"

import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"

interface POSSaleDetailDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  sale: POSSaleWithRelations | null
}

// Status badge component
function SaleStatusBadge({ status }: { status: string }) {
  const config: Record<string, { color: string; label: string; icon: any }> = {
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
    icon: null,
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
  method: string
  paidAt: Date | null
}) {
  const config: Record<string, { color: string; label: string; icon: any }> = {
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

export function POSSaleDetailDialog({
  open,
  onOpenChange,
  sale,
}: POSSaleDetailDialogProps) {
  if (!sale) return null

  const totalQuantity = sale.items.reduce((sum, item) => sum + item.quantity, 0)

  // Helper to simplify variant name: "Color: noir • Size: M" -> "noir - M"
  const formatVariant = (variantName: string | null | undefined) => {
    if (!variantName) return null
    return variantName
      .replace(/Color:\s*/gi, "")
      .replace(/Size:\s*/gi, "")
      .replace(/\s*•\s*/g, " - ")
      .trim()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] flex flex-col">
        <DialogHeader className="flex-shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <Receipt className="size-5 text-primary" />
            Sale Details - {sale.saleNumber}
          </DialogTitle>
          <DialogDescription>
            Complete information about this POS sale transaction
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="flex-1 overflow-auto px-6 py-4">
          <div className="space-y-6">
            {/* Sale Info Grid */}
            <div className="grid grid-cols-2 gap-4">
              {/* Status & Payment */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Status</span>
                  <SaleStatusBadge status={sale.status} />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Payment</span>
                  <PaymentMethodBadge
                    method={sale.paymentMethod}
                    paidAt={sale.paidAt}
                  />
                </div>
              </div>

              {/* Date & Time */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground flex items-center gap-1">
                    <CalendarIcon className="h-3 w-3" />
                    Date
                  </span>
                  <span className="text-sm font-medium">
                    {formatDate(sale.createdAt)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    Time
                  </span>
                  <span className="text-sm font-medium">
                    {new Date(sale.createdAt).toLocaleTimeString("en-US", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              </div>
            </div>

            <Separator />

            {/* Customer & Cashier Info */}
            <div className="grid grid-cols-2 gap-4">
              {/* Customer */}
              <div className="rounded-lg border p-3 space-y-2">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <User className="h-4 w-4 text-muted-foreground" />
                  Customer
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium">
                    {sale.customer?.name ||
                      sale.customerName ||
                      "Walk-in Customer"}
                  </p>
                  {(sale.customer?.phone || sale.customerPhone) && (
                    <p className="text-xs text-muted-foreground font-mono">
                      {sale.customer?.phone || sale.customerPhone}
                    </p>
                  )}
                </div>
              </div>

              {/* Cashier & Warehouse */}
              <div className="rounded-lg border p-3 space-y-2">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Warehouse className="h-4 w-4 text-muted-foreground" />
                  Location
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium">{sale.warehouse.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Cashier: {sale.cashier.firstName} {sale.cashier.lastName}
                  </p>
                </div>
              </div>
            </div>

            <Separator />

            {/* Items Section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium flex items-center gap-2">
                  <Package className="h-4 w-4 text-muted-foreground" />
                  Items ({totalQuantity} total)
                </span>
              </div>

              <div className="rounded-lg border overflow-hidden">
                <div className="bg-muted/50 px-4 py-2 grid grid-cols-12 gap-2 text-xs font-medium text-muted-foreground">
                  <div className="col-span-5">Product</div>
                  <div className="col-span-3">Variant</div>
                  <div className="col-span-2 text-center">Qty</div>
                  <div className="col-span-2 text-right">Price</div>
                </div>
                <div className="divide-y">
                  {sale.items.map((item) => (
                    <div
                      key={item.id}
                      className="px-4 py-3 grid grid-cols-12 gap-2 items-center text-sm"
                    >
                      <div className="col-span-5 font-medium">
                        {item.productName}
                      </div>
                      <div className="col-span-3 text-muted-foreground">
                        {formatVariant(item.variantName) || "-"}
                      </div>
                      <div className="col-span-2 text-center">
                        <Badge variant="secondary" className="font-mono">
                          {item.quantity}
                        </Badge>
                      </div>
                      <div className="col-span-2 text-right font-medium">
                        {formatPrice(Number(item.totalPrice))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <Separator />

            {/* Pricing Summary */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span>{formatPrice(Number(sale.subtotal))}</span>
              </div>

              {Number(sale.discountAmount) > 0 && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">
                    Discount
                    {sale.discountReason && (
                      <span className="text-xs ml-1">
                        ({sale.discountReason})
                      </span>
                    )}
                  </span>
                  <span className="text-orange-600">
                    -{formatPrice(Number(sale.discountAmount))}
                  </span>
                </div>
              )}

              {Number(sale.loyaltyDiscount) > 0 && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">
                    Loyalty Discount ({sale.loyaltyPointsUsed} pts)
                  </span>
                  <span className="text-orange-600">
                    -{formatPrice(Number(sale.loyaltyDiscount))}
                  </span>
                </div>
              )}

              <Separator />

              <div className="flex items-center justify-between">
                <span className="font-semibold">Total</span>
                <span className="text-lg font-bold text-green-600">
                  {formatPrice(Number(sale.totalAmount))}
                </span>
              </div>

              {sale.loyaltyPointsEarned > 0 && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">
                    Loyalty Points Earned
                  </span>
                  <span className="text-green-600">
                    +{sale.loyaltyPointsEarned} pts
                  </span>
                </div>
              )}
            </div>

            {/* Notes */}
            {sale.notes && (
              <>
                <Separator />
                <div className="space-y-2">
                  <span className="text-sm font-medium">Notes</span>
                  <p className="text-sm text-muted-foreground bg-muted/50 rounded-lg p-3">
                    {sale.notes}
                  </p>
                </div>
              </>
            )}

            {/* Return Info */}
            {sale.status === "RETURNED" && sale.returnedAt && (
              <>
                <Separator />
                <div className="rounded-lg bg-red-50 dark:bg-red-950/20 p-3 space-y-2">
                  <span className="text-sm font-medium text-red-800 dark:text-red-200">
                    Return Information
                  </span>
                  <div className="text-sm text-red-700 dark:text-red-300 space-y-1">
                    <p>Returned on: {formatDate(sale.returnedAt)}</p>
                    {sale.returnReason && <p>Reason: {sale.returnReason}</p>}
                  </div>
                </div>
              </>
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}
