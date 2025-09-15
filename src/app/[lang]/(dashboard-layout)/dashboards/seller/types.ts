import type { 
  Order, 
  Product, 
  ProductVariantAssignment,
  WarehouseStock,
  MainStock,
  Commission,
  User
} from "@prisma/client"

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
  productVariantAssignments: Array<ProductVariantAssignment & {
    warehouseStocks: WarehouseStock[]
    mainStock: MainStock[]
  }>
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
  alertLevel: 'LOW' | 'OUT_OF_STOCK' | 'CRITICAL'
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
  color: 'blue' | 'green' | 'orange' | 'red' | 'purple'
  count?: number
  isNew?: boolean
}

// Commission Types for Seller
export type SellerCommission = Commission & {
  order: {
    id: number
    totalAmount: number
    createdAt: Date
  }
  affiliate: {
    firstName: string
    lastName: string
  }
}

// Seller Profile Context
export interface SellerContext {
  sellerId: string
  sellerType: 'NORMAL' | 'PRO' | 'VIP'
  affiliateId?: string
  warehouseAccess: Array<{
    warehouseId: number
    warehouseName: string
    city: string
  }>
  commissionRate?: number
}
