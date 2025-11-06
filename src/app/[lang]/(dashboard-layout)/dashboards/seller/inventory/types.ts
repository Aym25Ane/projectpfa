// Seller inventory related types - adapted from admin warehouse stock types
export interface SellerInventoryProduct {
  id: number
  name: string
  code: string
  categoryName: string
  buyPrice: number
  sellingPrice: number // Final price for the seller after special pricing adjustments
  baseSellingPrice: number
  specialSellerPrice?: number | null
  oldPrice?: number | null
  ratingStars: number
  image?: string
  totalQuantity: number
  availableQuantity: number
  reservedQuantity: number
  variantCount: number
  variants: SellerInventoryVariant[]
  engagement: {
    likeCount: number
    commentCount: number
    viewerLiked: boolean
  }
}

export interface SellerInventoryVariant {
  variantAssignmentId: number
  variantId: number
  variantName: string
  sku: string
  colorName?: string
  sizeName?: string
  customType?: string
  customValue?: string
  quantity: number
  reservedQuantity: number
  availableQuantity: number
  lastMovementAt?: Date
}

export interface WarehouseForSeller {
  id: number
  name: string
  address: string
  city: string
  managerName: string
  managerEmail: string
  isActive: boolean
  stats: {
    totalProducts: number
    totalVariants: number
    totalQuantity: number
    availableQuantity: number
    reservedQuantity: number
    totalInventoryValue: number // Based on selling price (what seller pays)
    lowStockCount: number
    outOfStockCount: number
  }
}

export interface SellerInventorySearchParams {
  warehouseId?: string
  search?: string
  category?: string
  stockLevel?: "all" | "in-stock" | "low-stock" | "out-of-stock"
  page?: string
  limit?: string
  sort?: string
  order?: "asc" | "desc"
}
