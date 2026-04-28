"use server"

import { revalidateTag } from "next/cache"
import { UTApi } from "uploadthing/server"
import { z } from "zod"

import type {
  DeleteProductsSchema,
  UpdateProductStatusSchema,
} from "./validations"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

import { deleteProductsSchema, updateProductStatusSchema } from "./validations"

type ProductDeletionDependencies = {
  variantAssignments: number
  sellerPrices: number
  reactions: number
  comments: number
  trendingScores: number
  barcodes: number
  purchases: number
  orderItems: number
  posSaleItems: number
  posCartHoldItems: number
  reminderSelections: number
}

type ProductDeletionImpact = {
  id: number
  name: string
  code: string
  status: string
  isPublic: boolean
  dependencies: ProductDeletionDependencies
  blockingReasons: string[]
  canHardDelete: boolean
}

function sanitizeProductIds(ids: number[]) {
  return Array.from(
    new Set(
      ids.filter((id) => Number.isFinite(id) && Number.isInteger(id) && id > 0)
    )
  )
}

function extractUploadThingKeys(urls: string[]): string[] {
  return urls
    .map((url) => {
      try {
        const u = new URL(url)
        const match = u.pathname.match(/^\/f\/(.+)$/)
        return match ? match[1] : null
      } catch {
        return null
      }
    })
    .filter((k): k is string => k !== null)
}

async function deleteUploadThingFiles(urls: string[]) {
  const keys = extractUploadThingKeys(urls)
  if (keys.length === 0) return
  try {
    const utapi = new UTApi()
    await utapi.deleteFiles(keys)
  } catch (error) {
    console.error("Failed to delete files from UploadThing:", error)
  }
}

function buildProductBlockingReasons(impact: ProductDeletionImpact): string[] {
  const reasons: string[] = []

  if (impact.dependencies.purchases > 0) {
    reasons.push(`${impact.dependencies.purchases} purchase row(s)`)
  }
  if (impact.dependencies.orderItems > 0) {
    reasons.push(`${impact.dependencies.orderItems} order item row(s)`)
  }
  if (impact.dependencies.posSaleItems > 0) {
    reasons.push(`${impact.dependencies.posSaleItems} POS sale item row(s)`)
  }
  if (impact.dependencies.posCartHoldItems > 0) {
    reasons.push(
      `${impact.dependencies.posCartHoldItems} POS cart-hold item row(s)`
    )
  }

  return reasons
}

async function getProductDeletionImpactInternal(ids: number[]) {
  const products = await db.product.findMany({
    where: {
      id: {
        in: ids,
      },
    },
    select: {
      id: true,
      name: true,
      code: true,
      status: true,
      isPublic: true,
    },
  })

  if (products.length === 0) {
    return []
  }

  const productIds = products.map((product) => product.id)

  const impactByProductId = new Map<number, ProductDeletionImpact>(
    products.map((product) => [
      product.id,
      {
        id: product.id,
        name: product.name,
        code: product.code,
        status: product.status,
        isPublic: product.isPublic,
        dependencies: {
          variantAssignments: 0,
          sellerPrices: 0,
          reactions: 0,
          comments: 0,
          trendingScores: 0,
          barcodes: 0,
          purchases: 0,
          orderItems: 0,
          posSaleItems: 0,
          posCartHoldItems: 0,
          reminderSelections: 0,
        },
        blockingReasons: [],
        canHardDelete: false,
      },
    ])
  )

  const [
    variantAssignments,
    sellerPrices,
    reactions,
    comments,
    trendingScores,
    barcodes,
    purchases,
    orderItems,
    posSaleItems,
    posCartHoldItems,
    reminderSelections,
  ] = await Promise.all([
    db.productVariantAssignment.groupBy({
      by: ["productId"],
      where: {
        productId: {
          in: productIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.productSellerPrice.groupBy({
      by: ["productId"],
      where: {
        productId: {
          in: productIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.productReaction.groupBy({
      by: ["productId"],
      where: {
        productId: {
          in: productIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.productComment.groupBy({
      by: ["productId"],
      where: {
        productId: {
          in: productIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.productTrendingScore.groupBy({
      by: ["productId"],
      where: {
        productId: {
          in: productIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.barcode.groupBy({
      by: ["productId"],
      where: {
        productId: {
          in: productIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.purchase.groupBy({
      by: ["productId"],
      where: {
        productId: {
          in: productIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.orderItem.groupBy({
      by: ["productId"],
      where: {
        productId: {
          in: productIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.pOSSaleItem.groupBy({
      by: ["productId"],
      where: {
        productId: {
          in: productIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.pOSCartHoldItem.groupBy({
      by: ["productId"],
      where: {
        productId: {
          in: productIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.automatedReminderProduct.groupBy({
      by: ["productId"],
      where: {
        productId: {
          in: productIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
  ])

  const applyCount = (
    rows: Array<{ productId: number; _count: { _all: number } }>,
    key: keyof ProductDeletionDependencies
  ) => {
    for (const row of rows) {
      const entry = impactByProductId.get(row.productId)
      if (!entry) continue
      entry.dependencies[key] += row._count._all
    }
  }

  applyCount(variantAssignments, "variantAssignments")
  applyCount(sellerPrices, "sellerPrices")
  applyCount(reactions, "reactions")
  applyCount(comments, "comments")
  applyCount(trendingScores, "trendingScores")
  applyCount(barcodes, "barcodes")
  applyCount(purchases, "purchases")
  applyCount(orderItems, "orderItems")
  applyCount(posSaleItems, "posSaleItems")
  applyCount(posCartHoldItems, "posCartHoldItems")
  applyCount(reminderSelections, "reminderSelections")

  return Array.from(impactByProductId.values()).map((entry) => {
    const blockingReasons = buildProductBlockingReasons(entry)
    return {
      ...entry,
      blockingReasons,
      canHardDelete: blockingReasons.length === 0,
    }
  })
}

export async function getProductDeletionImpact(input: DeleteProductsSchema) {
  await requirePermission("products:delete")

  try {
    const validatedInput = deleteProductsSchema.parse(input)
    const ids = sanitizeProductIds(validatedInput.ids)

    if (ids.length === 0) {
      return {
        data: [],
        error: null,
      }
    }

    const data = await getProductDeletionImpactInternal(ids)

    return {
      data,
      error: null,
    }
  } catch (error) {
    console.error("Error loading product deletion impact:", error)
    return {
      data: [],
      error:
        error instanceof z.ZodError
          ? error.errors[0]?.message
          : "Failed to load product dependency impact",
    }
  }
}

export async function archiveProducts(input: DeleteProductsSchema) {
  await requirePermission("products:delete")

  try {
    const validatedInput = deleteProductsSchema.parse(input)
    const ids = sanitizeProductIds(validatedInput.ids)

    if (ids.length === 0) {
      return {
        data: null,
        error: "No products selected",
        success: null,
      }
    }

    const updatedProducts = await db.product.updateMany({
      where: {
        id: {
          in: ids,
        },
      },
      data: {
        status: "DRAFT",
        isPublic: false,
      },
    })

    revalidateTag("products")
    revalidateTag("product-status-counts")

    return {
      data: null,
      error: null,
      success: `Archived ${updatedProducts.count} product(s)`,
    }
  } catch (error) {
    console.error("Error archiving products:", error)
    return {
      data: null,
      error:
        error instanceof z.ZodError
          ? error.errors[0]?.message
          : "Failed to archive products",
      success: null,
    }
  }
}

export async function deleteProducts(input: DeleteProductsSchema) {
  await requirePermission("products:delete")

  try {
    const validatedInput = deleteProductsSchema.parse(input)
    const ids = sanitizeProductIds(validatedInput.ids)

    if (ids.length === 0) {
      return {
        data: null,
        error: "No products selected",
        success: null,
      }
    }

    const impact = await getProductDeletionImpactInternal(ids)
    const blocked = impact.filter((entry) => !entry.canHardDelete)

    if (blocked.length > 0) {
      const preview = blocked
        .slice(0, 3)
        .map(
          (entry) =>
            `${entry.name} (${entry.code}): ${entry.blockingReasons.join(", ")}`
        )
        .join(" | ")
      const suffix =
        blocked.length > 3 ? ` (+${blocked.length - 3} more product(s))` : ""

      return {
        data: null,
        error: `Cannot delete: products have existing purchases or orders. ${preview}${suffix}`,
        success: null,
      }
    }

    const products = await db.product.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        images: true,
        video: true,
        productVariantAssignments: {
          select: { id: true },
        },
      },
    })

    const allMediaUrls = products.flatMap((p) => [
      ...p.images,
      ...(p.video ? [p.video] : []),
    ])

    const allAssignmentIds = products.flatMap((p) =>
      p.productVariantAssignments.map((a) => a.id)
    )

    if (allAssignmentIds.length > 0) {
      await db.barcode.deleteMany({
        where: { productVariantAssignmentId: { in: allAssignmentIds } },
      })
    }

    await db.product.deleteMany({
      where: { id: { in: ids } },
    })

    await deleteUploadThingFiles(allMediaUrls)

    revalidateTag("products")
    revalidateTag("product-status-counts")

    return {
      data: null,
      error: null,
      success: `Deleted ${ids.length} product(s)`,
    }
  } catch (error) {
    console.error("Error deleting products:", error)
    return {
      data: null,
      error:
        error instanceof z.ZodError
          ? error.errors[0]?.message
          : "Failed to delete products",
      success: null,
    }
  }
}

export async function updateProductStatus(input: UpdateProductStatusSchema) {
  await requirePermission("products:update")

  try {
    const validatedInput = updateProductStatusSchema.parse(input)

    const updatedProducts = await db.product.updateMany({
      where: {
        id: {
          in: validatedInput.ids,
        },
      },
      data: {
        status: validatedInput.status,
      },
    })

    revalidateTag("products")
    revalidateTag("product-status-counts")

    return {
      data: null,
      error: null,
      success: `Updated ${updatedProducts.count} product(s) status to ${validatedInput.status}`,
    }
  } catch (error) {
    console.error("Error updating product status:", error)
    return {
      data: null,
      error:
        error instanceof z.ZodError
          ? error.errors[0]?.message
          : "Failed to update product status",
      success: null,
    }
  }
}
