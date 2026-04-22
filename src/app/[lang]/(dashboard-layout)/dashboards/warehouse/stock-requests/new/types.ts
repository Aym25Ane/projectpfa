import type {
  StockRequestPriority,
  StockRequestSourceType,
} from "@prisma/client"

// Stock request cart item
export interface StockRequestCartItem {
  id: string
  productId: number
  variantAssignmentId: number
  stockId: number // warehouseStockId or mainStockId depending on source
  productName: string
  variantDetails: string
  productCode: string
  buyPrice: number
  requestedQuantity: number
  availableQuantity: number
  imageUrl?: string
  addedAt: Date
  addMethod: "SCANNER" | "MANUAL"
}

// Stock request cart state
export interface StockRequestCart {
  items: StockRequestCartItem[]
  totalItems: number
  sourceType?: StockRequestSourceType
  sourceWarehouseId?: number
  sourceWarehouseName?: string
}

// Source selection options
export interface StockSource {
  type: StockRequestSourceType
  id?: number // warehouse ID for WAREHOUSE type
  name: string
  description: string
  totalProducts: number
  isAvailable: boolean
}

// QR scan result for stock requests
export interface StockRequestScanResult {
  success: boolean
  item?: StockRequestCartItem
  error?: string
  isDuplicate?: boolean
}

// Stock request creation data
export interface CreateStockRequestData {
  sourceType: StockRequestSourceType
  sourceWarehouseId?: number
  priority: StockRequestPriority
  items: Array<{
    productVariantAssignmentId: number
    requestedQuantity: number
  }>
  notes?: string
}

// Warehouse available for stock requests
export interface WarehouseForStockRequest {
  id: number
  name: string
  city: string
  address: string
  managerName: string
  totalProducts: number
  isActive: boolean
}

// Product stock info for stock requests
export interface ProductStockForRequest {
  id: number
  name: string
  code: string
  categoryName: string
  buyPrice: number
  image?: string
  totalQuantity: number
  availableQuantity: number
  variantCount: number
}

// Stock request creation result
export interface StockRequestCreationResult {
  success: boolean
  requestId?: string
  requestNumber?: string
  totalItems?: number
  error?: string
  message?: string
}

// Activity log for stock request creation
export interface StockRequestActivityLogEntry {
  id: string
  timestamp: Date
  type: "SCAN" | "MANUAL_ADD" | "REMOVE" | "UPDATE" | "ERROR" | "SOURCE_SELECT"
  message: string
  productName?: string
  variantDetails?: string
  quantity?: string
  error?: string
}

// Source selection step
export interface SourceSelectionStep {
  selectedSourceType?: StockRequestSourceType
  selectedSourceWarehouseId?: number
  availableSources: StockSource[]
}

// Product selection step for stock requests
export interface ProductSelectionStep {
  sourceType: StockRequestSourceType
  sourceWarehouseId?: number
  cart: StockRequestCart
}

// Request details step
export interface RequestDetailsStep {
  cart: StockRequestCart
  priority: StockRequestPriority
  notes: string
}

// Search params for stock request creation
export interface StockRequestCreationSearchParams {
  sourceType?: string
  sourceWarehouseId?: string
  step?: "1" | "2" | "3" // source -> products -> details
  mode?: "scanner" | "manual"
}

// Stock request creation mode
export interface StockRequestCreationMode {
  mode: "SCANNER" | "MANUAL"
}

// Manual product selection for stock requests
export interface ManualStockRequestItem {
  productId: number
  variantAssignmentId: number
  stockId: number
  quantity: number
}
