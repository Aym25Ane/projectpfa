import type {
  ColorVariant,
  CustomVariantType,
  Product,
  ProductVariant,
  ProductVariantAssignment,
  Purchase,
  PurchaseBatch,
  SizeVariant,
  User,
} from "@prisma/client"

export type PurchaseBatchWithRelations = PurchaseBatch & {
  admin: User
  purchases: (Purchase & {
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
  })[]
  _count: {
    purchases: number
  }
}

export type PurchaseWithRelations = Purchase & {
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
