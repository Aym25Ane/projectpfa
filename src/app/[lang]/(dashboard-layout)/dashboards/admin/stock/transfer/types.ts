// Transfer-related types
export interface TransferCartItem {
  productId: number
  variantAssignmentId: number
  productName: string
  productCode: string
  variantName: string
  quantity: number
  availableStock: number
  reservedQuantity: number
  image?: string
  buyPrice: number
  addedAt: Date
}

export interface TransferCart {
  items: TransferCartItem[]
  totalItems: number
  totalQuantity: number
  lastUpdated: Date
  sessionId: string
}

export interface TransferProduct {
  id: number
  name: string
  code: string
  categoryName: string
  buyPrice: number
  image: string | undefined
  totalAvailable: number
  totalReserved: number
  variants: TransferProductVariant[]
}

export interface TransferProductVariant {
  variantAssignmentId: number
  variantId: number
  variantName: string
  colorName?: string
  sizeName?: string
  customType?: string
  customValue?: string
  availableQuantity: number
  reservedQuantity: number
  colorHex?: string
}

export interface Warehouse {
  id: number
  name: string
  address: string
  city: string
  managerName: string
  isActive: boolean
}

export interface TransferSearchParams {
  search?: string
  category?: string
  page?: string
  limit?: string
  lowStock?: string
  availableOnly?: string
}

export interface TransferFormData {
  warehouseId: number
  items: TransferItemData[]
  notes?: string
  purchaseLinks?: PurchaseTransferLink[]
}

export interface TransferItemData {
  variantAssignmentId: number
  quantity: number
}

export interface PurchaseTransferLink {
  purchaseId: number
  variantAssignmentId: number
  quantity: number
}

export interface TransferResult {
  success: boolean
  transferId?: string
  message?: string
  error?: string
}

export interface StockMovementHistory {
  id: string
  type: string
  quantity: number
  fromLocation?: string
  toLocation?: string
  fromWarehouse?: {
    name: string
    city: string
  }
  toWarehouse?: {
    name: string
    city: string
  }
  user: {
    firstName: string
    lastName: string
    email: string
  }
  notes?: string
  createdAt: Date
}
