// Analytics Dashboard Types

export interface KPIData {
  value: number
  previousValue: number
  percentageChange: number
  trend: "up" | "down" | "neutral"
}

export interface TimeSeriesDataPoint {
  date: string
  value: number
}

export interface FinancialOverview {
  gmv: KPIData
  platformProfit: KPIData
  pendingWithdrawals: KPIData
  totalPayouts: KPIData
  cashCollected: KPIData
  pendingCash: KPIData
}

export interface OrdersOverview {
  totalOrders: KPIData
  deliveredOrders: KPIData
  cancelledOrders: KPIData
  returnedOrders: KPIData
  deliverySuccessRate: KPIData
  averageDeliveryTime: KPIData
}

export interface OrderStatusDistribution {
  status: string
  count: number
  percentage: number
  color: string
}

export interface DeliveryCompanyPerformance {
  company: string
  totalOrders: number
  delivered: number
  cancelled: number
  returned: number
  successRate: number
  avgDeliveryTime: number
}

export interface RegionalDeliveryPerformance {
  city: string
  totalOrders: number
  delivered: number
  successRate: number
}

export interface SellerData {
  id: string
  name: string
  email: string
  totalSales: number
  successfulOrders: number
  totalOrders: number
  cancellationRate: number
  returnRate: number
  withdrawalVolume: number
  joinedDate: string
  status: "active" | "inactive"
}

export interface SellerOverview {
  activeSellers: KPIData
  totalSellers: number
  newSellersThisMonth: number
  topSellersBySales: SellerData[]
  topSellersByOrders: SellerData[]
  highCancellationSellers: SellerData[]
}

export interface ProductData {
  id: string
  name: string
  sku: string
  image?: string
  category: string
  totalSold: number
  revenue: number
  currentStock: number
  returnRate: number
  variants: number
}

export interface ProductOverview {
  totalProducts: KPIData
  lowStockProducts: KPIData
  outOfStockProducts: KPIData
  topSellingProducts: ProductData[]
  highReturnProducts: ProductData[]
  lowStockAlerts: ProductData[]
}

export interface StockData {
  warehouseId: string
  warehouseName: string
  totalValue: number
  totalItems: number
  lowStockItems: number
  pendingRequests: number
}

export interface InventoryOverview {
  totalStockValue: KPIData
  mainStockValue: number
  warehouseStockValue: number
  pendingStockRequests: number
  damagedReturns: number
  stockByWarehouse: StockData[]
}

export interface WarehousePerformance {
  id: string
  name: string
  ordersFulfilled: number
  posSales: number
  stockMovements: number
  returnProcessing: number
}

export interface RevenueByPeriod {
  period: string
  revenue: number
  orders: number
  profit: number
}

export interface AnalyticsDashboardData {
  financial: FinancialOverview
  orders: OrdersOverview
  orderStatusDistribution: OrderStatusDistribution[]
  deliveryCompanies: DeliveryCompanyPerformance[]
  regionalDelivery: RegionalDeliveryPerformance[]
  sellers: SellerOverview
  products: ProductOverview
  inventory: InventoryOverview
  warehouses: WarehousePerformance[]
  revenueTimeSeries: RevenueByPeriod[]
  ordersTimeSeries: TimeSeriesDataPoint[]
}

export type DateRangePreset = "7d" | "30d" | "90d" | "12m" | "custom"
