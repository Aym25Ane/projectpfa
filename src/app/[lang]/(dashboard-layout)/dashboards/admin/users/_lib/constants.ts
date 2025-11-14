import { SellerType } from "@prisma/client"

export const SELLER_TYPE_LABELS: Record<SellerType, string> = {
  [SellerType.NORMAL]: "Normal",
  [SellerType.PRO]: "Pro",
  [SellerType.VIP]: "VIP",
}

export const SELLER_TYPE_OPTIONS = Object.values(SellerType).map(
  (sellerType) => ({
    value: sellerType,
    label: SELLER_TYPE_LABELS[sellerType],
  })
)
