import type { Category, ProductVariant, User, Product, ColorVariant, SizeVariant, CustomVariantType } from "@prisma/client"
import type { 
  SellerType, 
  VariantType 
} from "@prisma/client"

// Product variant with relations type
export type ProductVariantWithRelations = ProductVariant & {
  color?: { id: number; name: string; hexCode?: string | null } | null
  size?: { id: number; name: string; sortOrder: number } | null
  customType?: { id: number; name: string } | null
}

// Form data types
export interface CreateProductFormData {
  name: string
  code: string
  providerId: string
  categoryId: number
  buyPrice: number
  sellingPrice: number
  affiliatePrice: number
  wareHousePrice: number
  images: UploadedFile[]
  video?: UploadedFile[]
  description?: string
  minimumSellerType: SellerType
  variantType: VariantType
  isPublic: boolean
  allowedSellerIds: string[]
  productVariantIds: number[]
}

// Options for dropdowns
export interface ProductFormOptions {
  categories: Category[]
  providers: Array<Pick<User, 'id' | 'firstName' | 'lastName' | 'email'>>
  productVariants: ProductVariantWithRelations[]
  sellers: Array<Pick<User, 'id' | 'firstName' | 'lastName' | 'email'>>
  variantOptions: {
    colors: ColorVariant[]
    sizes: SizeVariant[]
    customTypes: CustomVariantType[]
  }
}

// Uploaded file type (for file uploads)
export interface UploadedFile {
  url: string
  name: string
  key: string
}

// Product variant selection item (for command palette)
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

// Create product action result
export interface CreateProductResult {
  success: boolean
  data?: Product
  error?: string
  message?: string
}
