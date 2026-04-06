import type {
  ColorVariant,
  CustomVariantType,
  ProductStatus,
  ProductVariant,
  SizeVariant,
  VariantType,
} from "@prisma/client"

// Main product detail type with all necessary relations
export interface ProductCommentDetail {
  id: number
  content: string
  createdAt: Date
  viewerCanDelete: boolean
  author: {
    id: string
    name: string
    avatar: string | null
  }
}

export interface ProductFeedbackSummary {
  likeCount: number
  commentCount: number
  likedByViewer: boolean
  comments: ProductCommentDetail[]
}

export interface ProductDetail {
  id: number
  name: string
  code: string
  description: string | null
  images: string[]
  video: string | null
  status: ProductStatus
  variantType: VariantType
  sellerCost: number // Final price the seller pays after special pricing adjustments
  baseSellingPrice: number
  specialSellerPrice?: number | null
  oldPrice?: number | null
  ratingStars: number
  category: {
    id: number
    name: string
    slug: string
  }
  variants: ProductVariantDetail[]
  totalStock: number
  availableStock: number
  warehouseScopes: WarehouseScopeOption[]
  selectedWarehouseId?: number
  selectedWarehouseName?: string | null
  feedback: ProductFeedbackSummary
}

export interface WarehouseScopeOption {
  id: number
  name: string
  city: string
}

// Product variant with stock information
export interface ProductVariantDetail {
  variantAssignmentId: number
  variantId: number
  sku: string | null
  barcode: string | null
  variant: ProductVariant & {
    colorVariant: ColorVariant | null
    sizeVariant: SizeVariant | null
    customVariantType: CustomVariantType | null
  }
  stocks: WarehouseStockInfo[]
}

// Warehouse stock information
export interface WarehouseStockInfo {
  warehouseId: number
  warehouse?: {
    id: number
    name: string
    city: string
  }
  quantity: number
  reservedQuantity: number
  availableQuantity: number
  lastMovementAt: Date | null
}

// Props for product detail components
export interface ProductHeaderProps {
  product: ProductDetail
}

export interface ProductImageGalleryProps {
  images: string[]
  video: string | null
  productName: string
}

export interface ProductInfoProps {
  product: ProductDetail
}

export interface ProductVariantsProps {
  product: ProductDetail
  scopeLabel?: string
  allWarehousesLabel?: string
  warehousePrefix?: string
  selectorLabel?: string
}

export interface ProductStockProps {
  product: ProductDetail
  warehouseId?: number
}

// Variant selection states
export interface VariantSelection {
  colorId?: number
  sizeId?: number
  customValues?: Record<string, string>
}

// Stock level indicators
export type StockLevel =
  | "out-of-stock"
  | "low-stock"
  | "in-stock"
  | "high-stock"

export interface StockLevelInfo {
  level: StockLevel
  quantity: number
  available: number
  reserved: number
  color: string
  label: string
}
