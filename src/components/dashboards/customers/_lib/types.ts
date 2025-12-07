import type { Customer, LoyaltyCard } from "@prisma/client"

// Type representing exactly what the query returns
export type CustomerTableData = Customer & {
  loyaltyCard:
    | (LoyaltyCard & {
        _count: {
          transactions: number
        }
      })
    | null
  _count: {
    orders: number
    posSales: number
  }
  // Aggregated stats
  stats: {
    totalOrders: number
    totalPOSSales: number
    totalSpent: number
    loyaltyPoints: number
  }
}

export type CustomerRowAction = {
  row: CustomerTableData
  variant: "view" | "edit" | "blacklist" | "unblacklist" | "delete" | "loyalty"
}

export type CustomerTableContext = "admin" | "warehouse"

export interface CustomerTableConfig {
  context: CustomerTableContext
  baseUrl: string
  showAdminActions: boolean
  showWarehouseActions: boolean
  filterByWarehouse?: number // For warehouse context
  title: string
  description: string
}

export interface CustomerFilterCounts {
  totalCount: number
  blacklistedCount: number
  activeCount: number
  withLoyaltyCount: number
  withoutLoyaltyCount: number
}

// For customer detail view
export interface CustomerDetailData extends CustomerTableData {
  orders: {
    id: number
    orderNumber: string
    status: string
    totalPrice: number
    createdAt: Date
  }[]
  posSales: {
    id: string
    saleNumber: string
    status: string
    totalAmount: number
    paymentMethod: string
    createdAt: Date
  }[]
  loyaltyTransactions: {
    id: string
    type: string
    points: number
    description: string | null
    createdAt: Date
  }[]
}
