import type {
  Category,
  ColorVariant,
  CustomVariantType,
  Product,
  ProductVariant,
  ProductVariantAssignment,
  SizeVariant,
  WarehouseStock,
} from "@prisma/client"

// Main warehouse stock with complete relations
export type MainStockWithRelations = WarehouseStock & {
  productVariantAssignment: ProductVariantAssignment & {
    product: Product & {
      category: Category
    }
    productVariant: ProductVariant & {
      color: ColorVariant | null
      size: SizeVariant | null
      customType: CustomVariantType | null
    }
  }
}

// Product overview for cards
export type ProductStockOverview = {
  id: number
  name: string
  code: string
  image: string
  categoryName: string
  variantCount: number
  totalQuantity: number
  totalReserved: number
  availableQuantity: number
  stockStatus: StockStatus
  totalValue: number
  variants: ProductVariantStock[]
}

// Individual variant stock details
export type ProductVariantStock = {
  id: number
  variantAssignmentId: number
  variantName: string
  variantSku: string
  quantity: number
  reservedQuantity: number
  availableQuantity: number
  buyPrice: number
  stockValue: number
  // Color information for display
  color?: {
    name: string
    hexCode?: string
  }
  size?: {
    name: string
  }
}

// Stock statistics
export type StockStatistics = {
  totalItems: number
  totalProducts: number
  lowStockProducts: number
  outOfStockProducts: number
  totalValue: number
  totalReserved: number
  categoriesCount: number
}

// Stock status enum
export type StockStatus = "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK"

// Search and filter types
export interface MainStockSearchParams {
  page: number
  perPage: number
  search?: string
  category?: string[]
  status?: StockStatus[]
  sort?: string[]
}

// Component prop types
export interface ProductStockCardProps {
  product: ProductStockOverview
  onViewStock: (productId: number) => void
}

export interface StockStatisticsProps {
  statistics: StockStatistics
}

export interface ProductStockDialogProps {
  productId: number
  isOpen: boolean
  onClose: () => void
}

export interface MainStockProductsResult {
  data: ProductStockOverview[]
  pageCount: number
  total: number
  page: number
  perPage: number
}
