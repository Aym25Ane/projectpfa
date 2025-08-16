import type { User, PurchaseBatch, Purchase, Product, ProductVariantAssignment, ProductVariant, ColorVariant, SizeVariant, CustomVariantType } from "@prisma/client"

export type PurchaseBatchDetailWithRelations = PurchaseBatch & {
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
}
