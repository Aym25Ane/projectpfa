export interface POSSalesMetricWithChange {
  value: number
  change: number
}

export interface POSSalesSummary {
  periodLabel: string
  comparisonLabel: string
  sales: POSSalesMetricWithChange
  revenue: POSSalesMetricWithChange
  /** Gross profit = Revenue - Cost of Goods Sold */
  grossProfit: POSSalesMetricWithChange
  // Returns in the selected period
  returns: {
    count: number
    amount: number
  }
  // Discounts given in the selected period
  discounts: {
    totalAmount: number
    salesWithDiscount: number
  }
  // Net revenue (revenue - returns in period)
  netRevenue: POSSalesMetricWithChange
  // Outstanding loans are ALWAYS global (not filtered by date)
  outstandingLoans: {
    amount: number
    count: number
  }
}

export interface TopProduct {
  productName: string
  variantName: string | null
  sku: string
  totalQuantity: number
  totalRevenue: number
}

export interface CashierPerformance {
  cashierId: string
  cashierName: string
  salesCount: number
  totalRevenue: number
  returnsCount: number
  averageBasket: number
}

export interface HourlyTrend {
  hour: number
  salesCount: number
  revenue: number
}

export interface LoyaltyMetrics {
  pointsEarned: number
  pointsRedeemed: number
  redemptionRate: number
}

export interface POSSalesExtendedStats {
  summary: POSSalesSummary
  topProducts: TopProduct[]
  cashierPerformance: CashierPerformance[]
  hourlyTrend: HourlyTrend[]
  paymentMix: Record<string, number>
  statusCounts: Record<string, number>
  loyalty: LoyaltyMetrics
  uniqueCustomers: number
  itemsSold: number
}

export type DateRangePreset =
  | "today"
  | "yesterday"
  | "last7days"
  | "last30days"
  | "currentMonth"
  | "lastMonth"
  | "last2Months"
  | "last3Months"
  | "custom"

// Product Sales Report types
export interface ProductSalesReportItem {
  productId: number
  productName: string
  quantity: number // Total quantity sold (Qté)
  unitPrice: number // Selling price (PU) - actual price, not average
  totalAmount: number // Total revenue (Montant = PU * Qté)
  costPrice: number // Warehouse price (cost per unit)
  totalCost: number // Total cost (costPrice * quantity)
  margin: number // Profit margin (Marge = totalAmount - totalCost)
}

export interface ProductSalesReport {
  items: ProductSalesReportItem[]
  summary: {
    totalQuantity: number
    totalAmount: number
    totalCost: number
    totalMargin: number
  }
  dateRange: {
    from: Date
    to: Date
  }
  warehouseId: number
  warehouseName: string
  generatedAt: Date
}
