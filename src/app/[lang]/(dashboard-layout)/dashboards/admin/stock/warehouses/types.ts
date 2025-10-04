// Warehouse stock related types
export interface WarehouseStockProduct {
  id: number
  name: string
  code: string
  categoryName: string
  buyPrice: number
  sellingPrice: number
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
  colorHex?: string
  sizeName?: string
  customType?: string
  customValue?: string
  quantity: number
  reservedQuantity: number
  availableQuantity: number
  lastMovementAt?: Date
}

export interface WarehouseWithStats {
  id: number
  name: string
  address: string
  city: string
  managerName: string
  managerEmail: string
  isActive: boolean
  stats: {
    totalProducts: number
    totalVariants: number
    totalQuantity: number
    availableQuantity: number
    reservedQuantity: number
    totalValue: number
    lowStockCount: number
    outOfStockCount: number
  }
}

export interface WarehouseStockSearchParams {
  warehouseId?: string
  search?: string
  category?: string
  stockLevel?: "all" | "in-stock" | "low-stock" | "out-of-stock"
  page?: string
  limit?: string
  sort?: string
  order?: "asc" | "desc"
}

export interface WarehouseStockFilters {
  search: string
  category: string
  stockLevel: "all" | "in-stock" | "low-stock" | "out-of-stock"
  sort: string
  order: "asc" | "desc"
}

export interface WarehouseStockStats {
  totalProducts: number
  totalVariants: number
  totalQuantity: number
  availableQuantity: number
  reservedQuantity: number
  totalValue: number
  lowStockCount: number
  outOfStockCount: number
}

export interface StockMovementHistory {
  id: string
  type: "TRANSFER" | "SALE" | "ADJUSTMENT" | "RETURN"
  quantity: number
  fromLocation?: string
  toLocation?: string
  notes?: string
  user: {
    firstName: string
    lastName: string
    email: string
  }
  createdAt: Date
}
