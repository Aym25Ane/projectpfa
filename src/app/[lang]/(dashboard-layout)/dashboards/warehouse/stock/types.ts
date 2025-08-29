import type { StockLocation, StockMovementType } from "@prisma/client"

// Warehouse stock related types for warehouse manager view
export interface WarehouseStockProduct {
  id: number
  name: string
  code: string
  categoryName: string
  wareHousePrice: number // Only warehouse price for manager
  // Add aliases for compatibility with admin dialog
  buyPrice?: number
  sellingPrice?: number
  image?: string
  totalQuantity: number
  availableQuantity: number
  reservedQuantity: number
  variantCount: number
  variants: WarehouseStockVariant[]
}

export interface WarehouseStockVariant {
  variantAssignmentId: number
  variantId: number
  variantName: string
  sku: string
  colorName?: string
  sizeName?: string
  customType?: string
  customValue?: string
  quantity: number
  reservedQuantity: number
  availableQuantity: number
  lastMovementAt: Date
}

export interface WarehouseStats {
  totalProducts: number
  totalVariants: number
  totalQuantity: number
  availableQuantity: number
  reservedQuantity: number
  totalValue: number
  lowStockCount: number
  outOfStockCount: number
}

export interface WarehouseOverview {
  stats: WarehouseStats
  recentMovements: StockMovementActivity[]
  topProducts: {
    name: string
    variant: string
    quantity: number
    value: number
  }[]
}

export interface StockMovementActivity {
  id: string
  type: StockMovementType
  quantity: number
  direction: 'in' | 'out'
  productName: string
  variantName: string
  userName: string
  createdAt: Date
}

export interface WarehouseStockSearchParams {
  search?: string
  category?: string
  stockLevel?: 'all' | 'in-stock' | 'low-stock' | 'out-of-stock'
  page?: string
  limit?: string
  sort?: string
  order?: 'asc' | 'desc'
}

export interface WarehouseStockFilters {
  search: string
  category: string
  stockLevel: 'all' | 'in-stock' | 'low-stock' | 'out-of-stock'
  sort: string
  order: 'asc' | 'desc'
}

export interface StockMovementHistory {
  id: string
  type: StockMovementType
  quantity: number
  fromLocation?: StockLocation
  toLocation?: StockLocation
  notes?: string
  user: {
    firstName: string
    lastName: string
    email: string
  }
  createdAt: Date
}

export interface RecentOrder {
  id: number
  orderNumber: string
  customer: {
    name?: string
    phone: string
  }
  seller: {
    firstName: string
    lastName: string
  }
  totalPrice: number
  finalPrice: number
  status: string
  createdAt: Date
  orderItems: Array<{
    quantity: number
    productVariantAssignment: {
      product: {
        name: string
      }
    }
  }>
}
