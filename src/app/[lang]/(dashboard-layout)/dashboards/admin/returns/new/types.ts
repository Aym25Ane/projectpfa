export type ReturnItem = {
  productId: number
  productVariantAssignmentId: number
  productName: string
  variantName: string
  barcode?: string
  availableQuantity: number
  quantity: number
  unitPrice: number
  totalPrice: number
  reason?: string
}

export type ReturnCart = {
  items: ReturnItem[]
  totalPrice: number
  notes?: string
}

export type VariantStockSummary = {
  productId: number
  productName: string
  productCode: string
  productImages: string[]
  totalAvailable: number
  variantCount: number
  averageUnitPrice: number
}

export type VariantStockDetail = {
  variantAssignmentId: number
  productId: number
  productName: string
  productCode: string
  variantName: string
  availableQuantity: number
  unitPrice: number
  lastPurchaseDate?: string
}

// QR scan result for returns
export type ReturnScanResult = {
  barcode: string
  success: boolean
  message: string
  returnItem?: ReturnItem
}
