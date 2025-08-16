import type { User, PurchaseBatch, Purchase, Product, ProductVariantAssignment, ProductVariant, ColorVariant, SizeVariant, CustomVariantType } from "@prisma/client"

export type PurchaseBatchWithRelations = PurchaseBatch & {
  admin: User
  purchases: (Purchase & {
    product: Product
    productVariantAssignment?: ProductVariantAssignment & {
      productVariant: ProductVariant & {
        color?: ColorVariant | null
        size?: SizeVariant | null
        customType?: CustomVariantType | null
      }
    } | null
  })[]
  _count: {
    purchases: number
  }
}

export type PurchaseWithRelations = Purchase & {
  product: Product
  productVariantAssignment?: ProductVariantAssignment & {
    productVariant: ProductVariant & {
      color?: ColorVariant | null
      size?: SizeVariant | null
      customType?: CustomVariantType | null
    }
  } | null
}
