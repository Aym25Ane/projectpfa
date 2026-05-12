import type {
  AnalyticsDashboardData,
  DeliveryCompanyPerformance,
  OrderStatusDistribution,
  ProductData,
  RegionalDeliveryPerformance,
  RevenueByPeriod,
  SellerData,
  StockData,
  TimeSeriesDataPoint,
  WarehousePerformance,
} from "../types"

// Helper to generate time series data
function generateTimeSeries(days: number, baseValue: number, variance: number): TimeSeriesDataPoint[] {
  const data: TimeSeriesDataPoint[] = []
  const now = new Date()
  
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(now)
    date.setDate(date.getDate() - i)
    data.push({
      date: date.toISOString().split("T")[0],
      value: Math.round(baseValue + (Math.random() - 0.5) * variance),
    })
  }
  
  return data
}

// Top Selling Products
const topSellingProducts: ProductData[] = [
  {
    id: "prod_001",
    name: "Premium Wireless Headphones",
    sku: "WH-001",
    category: "Electronics",
    totalSold: 1247,
    revenue: 186450,
    currentStock: 89,
    returnRate: 2.1,
    variants: 3,
  },
  {
    id: "prod_002",
    name: "Organic Cotton T-Shirt",
    sku: "CT-002",
    category: "Clothing",
    totalSold: 2156,
    revenue: 107800,
    currentStock: 234,
    returnRate: 4.5,
    variants: 12,
  },
  {
    id: "prod_003",
    name: "Smart Watch Pro",
    sku: "SW-003",
    category: "Electronics",
    totalSold: 876,
    revenue: 262800,
    currentStock: 45,
    returnRate: 1.8,
    variants: 4,
  },
  {
    id: "prod_004",
    name: "Leather Messenger Bag",
    sku: "LB-004",
    category: "Accessories",
    totalSold: 654,
    revenue: 98100,
    currentStock: 67,
    returnRate: 3.2,
    variants: 5,
  },
  {
    id: "prod_005",
    name: "Fitness Tracker Band",
    sku: "FT-005",
    category: "Electronics",
    totalSold: 1432,
    revenue: 71600,
    currentStock: 156,
    returnRate: 2.8,
    variants: 6,
  },
]

// High Return Products
const highReturnProducts: ProductData[] = [
  {
    id: "prod_010",
    name: "Designer Sneakers Limited",
    sku: "DS-010",
    category: "Footwear",
    totalSold: 234,
    revenue: 35100,
    currentStock: 89,
    returnRate: 18.5,
    variants: 8,
  },
  {
    id: "prod_011",
    name: "Slim Fit Jeans",
    sku: "SJ-011",
    category: "Clothing",
    totalSold: 567,
    revenue: 34020,
    currentStock: 145,
    returnRate: 15.2,
    variants: 15,
  },
  {
    id: "prod_012",
    name: "Wireless Earbuds Basic",
    sku: "WE-012",
    category: "Electronics",
    totalSold: 890,
    revenue: 26700,
    currentStock: 234,
    returnRate: 12.8,
    variants: 2,
  },
]

// Low Stock Alerts
const lowStockAlerts: ProductData[] = [
  {
    id: "prod_020",
    name: "Premium Leather Wallet",
    sku: "PW-020",
    category: "Accessories",
    totalSold: 456,
    revenue: 22800,
    currentStock: 3,
    returnRate: 1.2,
    variants: 4,
  },
  {
    id: "prod_021",
    name: "Bluetooth Speaker Mini",
    sku: "BS-021",
    category: "Electronics",
    totalSold: 678,
    revenue: 33900,
    currentStock: 5,
    returnRate: 2.1,
    variants: 3,
  },
  {
    id: "prod_022",
    name: "Cashmere Scarf",
    sku: "CS-022",
    category: "Accessories",
    totalSold: 234,
    revenue: 23400,
    currentStock: 2,
    returnRate: 0.8,
    variants: 6,
  },
  {
    id: "prod_023",
    name: "Running Shoes Pro",
    sku: "RS-023",
    category: "Footwear",
    totalSold: 567,
    revenue: 68040,
    currentStock: 4,
    returnRate: 5.2,
    variants: 10,
  },
  {
    id: "prod_024",
    name: "Vintage Watch Classic",
    sku: "VW-024",
    category: "Accessories",
    totalSold: 123,
    revenue: 36900,
    currentStock: 1,
    returnRate: 0.5,
    variants: 2,
  },
]

// Top Sellers
const topSellersBySales: SellerData[] = [
  {
    id: "seller_001",
    name: "Ahmed Bennani",
    email: "ahmed.b@email.com",
    totalSales: 458750,
    successfulOrders: 1234,
    totalOrders: 1356,
    cancellationRate: 5.2,
    returnRate: 3.8,
    withdrawalVolume: 125000,
    joinedDate: "2024-03-15",
    status: "active",
  },
  {
    id: "seller_002",
    name: "Fatima Zahra",
    email: "fatima.z@email.com",
    totalSales: 387600,
    successfulOrders: 987,
    totalOrders: 1089,
    cancellationRate: 6.1,
    returnRate: 3.2,
    withdrawalVolume: 98000,
    joinedDate: "2024-01-20",
    status: "active",
  },
  {
    id: "seller_003",
    name: "Youssef El Amrani",
    email: "youssef.a@email.com",
    totalSales: 312450,
    successfulOrders: 876,
    totalOrders: 945,
    cancellationRate: 4.8,
    returnRate: 2.5,
    withdrawalVolume: 87500,
    joinedDate: "2024-02-10",
    status: "active",
  },
  {
    id: "seller_004",
    name: "Khadija Moussaoui",
    email: "khadija.m@email.com",
    totalSales: 278900,
    successfulOrders: 756,
    totalOrders: 823,
    cancellationRate: 5.5,
    returnRate: 2.9,
    withdrawalVolume: 72000,
    joinedDate: "2024-04-05",
    status: "active",
  },
  {
    id: "seller_005",
    name: "Omar Tazi",
    email: "omar.t@email.com",
    totalSales: 234567,
    successfulOrders: 654,
    totalOrders: 712,
    cancellationRate: 4.2,
    returnRate: 3.9,
    withdrawalVolume: 65000,
    joinedDate: "2024-05-12",
    status: "active",
  },
]

// High Cancellation Sellers
const highCancellationSellers: SellerData[] = [
  {
    id: "seller_010",
    name: "Rachid Alaoui",
    email: "rachid.a@email.com",
    totalSales: 45600,
    successfulOrders: 89,
    totalOrders: 156,
    cancellationRate: 28.5,
    returnRate: 12.3,
    withdrawalVolume: 12000,
    joinedDate: "2024-06-01",
    status: "active",
  },
  {
    id: "seller_011",
    name: "Souad Benjelloun",
    email: "souad.b@email.com",
    totalSales: 34200,
    successfulOrders: 67,
    totalOrders: 112,
    cancellationRate: 24.1,
    returnRate: 15.8,
    withdrawalVolume: 8500,
    joinedDate: "2024-07-15",
    status: "active",
  },
  {
    id: "seller_012",
    name: "Hamid Lahlou",
    email: "hamid.l@email.com",
    totalSales: 28900,
    successfulOrders: 45,
    totalOrders: 89,
    cancellationRate: 21.3,
    returnRate: 28.1,
    withdrawalVolume: 6200,
    joinedDate: "2024-08-20",
    status: "inactive",
  },
]

// Order Status Distribution
const orderStatusDistribution: OrderStatusDistribution[] = [
  { status: "Delivered", count: 12456, percentage: 68.5, color: "hsl(var(--chart-2))" },
  { status: "In Transit", count: 2345, percentage: 12.9, color: "hsl(var(--chart-1))" },
  { status: "Processing", count: 1567, percentage: 8.6, color: "hsl(var(--chart-3))" },
  { status: "Cancelled", count: 1234, percentage: 6.8, color: "hsl(var(--chart-5))" },
  { status: "Returned", count: 589, percentage: 3.2, color: "hsl(var(--chart-4))" },
]

// Delivery Companies Performance
const deliveryCompanies: DeliveryCompanyPerformance[] = [
  {
    company: "Amana Express",
    totalOrders: 5678,
    delivered: 5234,
    cancelled: 234,
    returned: 210,
    successRate: 92.2,
    avgDeliveryTime: 2.3,
  },
  {
    company: "Chrono Diali",
    totalOrders: 4567,
    delivered: 4123,
    cancelled: 289,
    returned: 155,
    successRate: 90.3,
    avgDeliveryTime: 2.8,
  },
  {
    company: "CTM Messagerie",
    totalOrders: 3456,
    delivered: 3012,
    cancelled: 312,
    returned: 132,
    successRate: 87.2,
    avgDeliveryTime: 3.1,
  },
  {
    company: "Rapid Livraison",
    totalOrders: 2345,
    delivered: 2156,
    cancelled: 123,
    returned: 66,
    successRate: 91.9,
    avgDeliveryTime: 2.5,
  },
]

// Regional Delivery Performance
const regionalDelivery: RegionalDeliveryPerformance[] = [
  { city: "Casablanca", totalOrders: 6789, delivered: 6234, successRate: 91.8 },
  { city: "Rabat", totalOrders: 3456, delivered: 3123, successRate: 90.4 },
  { city: "Marrakech", totalOrders: 2345, delivered: 2089, successRate: 89.1 },
  { city: "Fes", totalOrders: 1876, delivered: 1654, successRate: 88.2 },
  { city: "Tangier", totalOrders: 1567, delivered: 1423, successRate: 90.8 },
  { city: "Agadir", totalOrders: 1234, delivered: 1089, successRate: 88.3 },
  { city: "Oujda", totalOrders: 987, delivered: 867, successRate: 87.8 },
  { city: "Meknes", totalOrders: 876, delivered: 789, successRate: 90.1 },
]

// Stock by Warehouse
const stockByWarehouse: StockData[] = [
  {
    warehouseId: "wh_001",
    warehouseName: "Casablanca Central",
    totalValue: 2456780,
    totalItems: 12345,
    lowStockItems: 23,
    pendingRequests: 12,
  },
  {
    warehouseId: "wh_002",
    warehouseName: "Rabat North",
    totalValue: 1234560,
    totalItems: 6789,
    lowStockItems: 15,
    pendingRequests: 8,
  },
  {
    warehouseId: "wh_003",
    warehouseName: "Marrakech South",
    totalValue: 987650,
    totalItems: 4567,
    lowStockItems: 19,
    pendingRequests: 5,
  },
  {
    warehouseId: "wh_004",
    warehouseName: "Tangier Port",
    totalValue: 765430,
    totalItems: 3456,
    lowStockItems: 11,
    pendingRequests: 3,
  },
]

// Warehouse Performance
const warehouses: WarehousePerformance[] = [
  {
    id: "wh_001",
    name: "Casablanca Central",
    ordersFulfilled: 4567,
    posSales: 234500,
    stockMovements: 1234,
    returnProcessing: 89,
  },
  {
    id: "wh_002",
    name: "Rabat North",
    ordersFulfilled: 2345,
    posSales: 156700,
    stockMovements: 876,
    returnProcessing: 56,
  },
  {
    id: "wh_003",
    name: "Marrakech South",
    ordersFulfilled: 1876,
    posSales: 98450,
    stockMovements: 654,
    returnProcessing: 34,
  },
  {
    id: "wh_004",
    name: "Tangier Port",
    ordersFulfilled: 1234,
    posSales: 76890,
    stockMovements: 456,
    returnProcessing: 23,
  },
]

// Revenue Time Series (Last 12 months)
const revenueTimeSeries: RevenueByPeriod[] = [
  { period: "Jan", revenue: 456780, orders: 1234, profit: 91356 },
  { period: "Feb", revenue: 487650, orders: 1345, profit: 97530 },
  { period: "Mar", revenue: 534890, orders: 1456, profit: 106978 },
  { period: "Apr", revenue: 498760, orders: 1389, profit: 99752 },
  { period: "May", revenue: 567890, orders: 1567, profit: 113578 },
  { period: "Jun", revenue: 612340, orders: 1678, profit: 122468 },
  { period: "Jul", revenue: 589670, orders: 1623, profit: 117934 },
  { period: "Aug", revenue: 634560, orders: 1745, profit: 126912 },
  { period: "Sep", revenue: 678900, orders: 1856, profit: 135780 },
  { period: "Oct", revenue: 723450, orders: 1967, profit: 144690 },
  { period: "Nov", revenue: 789650, orders: 2123, profit: 157930 },
  { period: "Dec", revenue: 856780, orders: 2345, profit: 171356 },
]

// Complete Dashboard Data
export const analyticsData: AnalyticsDashboardData = {
  financial: {
    gmv: {
      value: 7431320,
      previousValue: 6234560,
      percentageChange: 19.2,
      trend: "up",
    },
    platformProfit: {
      value: 1486264,
      previousValue: 1246912,
      percentageChange: 19.2,
      trend: "up",
    },
    pendingWithdrawals: {
      value: 234560,
      previousValue: 198765,
      percentageChange: 18.0,
      trend: "up",
    },
    totalPayouts: {
      value: 5678900,
      previousValue: 4987650,
      percentageChange: 13.9,
      trend: "up",
    },
    cashCollected: {
      value: 6234560,
      previousValue: 5456780,
      percentageChange: 14.3,
      trend: "up",
    },
    pendingCash: {
      value: 456780,
      previousValue: 387650,
      percentageChange: 17.8,
      trend: "up",
    },
  },
  orders: {
    totalOrders: {
      value: 18191,
      previousValue: 15678,
      percentageChange: 16.0,
      trend: "up",
    },
    deliveredOrders: {
      value: 12456,
      previousValue: 10234,
      percentageChange: 21.7,
      trend: "up",
    },
    cancelledOrders: {
      value: 1234,
      previousValue: 1456,
      percentageChange: -15.2,
      trend: "down",
    },
    returnedOrders: {
      value: 589,
      previousValue: 678,
      percentageChange: -13.1,
      trend: "down",
    },
    deliverySuccessRate: {
      value: 68.5,
      previousValue: 65.2,
      percentageChange: 5.1,
      trend: "up",
    },
    averageDeliveryTime: {
      value: 2.6,
      previousValue: 3.1,
      percentageChange: -16.1,
      trend: "down",
    },
  },
  orderStatusDistribution,
  deliveryCompanies,
  regionalDelivery,
  sellers: {
    activeSellers: {
      value: 156,
      previousValue: 134,
      percentageChange: 16.4,
      trend: "up",
    },
    totalSellers: 189,
    newSellersThisMonth: 23,
    topSellersBySales,
    topSellersByOrders: topSellersBySales.sort((a, b) => b.successfulOrders - a.successfulOrders),
    highCancellationSellers,
  },
  products: {
    totalProducts: {
      value: 1456,
      previousValue: 1234,
      percentageChange: 18.0,
      trend: "up",
    },
    lowStockProducts: {
      value: 68,
      previousValue: 45,
      percentageChange: 51.1,
      trend: "up",
    },
    outOfStockProducts: {
      value: 12,
      previousValue: 8,
      percentageChange: 50.0,
      trend: "up",
    },
    topSellingProducts,
    highReturnProducts,
    lowStockAlerts,
  },
  inventory: {
    totalStockValue: {
      value: 5444420,
      previousValue: 4876540,
      percentageChange: 11.6,
      trend: "up",
    },
    mainStockValue: 3456780,
    warehouseStockValue: 1987640,
    pendingStockRequests: 28,
    damagedReturns: 45,
    stockByWarehouse,
  },
  warehouses,
  revenueTimeSeries,
  ordersTimeSeries: generateTimeSeries(30, 600, 200),
}

// Export individual data sets for component usage
export { 
  topSellingProducts, 
  highReturnProducts, 
  lowStockAlerts,
  topSellersBySales,
  highCancellationSellers,
  orderStatusDistribution,
  deliveryCompanies,
  regionalDelivery,
  stockByWarehouse,
  warehouses,
  revenueTimeSeries,
}
