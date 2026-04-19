import type { OrderStatus, PaymentMethod } from "@prisma/client"

// Order cart item (similar to purchase cart but for sales)
export interface OrderCartItem {
  id: string
  productId: number
  variantAssignmentId: number
  warehouseStockId: number
  productName: string
  variantDetails: string
  productCode: string
  buyPrice: number // Admin's buy/cost price for the product
  sellingPrice: number // Admin's selling price to sellers
  customPrice: number // Price that seller sets for customer
  quantity: number
  availableStock: number
  imageUrl?: string
  addedAt: Date
  addMethod: "SCANNER" | "MANUAL"
}

// Order cart state
export interface OrderCart {
  items: OrderCartItem[]
  totalItems: number
  totalValue: number
  warehouseId?: number
  warehouseName?: string
}

// QR scan result for orders
export interface OrderScanResult {
  success: boolean
  item?: OrderCartItem
  error?: string
  isDuplicate?: boolean
}

// Customer information
export interface CustomerInfo {
  id?: number
  name: string
  phone: string
  address: string
  city: string
  cityId?: number
  notes?: string
  deliveryFeeId?: number
  deliveryFee?: number
  routedWarehouseId?: number
  routedWarehouseName?: string
  routedDeliveryType?: "LOCAL" | "INTER_CITY"
  routedIsLocal?: boolean
  pricingPolicyId?: number | null
  pricingSource?: "CITY_POLICY" | "CITY_WAREHOUSE_OVERRIDE"
  riskDecision?: "NORMAL" | "FORCE_CONFIRMED"
  riskReasons?: string[]
}

// Customer with order history
export interface CustomerWithHistory {
  id: number
  name: string
  phone: string
  isBlacklisted: boolean
  blacklistReason?: string | null
  totalOrders: number
  totalSpent: number
  orderCountsByStatus?: {
    NOT_CONFIRMED: number
    FORCE_CONFIRMED: number
    CONFIRMED: number
    IN_DELIVERY: number
    COMPLETED: number
    RETURNED: number
    CANCELLED: number
  }
  returnedBreakdown?: Array<{
    status: string
    count: number
  }>
  riskDecision?: "NORMAL" | "FORCE_CONFIRMED"
  riskReasons?: string[]
  lastOrderAt?: Date
  recentOrders: Array<{
    id: number
    orderNumber: string
    totalPrice: number
    finalPrice: number
    status: OrderStatus
    createdAt: Date
  }>
}

// Delivery fee information
export interface DeliveryFeeInfo {
  id: number
  city: string
  cityId?: number | null
  fee: number
  warehouseId: number | null
  isDefault?: boolean
  reference?: string
}

// Order creation data
export interface CreateOrderData {
  warehouseId?: number
  destinationCityId?: number
  pricingPolicyId?: number | null
  pricingSource?: "CITY_POLICY" | "CITY_WAREHOUSE_OVERRIDE"
  customerId?: number // If existing customer
  customerInfo: CustomerInfo // If new customer
  items: OrderCartItem[]
  deliveryFeeId?: number
  deliveryFeeAmount?: number
  paymentMethod: PaymentMethod
  notes?: string
}

// Warehouse with available stock (for order creation)
export interface WarehouseForOrder {
  id: number
  name: string
  city: string
  address: string
  managerName: string
  totalProducts: number
  isActive: boolean
}

// Product stock info for orders (matching warehouse stock format)
export interface ProductStockForOrder {
  id: number
  name: string
  code: string
  categoryName: string
  sellingPrice: number
  image?: string
  totalQuantity: number
  availableQuantity: number
  reservedQuantity: number
  variantCount: number
}

// Search params for order creation
export interface OrderCreationSearchParams {
  warehouseId?: string
  step?: "1" | "2" | "3" // warehouse -> products -> customer-info
  mode?: "scanner" | "manual"
}

// Order creation mode
export interface OrderCreationMode {
  mode: "SCANNER" | "MANUAL"
}

// Manual product selection for orders
export interface ManualOrderItem {
  productId: number
  variantAssignmentId: number
  warehouseStockId: number
  quantity: number
}

// Order creation result
export interface OrderCreationResult {
  success: boolean
  orderId?: number
  orderIds?: number[]
  orderNumber?: string
  orderNumbers?: string[]
  splitCount?: number
  splitGroupId?: string
  totalItems?: number
  totalValue?: number
  deliveryFeeAmount?: number
  status?: "NOT_CONFIRMED" | "FORCE_CONFIRMED" | "CONFIRMED"
  riskDecision?: "NORMAL" | "FORCE_CONFIRMED"
  riskReasons?: string[]
  error?: string
  message?: string
}

// Activity log for order creation
export interface OrderActivityLogEntry {
  id: string
  timestamp: Date
  type:
    | "SCAN"
    | "MANUAL_ADD"
    | "REMOVE"
    | "UPDATE"
    | "ERROR"
    | "CUSTOMER_LOOKUP"
  message: string
  productName?: string
  variantDetails?: string
  quantity?: string
  customerPhone?: string
  error?: string
}

// Warehouse selection step
export interface WarehouseSelectionStep {
  selectedWarehouseId?: number
  warehouses: WarehouseForOrder[]
}

// Product selection step
export interface ProductSelectionStep {
  selectedWarehouseId: number
  cart: OrderCart
  mode: OrderCreationMode
}

// Customer information step
export interface CustomerInfoStep {
  cart: OrderCart
  customer?: CustomerWithHistory
  deliveryFees: DeliveryFeeInfo[]
  selectedDeliveryFeeId?: number
}
