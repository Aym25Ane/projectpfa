import type { SellerDashboardDictionary } from "@/types"
import type {
  Customer,
  DeliveryFee,
  Order,
  OrderItem,
  ProductVariantAssignment,
  WarehouseStock,
} from "@prisma/client"

// Edit dictionary type — reuses the orders.edit section from seller dictionary
export type EditOrderDictionary = SellerDashboardDictionary["orders"]["edit"]

// Create dictionary type — reuses the orders.create section for sub-components
export type CreateOrderDictionary =
  SellerDashboardDictionary["orders"]["create"]

// Extended order type for editing with all necessary relations
export type OrderForEdit = Order & {
  finalPrice: number // Calculated field: totalPrice + deliveryFeeAmount
  customer: Customer
  seller: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  fulfillmentWarehouse: {
    id: number
    name: string
    city: string
    address: string
  }
  deliveryFee: {
    id: number
    city: string
    fee: number
  }
  orderItems: Array<
    OrderItem & {
      productVariantAssignment: ProductVariantAssignment & {
        product: {
          id: number
          name: string
          code: string
          images: string[]
          sellingPrice: number
        }
        productVariant: {
          id: number
          name: string
          sku: string
        } | null
        warehouseStocks: Array<{
          id: number
          warehouseId: number
          quantity: number
          reservedQuantity: number
        }>
      }
      warehouseStock: {
        id: number
        warehouseId: number
        quantity: number
        reservedQuantity: number
      }
    }
  >
}

// Customer with order history for edit
export type CustomerForEdit = Customer & {
  orders: Array<{
    id: number
    orderNumber: string
    totalPrice: number
    finalPrice: number
    status: string
    paymentStatus: string
    createdAt: Date
    orderItems: Array<{
      quantity: number
    }>
  }>
  stats: {
    totalOrders: number
    totalSpent: number
    totalItems: number
  }
}

// Warehouse stock with product details for edit
export type WarehouseStockForEdit = WarehouseStock & {
  productVariantAssignment: ProductVariantAssignment & {
    product: {
      id: number
      name: string
      code: string
      images: string[]
      sellingPrice: number
      categoryId: number
      status: string
    }
    productVariant: {
      id: number
      name: string
      sku: string
    } | null
  }
}

// Order cart item for editing
export interface EditOrderCartItem {
  id: string
  orderItemId?: number // For existing items
  productId: number
  variantAssignmentId: number
  warehouseStockId: number
  productName: string
  variantDetails: string
  productCode: string
  sellingPrice: number
  customPrice: number // Current price (can be edited)
  quantity: number
  availableStock: number
  imageUrl?: string
  addedAt: Date
  addMethod: "SCANNER" | "MANUAL" | "EXISTING"
  isExisting: boolean
  isModified: boolean
  isRemoved: boolean
}

// Order cart for editing
export interface EditOrderCart {
  items: EditOrderCartItem[]
  totalItems: number
  totalValue: number
  warehouseId: number
  warehouseName: string
  originalOrderId: number
}

// Edit step props
export interface EditStepProps {
  orderId: number
  order: OrderForEdit
  isWarehouseContext?: boolean
  isSellerContext?: boolean
  dictionary?: EditOrderDictionary
  createDictionary?: CreateOrderDictionary
}

// Product selection step props for edit
export interface EditProductSelectionStepProps extends EditStepProps {
  mode: "scanner" | "manual"
}

// Customer info step props for edit
export interface EditCustomerInfoStepProps extends EditStepProps {
  deliveryFees: DeliveryFee[]
}

// Order summary for edit
export interface EditOrderSummary {
  originalItems: number
  newItems: number
  modifiedItems: number
  removedItems: number
  totalItems: number
  originalValue: number
  newValue: number
  totalValue: number
  orderTotal: number
  deliveryFee: number
  finalTotal: number
}

// QR scan result for edit
export interface EditQRScanResult {
  productId: number
  variantAssignmentId: number
  warehouseStockId: number
  productName: string
  productCode: string
  variantDetails: string
  sellingPrice: number
  availableStock: number
  imageUrl?: string
}

// Manual item selection for edit
export interface EditManualItemSelection {
  productId: number
  variantAssignmentId: number
  warehouseStockId: number
  productName: string
  productCode: string
  variantDetails: string
  sellingPrice: number
  quantity: number
  availableStock: number
  imageUrl?: string
}

// Search params for edit page
export interface EditPageSearchParams {
  step: "1" | "2" | "3"
  mode: "scanner" | "manual"
}

// Edit progress state
export interface EditProgressState {
  currentStep: number
  productsModified: boolean
  customerModified: boolean
  hasChanges: boolean
}
