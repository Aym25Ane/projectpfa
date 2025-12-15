import type {
  Category,
  ColorVariant,
  CustomVariantType,
  Customer,
  LoyaltyCard,
  POSPaymentMethod,
  POSSale,
  POSSaleItem,
  Product,
  ProductVariant,
  ProductVariantAssignment,
  SizeVariant,
  Warehouse,
  WarehouseStock,
} from "@prisma/client"

// ================================
// POS Payment Method (from Prisma enum)
// ================================
export type { POSPaymentMethod, POSSaleStatus } from "@prisma/client"

// TODO: Replace with Prisma generated enum once migrations are applied
export type POSCartHoldStatus = "ACTIVE" | "CONVERTED" | "CANCELLED" | "EXPIRED"

// ================================
// Pricing Modes
// ================================

export type POSPriceMode = "customer" | "bulk"

// ================================
// Product Types
// ================================

// Product with complete variant information
export type POSProduct = Product & {
  category: Category
  productVariantAssignments: (ProductVariantAssignment & {
    productVariant: ProductVariant & {
      color: ColorVariant | null
      size: SizeVariant | null
      customType: CustomVariantType | null
    }
    warehouseStocks: (WarehouseStock & {
      warehouse: Warehouse
    })[]
  })[]
}

// ================================
// Cart Types
// ================================

// Cart item structure
export interface CartItem {
  id: string // Unique ID for cart item
  productId: number
  productVariantAssignmentId: number
  productName: string
  variantName: string
  sku: string
  quantity: number
  price: number
  customerPrice: number
  bulkPrice: number
  totalPrice: number
  availableQuantity: number
  warehouseStockId: number
  imageUrl?: string // Optional product image
}

// Cart state
export interface CartState {
  items: CartItem[]
  totalItems: number
  totalPrice: number
}

// ================================
// Cart Hold Types
// ================================

export interface CartHoldItemInput {
  productId: number
  productVariantAssignmentId: number
  warehouseStockId: number
  quantity: number
  unitPrice: number
  customerPrice: number
  bulkPrice: number
  productName: string
  variantName: string
  sku: string
  imageUrl?: string
}

export interface POSCartHoldItemSnapshot {
  id: number
  holdId: string
  productId: number
  productVariantAssignmentId: number
  warehouseStockId: number
  quantity: number
  unitPrice: number
  customerPrice: number
  bulkPrice: number
  productName: string
  variantName: string
  sku: string
  imageUrl?: string | null
  availableQuantity: number
  createdAt: Date
  updatedAt: Date
}

export interface POSCartHoldWithItems {
  id: string
  holdNumber: string
  warehouseId: number
  cashierId: string
  customerName?: string | null
  customerPhone?: string | null
  notes?: string | null
  status: POSCartHoldStatus
  expiresAt?: Date | null
  convertedAt?: Date | null
  createdAt: Date
  updatedAt: Date
  items: POSCartHoldItemSnapshot[]
}

export interface SaveCartHoldPayload {
  holdId?: string
  customerName?: string
  customerPhone?: string
  notes?: string
  expiresInMinutes?: number
  items: CartHoldItemInput[]
}

export interface POSCartHoldActionResult {
  success: boolean
  data?: POSCartHoldWithItems
  error?: string
}

export interface POSCartHoldListResult {
  success: boolean
  data?: POSCartHoldWithItems[]
  error?: string
}

// ================================
// Customer Types
// ================================

// Customer information for POS sale
export interface POSCustomer {
  id?: number
  phone: string
  name?: string
  orderCount?: number
  // Loyalty info
  loyaltyCard?: {
    id: string
    cardNumber: string
    currentBalance: number
    isActive: boolean
  } | null
}

// ================================
// POS Sale Types (NEW - using POSSale table)
// ================================

// Sale creation payload
export interface CreatePOSSaleData {
  customer?: {
    id?: number
    name?: string
    phone?: string
  }
  items: Array<{
    productId: number
    productVariantAssignmentId: number
    warehouseStockId: number
    quantity: number
    unitPrice: number
    productName: string
    variantName: string
    sku: string
  }>
  paymentMethod: POSPaymentMethod
  discountAmount?: number
  discountReason?: string
  loyaltyPointsToUse?: number
  notes?: string
  cartHoldId?: string
}

// Sale with complete information for receipt
export type POSSaleWithDetails = POSSale & {
  items: (POSSaleItem & {
    product: Product
    productVariantAssignment: ProductVariantAssignment & {
      productVariant: ProductVariant & {
        color: ColorVariant | null
        size: SizeVariant | null
        customType: CustomVariantType | null
      }
    }
  })[]
  customer: Customer | null
  warehouse: Warehouse
  cashier: {
    id: string
    firstName: string
    lastName: string
  }
}

// Sale result from createPOSSale action
export interface POSSaleResult {
  success: boolean
  data?: POSSaleWithDetails
  error?: string
}

// ================================
// QR/Barcode Types
// ================================

// QR Code scan result
export interface QRScanResult {
  success: boolean
  data?: {
    productId: number
    variantAssignmentId?: number
    sku?: string
  }
  error?: string
}

// ================================
// Search/Filter Types
// ================================

// Product search and filter parameters
export interface ProductSearchParams {
  search?: string
  categoryId?: number
  page?: number
  perPage?: number
}

// ================================
// UI State Types
// ================================

// Variant selection state
export interface VariantSelection {
  colorId?: number
  sizeId?: number
  customTypeId?: number
  customValue?: string
}

// Touch interaction states
export interface TouchInteractionState {
  isPressed: boolean
  pressStartTime: number
}

// Add to cart result
export interface AddToCartResult {
  success: boolean
  wasUpdated: boolean
  wasMaxReached: boolean
  newQuantity: number
}

// ================================
// Loyalty Types
// ================================

export interface LoyaltyInfo {
  card: LoyaltyCard | null
  pointsToEarn: number // Points that would be earned from current cart
  maxRedeemablePoints: number // Max points that can be redeemed
  maxDiscount: number // Max discount from points
}
