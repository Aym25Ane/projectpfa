import type { Product, Category, ProductVariantAssignment, ProductVariant, ColorVariant, SizeVariant, CustomVariantType, VariantType, ProductStatus, SellerType } from "@prisma/client"

// Extended Product type with relations for table display
export interface ProductWithRelations extends Product {
  category: Category
  productVariantAssignments: Array<
    ProductVariantAssignment & {
      productVariant: ProductVariant & {
        color: ColorVariant | null
        size: SizeVariant | null
        customType: CustomVariantType | null
      }
    }
  >
  _count: {
    productVariantAssignments: number
  }
}

// For table operations
export interface ProductTableData extends ProductWithRelations {}

// Type for product counts by status
export interface ProductStatusCounts {
  [key: string]: number
}

// Type for product counts by category
export interface ProductCategoryCounts {
  [key: string]: number
}

// Type for product counts by variant type
export interface ProductVariantTypeCounts {
  [key: string]: number
}

// Type for product counts by seller type
export interface ProductSellerTypeCounts {
  [key: string]: number
}

// Search/filter schema types
export interface GetProductsInput {
  page: number
  per_page: number
  search?: string
  name?: string
  code?: string
  status?: string | string[]
  category?: string | string[]
  variantType?: string | string[]
  minimumSellerType?: string | string[]
  isPublic?: string | string[]
  sort?: string[]
  createdAt?: string[]
  buyPriceRange?: [number, number]
  sellingPriceRange?: [number, number]
}
