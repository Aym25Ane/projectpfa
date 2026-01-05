// Types for Cash Management System - Cumulative Cash Tracking

export type DateRangePreset =
  | "today"
  | "yesterday"
  | "last7days"
  | "last30days"
  | "thisMonth"
  | "lastMonth"
  | "allTime"

export interface DateRangeFilter {
  preset: DateRangePreset
  startDate: Date
  endDate: Date
}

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
  todayNetChange: number // todayCashSales - todayWithdrawals

  // Period activity (filtered by date range)
  periodSales: number
  periodWithdrawals: number
  periodNetChange: number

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

  // Alerts/Warnings
  alerts: CashAlert[]
}

export interface CashAlert {
  type: "warning" | "error" | "info"
  code: "NEGATIVE_CASH" | "HIGH_CASH" | "NO_INITIAL_BALANCE" | "LARGE_WITHDRAWAL" | "UNUSUAL_ACTIVITY"
  message: string
  value?: number
}

export interface WithdrawalFormData {
  amount: number
  reason?: string
}

export interface InitialBalanceFormData {
  initialBalance: number
  notes?: string
}

// Multi-warehouse summary for admin
export interface WarehouseCashSummary {
  warehouseId: number
  warehouseName: string
  warehouseCity: string
  currentCash: number
  todaySales: number
  todayWithdrawals: number
  todayNetChange: number
  hasInitialBalance: boolean
  lastWithdrawalAt: Date | null
  alerts: CashAlert[]
}

export interface AllWarehousesCashData {
  warehouses: WarehouseCashSummary[]
  totals: {
    totalCash: number
    totalTodaySales: number
    totalTodayWithdrawals: number
    totalNetChange: number
    warehouseCount: number
    warehousesWithAlerts: number
  }
}
