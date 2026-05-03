import type {
  InternalDeliveryStatus,
  MainStock,
  Order,
  Product,
  ProductVariantAssignment,
  WarehouseStock,
} from "@prisma/client"

// Date range types for filtering
export type DateRangePreset =
  | "today"
  | "yesterday"
  | "this_week"
  | "last_week"
  | "this_month"
  | "last_month"
  | "last_3_months"
  | "last_6_months"
  | "all_time"

export interface DateRange {
  from: Date
  to: Date
}

// Seller Statistics Types
export interface SellerStats {
  totalSales: number
  totalRevenue: number
  totalOrders: number
  totalCommissions: number
  pendingOrders: number
  completedOrders: number
  todaySales: number
  thisWeekSales: number
  thisMonthSales: number
  availableProducts: number
  lowStockProducts: number
  outOfStockProducts: number
}

// Dashboard statistics with date filtering
export interface DashboardStats {
  // Orders summary
  totalOrders: number
  confirmedOrders: number
  notConfirmedOrders: number
  processingOrders: number
  waitingPickupOrders: number
  inDeliveryOrders: number
  completedOrders: number
  returnedOrders: number
  cancelledOrders: number

  // Revenue & earnings
  totalRevenue: number // Turnover from successful completed deliveries only
  totalBenefits: number // Legacy alias for seller net benefit
  totalNetBenefit: number
  availableForWithdrawal: number
  pendingWithdrawal: number
  withdrawnOrdersCount: number
  notWithdrawnOrdersCount: number

  // Delivery statistics
  deliveryStats: DeliveryStatusStats

  // Performance metrics
  avgOrderValue: number
  successRate: number // completed / (completed + returned + cancelled)
  deliveryRate: number

  // Comparison with previous period
  revenueChange: number // percentage
  ordersChange: number // percentage
}

export interface DeliveryStatusStats {
  // Summary counts by internal status category
  inProgress: number // NEW_PARCEL, WAITING_PICKUP, PICKED_UP, SENT, IN_PROGRESS, SCHEDULED, etc.
  delivered: number // DELIVERED
  returned: number // RETURNED
  cancelled: number // CANCELLED, REFUSED
  noAnswer: number // NO_ANSWER variants, UNREACHABLE, etc.
  postponed: number // POSTPONED
  paid: number // PAID status

  // Detailed breakdown for charts
  statusBreakdown: Array<{
    status: InternalDeliveryStatus
    count: number
    percentage: number
  }>
}

// Chart data types
export interface RevenueChartData {
  date: string
  displayDate: string
  revenue: number
  orders: number
  benefits: number
}

export interface OrdersChartData {
  date: string
  displayDate: string
  confirmed: number
  delivered: number
  returned: number
  cancelled: number
}

// Delivery breakdown for pie/donut charts
export interface DeliveryBreakdownData {
  name: string
  value: number
  color: string
  percentage: number
}

// Extended types with relations for seller context
export type OrderWithDetails = Order & {
  items: Array<{
    id: number
    quantity: number
    priceAtTime: number
    productVariantAssignment: ProductVariantAssignment & {
      product: Product
    }
  }>
  customer: {
    name: string
    phone: string
    city: string
  }
}

export type ProductWithStock = Product & {
  productVariantAssignments: Array<
    ProductVariantAssignment & {
      warehouseStocks: WarehouseStock[]
      mainStock: MainStock[]
    }
  >
  totalStock: number
  availableStock: number
}

// Stock Alert Types
export interface StockAlert {
  productId: number
  productName: string
  variantInfo: string
  currentStock: number
  minimumStock: number
  alertLevel: "LOW" | "OUT_OF_STOCK" | "CRITICAL"
  lastSaleDate?: Date
}

// Performance Data Types
export interface PerformanceData {
  period: string
  sales: number
  revenue: number
  orders: number
  date: Date
}

export interface DailySales {
  date: Date
  sales: number
  revenue: number
  orders: number
}

// Quick Action Types
export interface QuickActionItem {
  id: string
  title: string
  description: string
  icon: string
  href: string
  color: "blue" | "green" | "orange" | "red" | "purple"
  count?: number
  isNew?: boolean
}

// Seller Profile Context
export interface SellerContext {
  sellerId: string
  sellerType: "NORMAL" | "PRO" | "VIP"
  affiliateId?: string
  warehouseAccess: Array<{
    warehouseId: number
    warehouseName: string
    city: string
  }>
}
