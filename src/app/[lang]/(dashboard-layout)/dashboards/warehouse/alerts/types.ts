// Warehouse stock alerts related types
export interface AlertProduct {
  id: number
  name: string
  code: string
  categoryName: string
  wareHousePrice: number
  image?: string
  totalQuantity: number
  availableQuantity: number
  reservedQuantity: number
  alertLevel: AlertLevel
  variants: AlertVariant[]
}

export interface AlertVariant {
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
  alertLevel: AlertLevel
}

export interface AlertsSearchParams {
  search?: string
  category?: string
  alertLevel?: "all" | "low-stock" | "out-of-stock"
  page?: string
  limit?: string
  sort?: string
  order?: "asc" | "desc"
}

export interface AlertsFilters {
  search: string
  category: string
  alertLevel: "all" | "low-stock" | "out-of-stock"
  sort: string
  order: "asc" | "desc"
}

export interface AlertsSummary {
  totalProducts: number
  lowStockCount: number
  outOfStockCount: number
  criticalAlerts: number
  totalValue: number
}

export type AlertLevel = "out-of-stock" | "low-stock" | "normal"
