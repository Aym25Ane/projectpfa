import type {
  ColorVariant,
  CustomVariantType,
  Product,
  ProductVariant,
  ProductVariantAssignment,
  Purchase,
  Return,
  ReturnBatch,
  SizeVariant,
  User,
} from "@prisma/client"

export type ReturnBatchWithRelations = ReturnBatch & {
  admin: User
  returns: (Return & {
    purchase: Purchase & {
      product: Product
      productVariantAssignment?:
        | (ProductVariantAssignment & {
            productVariant: ProductVariant & {
              color?: ColorVariant | null
              size?: SizeVariant | null
              customType?: CustomVariantType | null
            }
          })
        | null
    }
  })[]
  _count: {
    returns: number
  }
}

export type ReturnWithRelations = Return & {
  purchase: Purchase & {
    product: Product
    productVariantAssignment?:
      | (ProductVariantAssignment & {
          productVariant: ProductVariant & {
            color?: ColorVariant | null
            size?: SizeVariant | null
            customType?: CustomVariantType | null
          }
        })
      | null
  }
}

// Types for the return process
export type ReturnItem = {
  purchaseId: number
  productId: number
  productVariantAssignmentId: number | null
  productName: string
  variantName: string
  originalQuantity: number
  returnedQuantity: number // Already returned from previous returns
  availableQuantity: number // Available to return
  quantity: number // Quantity to return in this batch
  unitPrice: number // Original purchase price per unit
  totalPrice: number // quantity * unitPrice
  reason?: string
}

export type ReturnCart = {
  items: ReturnItem[]
  totalPrice: number
  notes?: string
}
