import type { User, ReturnBatch, Return, Purchase, Product, ProductVariantAssignment, ProductVariant, ColorVariant, SizeVariant, CustomVariantType } from "@prisma/client"

export type ReturnBatchDetailWithRelations = ReturnBatch & {
  admin: User
  returns: (Return & {
    purchase: Purchase & {
      product: Product
      productVariantAssignment?: ProductVariantAssignment & {
        productVariant: ProductVariant & {
          color?: ColorVariant | null
          size?: SizeVariant | null
          customType?: CustomVariantType | null
        }
      } | null
    }
  })[]
}
