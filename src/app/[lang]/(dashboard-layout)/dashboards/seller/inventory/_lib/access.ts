import { db } from "@/lib/prisma"
import {
  buildProductVisibilityWhere,
  loadSellerVisibilityContext,
} from "@/lib/seller-visibility"

export async function ensureSellerProductAccess(
  productId: number,
  userId: string
) {
  const sellerContext = await loadSellerVisibilityContext(userId)

  const product = await db.product.findFirst({
    where: {
      id: productId,
      ...buildProductVisibilityWhere(sellerContext),
    },
    select: { id: true },
  })

  return Boolean(product)
}
