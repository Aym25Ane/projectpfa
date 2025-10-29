import type {
  Category,
  Product,
  ProductSellerPrice,
  ProductVariant,
  ProductVariantAssignment,
  SellerType,
  VariantType,
} from "@prisma/client"

// Product variant with relations type - same as creation
export type ProductVariantWithRelations = ProductVariant & {
  color?: { id: number; name: string; hexCode?: string | null } | null
  size?: { id: number; name: string } | null
  customType?: { id: number; name: string } | null
}

// Extended product type with full relations for editing
export interface SpecialSellerPriceDetail extends ProductSellerPrice {
  seller: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
}

export type ProductWithRelations = Product & {
  category: Category
  productVariantAssignments: (ProductVariantAssignment & {
    productVariant: ProductVariantWithRelations
    // Critical relationship flags
    _count: {
      warehouseStocks: number
      purchases: number
      orderItems: number
      stockMovements: number
      barcodes: number
    }
    mainStock: any | null // Flexible type for mainStock relation
  })[]
  specialSellerPrices: SpecialSellerPriceDetail[]
}

// Edit form data - extends creation but with different validation rules
export interface EditProductFormData {
  id: number // Required for editing
  name: string
  code: string // Should be read-only if has relations
  providerId: string
  categoryId: number
  buyPrice: number
  sellingPrice: number
  oldPrice?: number
  posPrice: number
  wareHousePrice: number
  images: UploadedFile[]
  video?: UploadedFile[]
  description?: string
  ratingStars: number
  minimumSellerType: SellerType
  variantType: VariantType // Should be read-only if has variant assignments
  isPublic: boolean
  allowedSellerIds: string[]
  productVariantIds: number[]
  specialSellerPricing: SpecialSellerPricingInput[]

  // Edit-specific fields
  existingVariantAssignments: EditableVariantAssignment[]
}

// Variant assignment with safety information
export interface EditableVariantAssignment {
  id: number
  productVariantId: number
  isActive: boolean
  canDelete: boolean // Based on relationships
  hasRelations: boolean // If any business relations exist
  relationSummary: {
    mainStock: number
    warehouseStocks: number
    purchases: number
    orderItems: number
    stockMovements: number
    barcodes: number
  }
  productVariant: ProductVariantWithRelations
}

// Form operation modes
export type FormMode = "create" | "edit"

// Options for dropdowns - simplified for edit mode
export interface ProductFormOptions {
  categories: Category[]
  providers?: { id: string; name: string }[] // Added providers
  sellers?: { id: string; firstName: string; lastName: string; email: string }[] // Added sellers
  colors?: any[] // Optional, will be populated when variant models are created
  sizes?: any[] // Optional, will be populated when variant models are created
  customTypes?: any[] // Optional, will be populated when variant models are created
}

// Uploaded file type (for file uploads) - same as creation
export interface UploadedFile {
  url: string
  name: string
  key: string
}

// Product variant selection item - same as creation
export interface ProductVariantCommandItem {
  id: number
  name: string
  sku: string
  description: string
  type: "color-size" | "custom" | "none"
  colorName?: string
  sizeName?: string
  customTypeName?: string
  customValue?: string
}

// Update product action result
export interface UpdateProductResult {
  success: boolean
  data?: any
  error?: string
  message?: string
  warnings?: string[] // For operations that succeeded but with warnings
}

export interface SpecialSellerPricingInput {
  sellerId: string
  price: number
}

// Variant operation types
export type VariantOperation =
  | { type: "add"; variantId: number }
  | { type: "remove"; assignmentId: number; force?: boolean }
  | { type: "activate"; assignmentId: number }
  | { type: "deactivate"; assignmentId: number }

// Batch variant operations
export interface BatchVariantOperations {
  productId: number
  operations: VariantOperation[]
}

// Edit form input type (simplified)
export type EditProductInput = {
  id: number
  name: string
  code: string
  providerId: string // Added providerId
  categoryId: number
  buyPrice: number
  sellingPrice: number
  oldPrice?: number
  posPrice: number
  wareHousePrice: number
  images: UploadedFile[]
  video?: UploadedFile[]
  description?: string
  ratingStars: number
  variantType: VariantType // Added variantType
  minimumSellerType: SellerType
  isPublic: boolean
  allowedSellerIds: string[]
  specialSellerPricing: SpecialSellerPricingInput[]
}

// Validation context for edit operations
export interface EditValidationContext {
  originalProduct: ProductWithRelations
  hasStockMovements: boolean
  hasOrders: boolean
  hasPurchases: boolean
  canChangeCode: boolean
  canChangeVariantType: boolean
}
