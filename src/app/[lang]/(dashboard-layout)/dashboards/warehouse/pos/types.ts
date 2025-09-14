import type { 
  Product,
  ProductVariantAssignment,
  ProductVariant,
  WarehouseStock,
  Category,
  ColorVariant,
  SizeVariant,
  CustomVariantType,
  Customer,
  Order,
  OrderItem,
  Warehouse
} from "@prisma/client"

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

// Customer information for order
export interface POSCustomer {
  id?: number
  phone: string
  name?: string
  orderCount?: number
}

// Order creation payload
export interface CreatePOSOrderData {
  customer: POSCustomer
  items: Array<{
    productVariantAssignmentId: number
    warehouseStockId: number
    quantity: number
    price: number
  }>
  address: string
  deliveryFeeId: number
  paymentMethod: "CASH_ON_DELIVERY" | "CASH" | "CREDIT_CARD" | "DEBIT_CARD" | "BANK_TRANSFER" | "MOBILE_PAYMENT" | "CHEQUE"
  notes?: string
}

// Order with complete information for ticket
export type POSOrderWithDetails = Order & {
  orderItems: (OrderItem & {
    productVariantAssignment: ProductVariantAssignment & {
      product: Product
      productVariant: ProductVariant & {
        color: ColorVariant | null
        size: SizeVariant | null
        customType: CustomVariantType | null
      }
    }
  })[]
  customer: Customer
  fulfillmentWarehouse: Warehouse
}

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

// Product search and filter parameters
export interface ProductSearchParams {
  search?: string
  categoryId?: number
  page?: number
  perPage?: number
}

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
