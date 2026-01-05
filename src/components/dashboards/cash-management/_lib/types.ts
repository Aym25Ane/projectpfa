// Types for Cash Management System - Cumulative Cash Tracking

export interface WarehouseCashBalance {
  id: number
  warehouseId: number
  initialBalance: number
  initializedAt: Date
  initializedById: string
  notes: string | null
  initializedBy: {
    firstName: string
    lastName: string
  }
}

export interface CashWithdrawal {
  id: number
  warehouseId: number
  amount: number
  reason: string | null
  withdrawnAt: Date
  withdrawnById: string
  withdrawnBy: {
    firstName: string
    lastName: string
  }
}

export interface PaymentMethodSummary {
  paymentMethod: "CASH" | "CARD" | "BANK_TRANSFER" | "LOAN"
  count: number
  total: number
  // For loans - breakdown of paid vs unpaid
  paidCount?: number
  paidTotal?: number
  unpaidCount?: number
  unpaidTotal?: number
}

export interface CashDashboardData {
  // Balance info
  cashBalance: WarehouseCashBalance | null
  hasInitialBalance: boolean

  // Cumulative cash calculation
  initialBalance: number // Starting cash when tracking began
  totalCashSales: number // All cash sales since tracking started
  totalCashRefunds: number // All cash refunds since tracking started
  totalWithdrawals: number // All withdrawals since tracking started
  currentCash: number // initialBalance + totalCashSales - totalCashRefunds - totalWithdrawals

  // Today's activity (for reference)
  todayCashSales: number
  todayWithdrawals: number

  // Sales breakdown by payment method (cumulative)
  salesByPaymentMethod: PaymentMethodSummary[]
  totalSales: {
    count: number
    amount: number
  }

  // Bank summary (cumulative - view only)
  bankSummary: {
    cardTotal: number
    bankTransferTotal: number
    paidLoansTotal: number
    totalToBank: number
  }

  // Recent withdrawals
  withdrawals: CashWithdrawal[]
}

export interface WithdrawalFormData {
  amount: number
  reason?: string
}

export interface InitialBalanceFormData {
  initialBalance: number
  notes?: string
}
