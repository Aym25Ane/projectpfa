import type { 
  ProductVariant,
  ColorVariant,
  SizeVariant,
  CustomVariantType
} from "@prisma/client"

// Product variant with all related data for display
export interface ProductVariantWithDetails extends ProductVariant {
  color?: ColorVariant | null
  size?: SizeVariant | null
  customType?: CustomVariantType | null
  _count?: {
    productAssignments: number
    warehouseStocks: number
    barcodes: number
    purchases: number
    orderItems: number
  }
}

// Available variant options for dropdowns
export interface VariantOptions {
  colors: ColorVariant[]
  sizes: SizeVariant[]
  customTypes: CustomVariantType[]
}

// For creating new product variants
export interface CreateProductVariantData {
  name: string
  sku: string
  colorId?: number
  sizeId?: number
  customTypeId?: number
  customValue?: string
}

// For updating existing product variants
export interface UpdateProductVariantData {
  id: number
  name: string
  sku: string
  colorId?: number
  sizeId?: number
  customTypeId?: number
  customValue?: string
}

// Form data for product variant creation/editing
export interface ProductVariantFormData {
  name: string
  sku: string
  variantType: 'color-size' | 'custom' | 'none'
  colorId?: number
  sizeId?: number
  customTypeId?: number
  customValue?: string
}

// Data table filters
export interface ProductVariantFilters {
  search?: string
  variantType?: 'color-size' | 'custom' | 'none'
  colorId?: number
  sizeId?: number
  customTypeId?: number
  createdAt?: [Date | undefined, Date | undefined]
}

// API response types
export interface ProductVariantsResponse {
  data: ProductVariantWithDetails[]
  totalCount: number
  pageCount: number
}

// For search and filter operations
export interface ProductVariantSearchParams {
  page?: string
  limit?: string
  search?: string
  variantType?: string
  colorId?: string
  sizeId?: string
  customTypeId?: string
  sort?: string
  createdAt?: string
}

// Command palette item for variant selection (for use in product creation)
export interface VariantCommandItem {
  id: number
  name: string
  sku: string
  description: string // Composite description of color/size/custom
  type: 'color-size' | 'custom' | 'none'
  colorName?: string
  sizeName?: string
  customTypeName?: string
  customValue?: string
}

// For creating variants on the fly (from command palette)
export interface CreateVariantOnFlyData {
  name: string
  sku: string
  colorId?: number
  sizeId?: number
  customTypeId?: number
  customValue?: string
}
