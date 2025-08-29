import type { Warehouse } from "@prisma/client"

// Warehouse overview types for main dashboard
export type WarehouseWithManager = Warehouse & {
  manager: {
    firstName: string
    lastName: string
    email: string
  }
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

export interface StockMovementHistory {
  id: number
  type: 'IN' | 'OUT' | 'TRANSFER' | 'ADJUSTMENT'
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
