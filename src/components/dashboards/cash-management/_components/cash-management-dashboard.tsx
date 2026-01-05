"use client"

import { Wallet } from "lucide-react"

import type { CashDashboardData } from "../_lib/types"

import { BankSummaryCard } from "./bank-summary-card"
import { CashRegisterCard } from "./cash-register-card"
import { SalesByPaymentMethodCard } from "./sales-by-payment-method-card"
import { WithdrawalsCard } from "./withdrawals-card"

interface CashManagementDashboardProps {
  warehouseId: number
  data: CashDashboardData
  canWithdraw?: boolean
  canSetInitialBalance?: boolean
  warehouseName?: string
  showHeader?: boolean
}

export function CashManagementDashboard({
  warehouseId,
  data,
  canWithdraw = true,
  canSetInitialBalance = true,
  warehouseName,
  showHeader = true,
}: CashManagementDashboardProps) {
  return (
    <div className="space-y-6">
      {/* Header */}
      {showHeader && (
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">
              {warehouseName ? `${warehouseName} - Cash` : "Cash Management"}
            </h2>
            <p className="text-muted-foreground">
              Track cumulative cash flow and withdrawals
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Wallet className="h-4 w-4" />
            Cumulative balance
          </div>
        </div>
      )}

      {/* Dashboard Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {/* Cash Register Card */}
        <CashRegisterCard
          warehouseId={warehouseId}
          cashBalance={data.cashBalance}
          initialBalance={data.initialBalance}
          totalCashSales={data.totalCashSales}
          totalCashRefunds={data.totalCashRefunds}
          totalWithdrawals={data.totalWithdrawals}
          currentCash={data.currentCash}
          todayCashSales={data.todayCashSales}
          todayWithdrawals={data.todayWithdrawals}
          canSetInitialBalance={canSetInitialBalance}
        />

        {/* Sales by Payment Method */}
        <SalesByPaymentMethodCard
          salesByPaymentMethod={data.salesByPaymentMethod}
          totalSales={data.totalSales}
        />

        {/* Withdrawals */}
        <WithdrawalsCard
          warehouseId={warehouseId}
          withdrawals={data.withdrawals}
          totalWithdrawals={data.totalWithdrawals}
          canWithdraw={canWithdraw}
        />

        {/* Bank Summary */}
        <BankSummaryCard
          cardTotal={data.bankSummary.cardTotal}
          bankTransferTotal={data.bankSummary.bankTransferTotal}
          paidLoansTotal={data.bankSummary.paidLoansTotal}
          totalToBank={data.bankSummary.totalToBank}
        />
      </div>
    </div>
  )
}
