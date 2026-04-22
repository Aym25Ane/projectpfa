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

export type ReturnBatchDetailWithRelations = ReturnBatch & {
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
}
