"use server"

import { unstable_noStore as noStore } from "next/cache"

import type { Prisma } from "@prisma/client"
import type {
  ReturnItem,
  VariantStockDetail,
  VariantStockSummary,
} from "../types"

import { requirePermission } from "@/lib/authorize"
import { getMainWarehouseId } from "@/lib/main-warehouse"
import { db } from "@/lib/prisma"

const QR_CODE_DELIMITER = "-"

function buildVariantLabel(variant?: {
  name: string | null
  color?: { name: string | null } | null
  size?: { name: string | null } | null
  customType?: { name: string | null } | null
  customValue?: string | null
}) {
  if (!variant) {
    return "Standard"
  }

  const parts: string[] = []

  if (variant.color?.name) {
    parts.push(variant.color.name)
  }

  if (variant.size?.name) {
    parts.push(variant.size.name)
  }

  if (variant.customType?.name && variant.customValue) {
    parts.push(`${variant.customType.name}: ${variant.customValue}`)
  }

  if (parts.length === 0) {
    return variant.name || "Standard"
  }

  return parts.join(" / ")
}

function parseQrCode(qrCode: string) {
  const segments = qrCode.split(QR_CODE_DELIMITER)
  if (segments.length < 3) {
    return null
  }

  const assignmentIdRaw = segments[segments.length - 1]
  const variantIdRaw = segments[segments.length - 2]
  const productCode = segments.slice(0, -2).join(QR_CODE_DELIMITER)

  const assignmentId = Number.parseInt(assignmentIdRaw, 10)
  const variantId = Number.parseInt(variantIdRaw, 10)

  if (Number.isNaN(assignmentId) || Number.isNaN(variantId) || !productCode) {
    return null
  }

  return { assignmentId, variantId, productCode }
}

async function fetchVariantAssignmentByQRCode(qrCode: string) {
  const parsed = parseQrCode(qrCode)
  if (!parsed) {
    return null
  }

  const mainWarehouseId = await getMainWarehouseId()

  const { assignmentId, variantId, productCode } = parsed

  return db.productVariantAssignment.findFirst({
    where: {
      id: assignmentId,
      productVariantId: variantId,
      isActive: true,
      product: {
        code: productCode,
      },
    },
    include: {
      product: true,
      productVariant: {
        include: {
          color: true,
          size: true,
          customType: true,
        },
      },
      warehouseStocks: {
        where: {
          warehouseId: mainWarehouseId,
        },
        select: {
          id: true,
          quantity: true,
          reservedQuantity: true,
        },
        take: 1,
      },
      purchases: {
        where: { status: "CONFIRMED" },
        select: {
          quantity: true,
          totalPrice: true,
          createdAt: true,
        },
        orderBy: {
          createdAt: "asc",
        },
      },
    },
  })
}

function calculateWeightedAverageUnitPrice(
  purchases: Array<{ quantity: number; totalPrice: number }>,
  fallback: number
) {
  let totalQuantity = 0
  let totalCost = 0

  for (const purchase of purchases) {
    if (purchase.quantity > 0) {
      totalQuantity += purchase.quantity
      totalCost += purchase.totalPrice
    }
  }

  if (totalQuantity === 0) {
    return fallback
  }

  return totalCost / totalQuantity
}

export async function getVariantStockByQRCode(
  qrCode: string
): Promise<VariantStockDetail | null> {
  await requirePermission("returns:view")

  noStore()
  const assignment = await fetchVariantAssignmentByQRCode(qrCode)
  const mainWarehouseStock = assignment?.warehouseStocks[0]
  if (!assignment || !mainWarehouseStock || !assignment.product) {
    return null
  }

  const availableQuantity =
    mainWarehouseStock.quantity - mainWarehouseStock.reservedQuantity

  if (availableQuantity <= 0) {
    return null
  }

  const unitPrice = calculateWeightedAverageUnitPrice(
    assignment.purchases,
    assignment.product.buyPrice
  )

  const lastPurchase = assignment.purchases.at(-1)

  return {
    variantAssignmentId: assignment.id,
    productId: assignment.product.id,
    productName: assignment.product.name,
    productCode: assignment.product.code,
    variantName: buildVariantLabel(assignment.productVariant ?? undefined),
    availableQuantity,
    unitPrice,
    lastPurchaseDate: lastPurchase?.createdAt.toISOString(),
  }
}

type ProductSummaryQueryOptions = {
  limit: number
  search?: string
}

async function fetchReturnProductSummaries({
  limit,
  search,
}: ProductSummaryQueryOptions): Promise<VariantStockSummary[]> {
  const mainWarehouseId = await getMainWarehouseId()

  const whereConditions: Prisma.ProductWhereInput = {
    productVariantAssignments: {
      some: {
        isActive: true,
        warehouseStocks: {
          some: {
            warehouseId: mainWarehouseId,
            quantity: {
              gt: 0,
            },
          },
        },
      },
    },
  }

  if (search?.trim()) {
    whereConditions.AND = [
      {
        OR: [
          { name: { contains: search.trim(), mode: "insensitive" } },
          { code: { contains: search.trim(), mode: "insensitive" } },
        ],
      },
    ]
  }

  const products = await db.product.findMany({
    where: whereConditions,
    orderBy: search?.trim()
      ? [{ name: "asc" }]
      : [{ updatedAt: "desc" }, { name: "asc" }],
    take: Math.max(limit * 3, limit),
    include: {
      productVariantAssignments: {
        where: {
          isActive: true,
          warehouseStocks: {
            some: {
              warehouseId: mainWarehouseId,
              quantity: {
                gt: 0,
              },
            },
          },
        },
        include: {
          warehouseStocks: {
            where: {
              warehouseId: mainWarehouseId,
            },
            select: {
              quantity: true,
              reservedQuantity: true,
            },
            take: 1,
          },
          productVariant: {
            include: {
              color: true,
              size: true,
              customType: true,
            },
          },
          purchases: {
            where: { status: "CONFIRMED" },
            select: {
              quantity: true,
              totalPrice: true,
            },
          },
        },
      },
    },
  })

  const summaries: VariantStockSummary[] = []

  for (const product of products) {
    let totalAvailable = 0
    let totalValue = 0
    let variantCount = 0

    for (const assignment of product.productVariantAssignments) {
      const stock = assignment.warehouseStocks[0]
      if (!stock) {
        continue
      }

      const available = stock.quantity - stock.reservedQuantity
      if (available <= 0) {
        continue
      }

      const variantUnitPrice = calculateWeightedAverageUnitPrice(
        assignment.purchases,
        product.buyPrice
      )

      totalAvailable += available
      totalValue += variantUnitPrice * available
      variantCount += 1
    }

    if (variantCount === 0 || totalAvailable <= 0) {
      continue
    }

    summaries.push({
      productId: product.id,
      productName: product.name,
      productCode: product.code,
      productImages: product.images ?? [],
      totalAvailable,
      variantCount,
      averageUnitPrice: totalValue / totalAvailable,
    })

    if (summaries.length >= limit) {
      break
    }
  }

  return summaries
}

export async function getAvailablePurchasesForReturn(limit = 10): Promise<{
  success: boolean
  products: VariantStockSummary[]
}> {
  await requirePermission("returns:view")

  try {
    noStore()
    const normalizedLimit = Math.max(1, Math.min(limit, 100))
    const products = await fetchReturnProductSummaries({
      limit: normalizedLimit,
    })
    return { success: true, products }
  } catch (error) {
    console.error("Error getting products available for return", error)
    return { success: false, products: [] }
  }
}

export async function searchProductsForReturn(
  query: string,
  limit = 20
): Promise<{
  success: boolean
  products: VariantStockSummary[]
}> {
  await requirePermission("returns:view")

  try {
    noStore()
    const normalizedLimit = Math.max(1, Math.min(limit, 100))
    const products = await fetchReturnProductSummaries({
      limit: normalizedLimit,
      search: query,
    })
    return { success: true, products }
  } catch (error) {
    console.error("Error searching products for return", error)
    return { success: false, products: [] }
  }
}

export async function getProductVariantsForReturn(productId: number): Promise<{
  success: boolean
  variants: VariantStockDetail[]
  error?: string
}> {
  await requirePermission("returns:view")

  try {
    noStore()
    const mainWarehouseId = await getMainWarehouseId()
    const stocks = await db.warehouseStock.findMany({
      where: {
        warehouseId: mainWarehouseId,
        productVariantAssignment: {
          productId,
          isActive: true,
        },
        quantity: {
          gt: 0,
        },
      },
      include: {
        productVariantAssignment: {
          include: {
            product: true,
            productVariant: {
              include: {
                color: true,
                size: true,
                customType: true,
              },
            },
            purchases: {
              where: { status: "CONFIRMED" },
              select: {
                quantity: true,
                totalPrice: true,
                createdAt: true,
              },
              orderBy: {
                createdAt: "asc",
              },
            },
          },
        },
      },
    })

    const variants: VariantStockDetail[] = []

    for (const stock of stocks) {
      const assignment = stock.productVariantAssignment
      const product = assignment?.product
      if (!assignment || !product) {
        continue
      }

      const available = stock.quantity - stock.reservedQuantity
      if (available <= 0) {
        continue
      }

      const unitPrice = calculateWeightedAverageUnitPrice(
        assignment.purchases,
        product.buyPrice
      )

      const lastPurchase = assignment.purchases.at(-1)

      variants.push({
        variantAssignmentId: assignment.id,
        productId: product.id,
        productName: product.name,
        productCode: product.code,
        variantName: buildVariantLabel(assignment.productVariant ?? undefined),
        availableQuantity: available,
        unitPrice,
        lastPurchaseDate: lastPurchase?.createdAt.toISOString(),
      })
    }

    return {
      success: true,
      variants: variants.sort((a, b) =>
        a.variantName.localeCompare(b.variantName)
      ),
    }
  } catch (error) {
    console.error("Error getting product variants for return", error)
    return {
      success: false,
      variants: [],
      error: "Failed to load product variants",
    }
  }
}

export async function buildReturnItemFromVariant(
  variant: VariantStockDetail,
  quantity: number,
  reason?: string
): Promise<ReturnItem> {
  await requirePermission("returns:view")

  return {
    productId: variant.productId,
    productVariantAssignmentId: variant.variantAssignmentId,
    productName: variant.productName,
    variantName: variant.variantName,
    availableQuantity: variant.availableQuantity,
    quantity,
    unitPrice: variant.unitPrice,
    totalPrice: quantity * variant.unitPrice,
    reason,
  }
}
