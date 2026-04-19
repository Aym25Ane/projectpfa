"use server"

import { revalidateTag } from "next/cache"
import { auth } from "@/auth"
import { z } from "zod"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import {
  buildProductVisibilityWhere,
  loadSellerVisibilityContext,
} from "@/lib/seller-visibility"

import { ensureSellerProductAccess } from "../../_lib/access"

async function revalidateInventoryCaches(productId: number, userId: string) {
  try {
    const warehouseAssignments = await db.warehouseStock.findMany({
      where: {
        productVariantAssignment: {
          productId,
        },
      },
      select: {
        warehouseId: true,
      },
      distinct: ["warehouseId"],
    })

    const warehouseIds = new Set<number>()
    for (const assignment of warehouseAssignments) {
      warehouseIds.add(assignment.warehouseId)
    }

    revalidateTag(`product-${productId}`)
    revalidateTag(`user-${userId}`)
    revalidateTag("seller-inventory")
    revalidateTag(`seller-${userId}`)

    warehouseIds.forEach((warehouseId) => {
      revalidateTag(`warehouse-${warehouseId}`)
    })
  } catch (error) {
    console.error("revalidateInventoryCaches error", error)
    revalidateTag(`product-${productId}`)
    revalidateTag(`user-${userId}`)
    revalidateTag("seller-inventory")
    revalidateTag(`seller-${userId}`)
  }
}

const commentSchema = z.object({
  productId: z.number().int().positive(),
  content: z
    .string()
    .trim()
    .min(1, "Comment is required")
    .max(500, "Comment is too long"),
})

const deleteSchema = z.object({
  productId: z.number().int().positive(),
  commentId: z.number().int().positive(),
})

export async function toggleProductLike(
  productIdInput: number,
  options?: { revalidate?: boolean }
) {
  await requirePermission("inventory:view")

  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: "unauthenticated" } as const
  }

  const productId = Number(productIdInput)
  if (!Number.isInteger(productId) || productId <= 0) {
    return { success: false, error: "invalid_product" } as const
  }

  const hasAccess = await ensureSellerProductAccess(productId, session.user.id)
  if (!hasAccess) {
    return { success: false, error: "not_found" } as const
  }

  const existingReaction = await db.productReaction.findUnique({
    where: {
      productId_userId: {
        productId,
        userId: session.user.id,
      },
    },
  })

  try {
    if (existingReaction) {
      await db.productReaction.delete({
        where: {
          productId_userId: {
            productId,
            userId: session.user.id,
          },
        },
      })
    } else {
      await db.productReaction.create({
        data: {
          productId,
          userId: session.user.id,
        },
      })
    }

    const likeCount = await db.productReaction.count({
      where: { productId },
    })

    const shouldRevalidate = options?.revalidate ?? true
    if (shouldRevalidate) {
      await revalidateInventoryCaches(productId, session.user.id)
    }

    return {
      success: true,
      liked: !existingReaction,
      likeCount,
    } as const
  } catch (error) {
    console.error("toggleProductLike error", error)
    return { success: false, error: "unknown" } as const
  }
}

export async function addProductComment(
  input: {
    productId: number
    content: string
  },
  options?: { revalidate?: boolean }
) {
  await requirePermission("inventory:view")

  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: "unauthenticated" } as const
  }

  const parsed = commentSchema.safeParse({
    productId: input.productId,
    content: input.content,
  })

  if (!parsed.success) {
    return { success: false, error: "validation" } as const
  }

  const { productId, content } = parsed.data

  const hasAccess = await ensureSellerProductAccess(productId, session.user.id)
  if (!hasAccess) {
    return { success: false, error: "not_found" } as const
  }

  try {
    const created = await db.productComment.create({
      data: {
        productId,
        userId: session.user.id,
        content,
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            image: true,
          },
        },
      },
    })

    const fullName = [created.user?.firstName, created.user?.lastName]
      .filter(Boolean)
      .join(" ")
      .trim()

    const commentCount = await db.productComment.count({
      where: { productId },
    })

    const shouldRevalidate = options?.revalidate ?? true
    if (shouldRevalidate) {
      await revalidateInventoryCaches(productId, session.user.id)
    }

    return {
      success: true,
      comment: {
        id: created.id,
        content: created.content,
        createdAt: created.createdAt,
        viewerCanDelete: true,
        author: {
          id: created.userId,
          name: fullName || created.user?.id || "",
          avatar: created.user?.image ?? null,
        },
      },
      commentCount,
    } as const
  } catch (error) {
    console.error("addProductComment error", error)
    return { success: false, error: "unknown" } as const
  }
}

export async function deleteProductComment(
  input: {
    productId: number
    commentId: number
  },
  options?: { revalidate?: boolean }
) {
  await requirePermission("inventory:view")

  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: "unauthenticated" } as const
  }

  const parsed = deleteSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: "validation" } as const
  }

  const { productId, commentId } = parsed.data

  const existing = await db.productComment.findUnique({
    where: { id: commentId },
    select: { id: true, userId: true, productId: true },
  })

  if (!existing || existing.productId !== productId) {
    return { success: false, error: "not_found" } as const
  }

  if (existing.userId !== session.user.id) {
    return { success: false, error: "forbidden" } as const
  }

  try {
    await db.productComment.delete({ where: { id: commentId } })

    const commentCount = await db.productComment.count({
      where: { productId },
    })

    const shouldRevalidate = options?.revalidate ?? true
    if (shouldRevalidate) {
      await revalidateInventoryCaches(productId, session.user.id)
    }

    return { success: true, commentCount } as const
  } catch (error) {
    console.error("deleteProductComment error", error)
    return { success: false, error: "unknown" } as const
  }
}

export async function getProductVariantsByWarehouse(
  productId: number,
  warehouseId?: number
) {
  await requirePermission("inventory:view")
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: "unauthorized" } as const
  }

  const sellerContext = await loadSellerVisibilityContext(session.user.id)
  const visibleWarehouses = await db.warehouse.findMany({
    where: {
      isActive: true,
      isVisibleToSeller: true,
    },
    select: { id: true },
  })
  const visibleWarehouseIds = visibleWarehouses.map((w) => w.id)

  if (visibleWarehouseIds.length === 0) {
    return { success: false, error: "no_warehouses" } as const
  }

  if (warehouseId !== undefined && !visibleWarehouseIds.includes(warehouseId)) {
    return { success: false, error: "invalid_warehouse" } as const
  }

  const product = await db.product.findFirst({
    where: {
      id: productId,
      ...buildProductVisibilityWhere(sellerContext),
    },
    select: {
      id: true,
      variantType: true,
      productVariantAssignments: {
        include: {
          productVariant: {
            include: {
              color: true,
              size: true,
              customType: true,
            },
          },
          warehouseStocks:
            warehouseId !== undefined
              ? {
                  where: { warehouseId },
                  include: {
                    warehouse: {
                      select: { id: true, name: true, city: true },
                    },
                  },
                }
              : {
                  where: {
                    warehouseId: { in: visibleWarehouseIds },
                  },
                  include: {
                    warehouse: {
                      select: { id: true, name: true, city: true },
                    },
                  },
                },
        },
      },
    },
  })

  if (!product) {
    return { success: false, error: "not_found" } as const
  }

  const variants = product.productVariantAssignments.map((assignment: any) => ({
    variantAssignmentId: assignment.id,
    variantId: assignment.productVariantId,
    sku: null,
    barcode: null,
    variant: assignment.productVariant,
    stocks: assignment.warehouseStocks.map((stock: any) => ({
      warehouseId: stock.warehouseId,
      quantity: stock.quantity,
      reservedQuantity: stock.reservedQuantity,
      availableQuantity: stock.quantity - stock.reservedQuantity,
      lastMovementAt: stock.updatedAt,
      warehouse: stock.warehouse,
    })),
  }))

  return {
    success: true,
    variantType: product.variantType,
    variants,
  } as const
}
