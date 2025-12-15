"use client"

import { Banknote, Building2, Clock, CreditCard } from "lucide-react"

import type { PaymentMethodSummary } from "../_lib/types"

import { cn, formatCurrency } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

interface SalesByPaymentMethodCardProps {
  salesByPaymentMethod: PaymentMethodSummary[]
  totalSales: {
    count: number
    amount: number
  }
}

const paymentMethodConfig: Record<
  string,
  {
    label: string
    icon: typeof Banknote
    color: string
    bgColor: string
  }
> = {
  CASH: {
    label: "Cash",
    icon: Banknote,
    color: "text-green-600",
    bgColor: "bg-green-50",
  },
  CARD: {
    label: "Card",
    icon: CreditCard,
    color: "text-blue-600",
    bgColor: "bg-blue-50",
  },
  BANK_TRANSFER: {
    label: "Bank Transfer",
    icon: Building2,
    color: "text-purple-600",
    bgColor: "bg-purple-50",
  },
  LOAN: {
    label: "Loan",
    icon: Clock,
    color: "text-orange-600",
    bgColor: "bg-orange-50",
  },
}

// Default config for unknown payment methods
const defaultConfig = {
  label: "Other",
  icon: Banknote,
  color: "text-gray-600",
  bgColor: "bg-gray-50",
}

export function SalesByPaymentMethodCard({
  salesByPaymentMethod,
  totalSales,
}: SalesByPaymentMethodCardProps) {
  // Sort: CASH first, then by amount
  const sortedSales = [...salesByPaymentMethod].sort((a, b) => {
    if (a.paymentMethod === "CASH") return -1
    if (b.paymentMethod === "CASH") return 1
    return b.total - a.total
  })

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">Sales by Method</CardTitle>
        <Badge variant="secondary">{totalSales.count} sales</Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        {sortedSales.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            No sales today
          </p>
        ) : (
          <>
            {sortedSales.map((sale) => {
              const config =
                paymentMethodConfig[sale.paymentMethod] || defaultConfig
              const Icon = config.icon

              return (
                <div key={sale.paymentMethod} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className={cn("p-1.5 rounded-md", config.bgColor)}>
                        <Icon className={cn("h-4 w-4", config.color)} />
                      </div>
                      <div>
                        <span className="text-sm font-medium">
                          {config.label}
                        </span>
                        <span className="text-xs text-muted-foreground ml-2">
                          ({sale.count} sales)
                        </span>
                      </div>
                    </div>
                    <span className="font-medium">
                      {formatCurrency(sale.total)}
                    </span>
                  </div>

                  {/* Loan breakdown */}
                  {sale.paymentMethod === "LOAN" &&
                    (sale.paidCount !== undefined ||
                      sale.unpaidCount !== undefined) && (
                      <div className="ml-9 space-y-1 text-xs">
                        {sale.paidCount !== undefined && sale.paidCount > 0 && (
                          <div className="flex items-center justify-between text-green-600">
                            <span>└ Paid ({sale.paidCount})</span>
                            <span>{formatCurrency(sale.paidTotal || 0)}</span>
                          </div>
                        )}
                        {sale.unpaidCount !== undefined &&
                          sale.unpaidCount > 0 && (
                            <div className="flex items-center justify-between text-orange-600">
                              <span>└ Unpaid ({sale.unpaidCount})</span>
                              <span>
                                {formatCurrency(sale.unpaidTotal || 0)}
                              </span>
                            </div>
                          )}
                      </div>
                    )}
                </div>
              )
            })}

            {/* Total */}
            <div className="border-t pt-3">
              <div className="flex items-center justify-between">
                <span className="font-medium">Total</span>
                <span className="text-xl font-bold">
                  {formatCurrency(totalSales.amount)}
                </span>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
