export interface TransferHistoryItem {
  id: string
  quantity: number
  transferredAt: Date
  isNew: boolean // If transfer is within 24-48 hours
  notes?: string
  product: {
    id: number
    name: string
    code: string
    image?: string
    categoryName: string
  }
  variant: {
    id: number
    name: string
    colorName?: string
    sizeName?: string
    customType?: string
    customValue?: string
    colorHex?: string
  }
  transferredBy: {
    id: string
    name: string
  }
}

export interface TransferHistoryPagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface TransferHistorySearchParams {
  page: number
  limit: number
  search?: string
  category?: string
  period?: "24h" | "48h" | "week" | "month" | "all"
  newOnly?: boolean
}
