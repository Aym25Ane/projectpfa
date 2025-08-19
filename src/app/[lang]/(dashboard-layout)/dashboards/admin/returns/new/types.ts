import type { 
  Purchase,
  Product, 
  ProductVariantAssignment, 
  ProductVariant, 
  ColorVariant, 
  SizeVariant, 
  CustomVariantType 
} from "@prisma/client"

// Types for the return process
export type ReturnItem = {
  purchaseId: number
  productId: number
  productVariantAssignmentId: number | null
  productName: string
  variantName: string
  barcode?: string
  originalQuantity: number
  returnedQuantity: number  // Already returned from previous returns
  availableQuantity: number // Available to return
  quantity: number  // Quantity to return in this batch
  unitPrice: number  // Original purchase price per unit
  totalPrice: number  // quantity * unitPrice
  reason?: string
}

export type ReturnCart = {
  items: ReturnItem[]
  totalPrice: number
  notes?: string
}

// Purchase data with relations for scanning/selection
export type PurchaseWithRelations = Purchase & {
  product: Product
  productVariantAssignment?: ProductVariantAssignment & {
    productVariant: ProductVariant & {
      color?: ColorVariant | null
      size?: SizeVariant | null
      customType?: CustomVariantType | null
    }
  } | null
}

// QR scan result for returns
export type ReturnScanResult = {
  barcode: string // Keep as barcode for UI consistency, but it's actually QR code
  success: boolean
  message: string
  returnItem?: ReturnItem
}
