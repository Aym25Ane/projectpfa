"use client"

import { Building2, CreditCard, Landmark } from "lucide-react"

import { cn, formatCurrency } from "@/lib/utils"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

interface BankSummaryCardProps {
  cardTotal: number
  bankTransferTotal: number
  paidLoansTotal: number
  totalToBank: number
}

export function BankSummaryCard({
  cardTotal,
  bankTransferTotal,
  paidLoansTotal,
  totalToBank,
}: BankSummaryCardProps) {
  const items = [
    {
      label: "Card Payments",
      value: cardTotal,
      icon: CreditCard,
      color: "text-blue-600",
      bgColor: "bg-blue-50",
    },
    {
      label: "Bank Transfers",
      value: bankTransferTotal,
      icon: Building2,
      color: "text-purple-600",
      bgColor: "bg-purple-50",
    },
  ]

  // Only show paid loans if there are any
  if (paidLoansTotal > 0) {
    items.push({
      label: "Paid Loans",
      value: paidLoansTotal,
      icon: Landmark,
      color: "text-green-600",
      bgColor: "bg-green-50",
    })
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">
          To Bank (View Only)
        </CardTitle>
        <Building2 className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent className="space-y-3">
        {items.map((item) => {
          const Icon = item.icon
          return (
            <div
              key={item.label}
              className="flex items-center justify-between text-sm"
            >
              <div className="flex items-center gap-2">
                <div className={cn("p-1.5 rounded-md", item.bgColor)}>
                  <Icon className={cn("h-3 w-3", item.color)} />
                </div>
                <span className="text-muted-foreground">{item.label}</span>
              </div>
              <span className="font-medium">{formatCurrency(item.value)}</span>
            </div>
          )
        })}

        {/* Total */}
        <div className="border-t pt-3">
          <div className="flex items-center justify-between">
            <span className="font-medium">Total to Bank</span>
            <span className="text-lg font-bold">
              {formatCurrency(totalToBank + paidLoansTotal)}
            </span>
          </div>
        </div>

        <p className="text-xs text-muted-foreground text-center pt-2">
          Bank reconciliation handled by admin
        </p>
      </CardContent>
    </Card>
  )
}
