import type {
  ColorVariant,
  CustomVariantType,
  Product,
  ProductVariant,
  ProductVariantAssignment,
  Purchase,
  PurchaseBatch,
  SizeVariant,
  StockMovement,
  User,
  Warehouse,
} from "@prisma/client"

type PurchaseTransferMovement = StockMovement & {
  toWarehouse: Pick<Warehouse, "id" | "name" | "city"> | null
}

export type PurchaseBatchWithRelations = PurchaseBatch & {
  admin: User
  purchases: (Purchase & {
    product: Product
    stockMovements: PurchaseTransferMovement[]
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
  stockMovements: PurchaseTransferMovement[]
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
