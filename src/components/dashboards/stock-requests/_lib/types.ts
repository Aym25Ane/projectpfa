import type { StockRequest } from "@prisma/client"

// Type representing exactly what the query returns
export type StockRequestTableData = StockRequest & {
  requester: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  sourceWarehouse: {
    id: number
    name: string
    city: string
  } | null
  requestingWarehouse: {
    id: number
    name: string
    city: string
  }
  reviewer: {
    id: string
    firstName: string
    lastName: string
    email: string
  } | null
  items: {
    id: number
    requestedQuantity: number
    approvedQuantity: number | null
    productVariantAssignment: {
      id: number
      product: {
        id: number
        name: string
      }
      productVariant: {
        id: number
        name: string
        sku: string
      }
    }
  }[]
}

export type StockRequestRowAction = {
  row: any
  variant:
    | "view"
    | "update"
    | "delete"
    | "approve"
    | "reject"
    | "fulfill"
    | "review"
    | "complete"
    | "partial"
}

export type StockRequestTableContext = "admin" | "warehouse"

export interface StockRequestTableConfig {
  context: StockRequestTableContext
  baseUrl: string
  showAdminActions: boolean
  showWarehouseActions: boolean
  filterByWarehouse?: number // For warehouse context - filter to specific warehouse
  title: string
  description: string
}

export interface StockRequestFilterCounts {
  statusCounts: Record<string, number>
  priorityCounts: Record<string, number>
  sourceTypeCounts: Record<string, number>
}

export interface StockRequestFilterOptions {
  requestingWarehouses: Array<{
    id: number
    name: string
    city: string
  }>
  sourceWarehouses: Array<{
    id: number
    name: string
    city: string
  }>
}
