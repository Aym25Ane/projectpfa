import type { ProductStatus, VariantType } from "@prisma/client"

export interface ScannedItem {
  id: string
  productId: number
  variantAssignmentId: number
  productName: string
  variantDetails: string
  productCode: string
  buyPrice: number
  quantity: number
  provider: string
  imageUrl?: string
  addedAt: Date
  addMethod: 'SCANNER' | 'MANUAL'
}

export interface PurchaseCart {
  items: ScannedItem[]
  totalItems: number
  totalValue: number
  providers: string[]
}

export interface ScanResult {
  success: boolean
  item?: ScannedItem
  error?: string
  isDuplicate?: boolean
}

export interface ProductSearchFilters {
  search?: string
  categoryId?: number
  providerId?: string
  status?: ProductStatus
  variantType?: VariantType
  priceMin?: number
  priceMax?: number
  dateFrom?: Date
  dateTo?: Date
  page?: number
  pageSize?: number
}

export interface ManualSelectionItem {
  productId: number
  variantAssignmentId: number
  quantity: number
}

export interface ProductWithVariants {
  id: number
  name: string
  code: string
  buyPrice: number
  sellingPrice: number
  images: string[]
  status: ProductStatus
  variantType: VariantType
  category: {
    id: number
    name: string
  }
  productVariantAssignments: Array<{
    id: number
    isActive: boolean
    productVariant: {
      id: number
      name: string
      sku: string
      color?: {
        id: number
        name: string
        hexCode?: string
      }
      size?: {
        id: number
        name: string
      }
      customType?: {
        id: number
        name: string
      }
      customValue?: string
    }
  }>
}

export interface PurchaseMode {
  mode: 'SCANNER' | 'MANUAL'
}

export interface ActivityLogEntry {
  id: string
  timestamp: Date
  type: 'SCAN' | 'MANUAL_ADD' | 'REMOVE' | 'UPDATE' | 'ERROR'
  message: string
  productName?: string
  variantDetails?: string
  quantity?: number
  error?: string
}

export interface PurchaseBatchResult {
  success: boolean
  batchId?: number
  totalItems?: number
  totalValue?: number
  error?: string
  message?: string
}
