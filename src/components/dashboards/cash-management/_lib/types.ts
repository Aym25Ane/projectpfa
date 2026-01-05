// Types for Cash Management System - Cumulative Cash Tracking

// Date range presets for filtering
export type DateRangePreset =
  | "today"
  | "yesterday"
  | "last7days"
  | "last30days"
  | "thisMonth"
  | "lastMonth"
  | "allTime"

// Alert types for cash discrepancies
export interface CashAlert {
  type: "error" | "warning" | "info"
  code:
    | "NEGATIVE_CASH"
    | "HIGH_CASH"
    | "NO_INITIAL_BALANCE"
    | "LARGE_WITHDRAWAL"
  message: string
  value?: number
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
  totalCashSales: number // All cash sales since tracking started (COMPLETED only)
  totalCashRefunds: number // All cash refunds since tracking started (for display)
  totalWithdrawals: number // All withdrawals since tracking started
  currentCash: number // initialBalance + totalCashSales - totalWithdrawals

  // Today's activity
  todayCashSales: number
  todayWithdrawals: number
  todayNetChange: number // todayCashSales - todayWithdrawals

  // Alerts for discrepancies
  alerts: CashAlert[]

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

// Summary for each warehouse (used in admin overview)
export interface WarehouseCashSummary {
  warehouseId: number
  warehouseName: string
  warehouseCity: string
  currentCash: number
  todaySales: number
  todayWithdrawals: number
  todayNetChange: number
  hasInitialBalance: boolean
  alerts: CashAlert[]
}

// All warehouses data for admin
export interface AllWarehousesCashData {
  warehouses: WarehouseCashSummary[]
  totals: {
    totalCash: number
    totalTodaySales: number
    totalTodayWithdrawals: number
    totalNetChange: number
    warehousesWithAlerts: number
  }
}

export interface WithdrawalFormData {
  amount: number
  reason?: string
}

export interface InitialBalanceFormData {
  initialBalance: number
  notes?: string
}

// Dictionary type for internationalization
export interface CashManagementDictionary {
  pageTitle: string
  pageDescription: string
  periodActivity: string
  dateRangeSelector: {
    today: string
    yesterday: string
    last7days: string
    last30days: string
    thisMonth: string
    lastMonth?: string
    allTime: string
  }
  periodLabels: {
    today: string
    yesterday: string
    last7days: string
    last30days: string
    thisMonth: string
    lastMonth: string
    allTime: string
  }
  alerts: {
    error: string
    warning: string
    info: string
    negativeCash: string
    highCash: string
    noInitialBalance: string
    largeWithdrawal: string
  }
  header: {
    since: string
    refresh: string
    export: string
    exportAsCsv: string
  }
  periodSummary: {
    sales: string
    withdrawals: string
    netChange: string
  }
  stats: {
    cashOnHand: string
    totalCashSales: string
    totalWithdrawn: string
    initialBalance: string
    transactions: string
    withdrawalsCount: string
    edit: string
    setInitialBalance: string
  }
  cashFlow: {
    title: string
    description: string
    initialBalance: string
    cashSalesNet: string
    returnsExcluded: string
    withdrawals: string
    cashRetention: string
  }
  withdrawals: {
    title: string
    description: string
    withdrawButton: string
    noWithdrawals: string
    by: string
    delete: string
  }
  withdrawalStats: {
    title: string
    description: string
    totalWithdrawn: string
    periodWithdrawals: string
    totalRecords: string
    cashRetentionRate: string
  }
  infoCard: {
    title: string
    description: string
    salesReports: string
  }
  dialogs: {
    withdraw: {
      title: string
      description: string
      amountLabel: string
      amountPlaceholder: string
      reasonLabel: string
      reasonPlaceholder: string
      cancel: string
      submit: string
    }
    initialize: {
      titleUpdate: string
      titleCreate: string
      descriptionUpdate: string
      descriptionCreate: string
      amountLabel: string
      amountPlaceholder: string
      notesLabel: string
      notesPlaceholder: string
      cancel: string
      submitUpdate: string
      submitCreate: string
    }
    deleteWithdrawal: {
      title: string
      description: string
      cancel: string
      confirm: string
    }
  }
  toasts: {
    withdrawalSuccess: string
    withdrawalError: string
    initializeSuccess: string
    updateSuccess: string
    initializeError: string
    deleteSuccess: string
    deleteError: string
    exportSuccess: string
    invalidAmount: string
    exceedsAvailable: string
    genericError: string
  }
  export: {
    reportTitle: string
    generated: string
    summary: string
    periodActivity: string
    withdrawalsSection: string
    date: string
    amount: string
    reason: string
    by: string
  }
  admin?: {
    pageTitle?: string
    pageDescriptionOverview?: string
    pageDescriptionDetail?: string
    backToOverview?: string
    selectWarehouse?: string
    overview?: {
      totalCashOnHand?: string
      acrossWarehouses?: string
      todaysCashSales?: string
      totalCashReceived?: string
      todaysWithdrawals?: string
      totalWithdrawnToday?: string
      todaysNetChange?: string
      salesMinusWithdrawals?: string
    }
    alertsSummary?: {
      warehousesNeedAttention?: string
      reviewWarehouses?: string
    }
    table?: {
      title?: string
      warehouse?: string
      status?: string
      cashOnHand?: string
      todaySales?: string
      todayWithdrawals?: string
      netChange?: string
      actions?: string
      viewDetails?: string
      notInitialized?: string
      alerts?: string
      warning?: string
    }
    selectPrompt?: {
      title?: string
      description?: string
    }
    loading?: string
  }
}
