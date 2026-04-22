"use server"

import { unstable_cache } from "next/cache"
import { auth } from "@/auth"

import type { Prisma } from "@prisma/client"
import type { SellerInventoryProduct, WarehouseForSeller } from "../types"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { getRecommendedProducts } from "@/lib/recommendations"
import {
  buildProductVisibilityWhere,
  loadSellerVisibilityContext,
} from "@/lib/seller-visibility"

// Get warehouses optimized for seller view (showing selling price as their cost)
export async function getWarehousesForSeller(): Promise<WarehouseForSeller[]> {
  await requirePermission("inventory:view")

  return await unstable_cache(
    async () => {
      const warehouses = await db.warehouse.findMany({
        where: {
          isActive: true,
          isVisibleToSeller: true,
        },
        include: {
          managers: {
            select: {
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          stocks: {
            include: {
              productVariantAssignment: {
                include: {
                  product: {
                    select: {
                      buyPrice: true,
                      sellingPrice: true, // This is what seller pays
                      posPrice: true,
                      wareHousePrice: true,
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: { name: "asc" },
      })

      return warehouses.map((warehouse: any) => {
        const totalQuantity = warehouse.stocks.reduce(
          (sum: number, stock: any) => sum + stock.quantity,
          0
        )
        const reservedQuantity = warehouse.stocks.reduce(
          (sum: number, stock: any) => sum + stock.reservedQuantity,
          0
        )
        const availableQuantity = totalQuantity - reservedQuantity

        // Calculate total inventory value based on selling price (what seller pays)
        const totalInventoryValue = warehouse.stocks.reduce(
          (sum: number, stock: any) => {
            return (
              sum +
              stock.quantity *
                stock.productVariantAssignment.product.sellingPrice
            )
          },
          0
        )

        const lowStockCount = warehouse.stocks.filter(
          (stock: any) => stock.quantity > 0 && stock.quantity <= 5
        ).length

        const outOfStockCount = warehouse.stocks.filter(
          (stock: any) => stock.quantity === 0
        ).length

        const uniqueProducts = new Set(
          warehouse.stocks.map(
            (stock: any) => stock.productVariantAssignment.productId
          )
        ).size

        const firstManager = warehouse.managers[0]
        return {
          id: warehouse.id,
          name: warehouse.name,
          address: warehouse.address,
          city: warehouse.city,
          managerName: firstManager
            ? `${firstManager.firstName} ${firstManager.lastName}`
            : "No Manager",
          managerEmail: firstManager?.email ?? "",
          isActive: warehouse.isActive,
          stats: {
            totalProducts: uniqueProducts,
            totalVariants: warehouse.stocks.length,
            totalQuantity,
            availableQuantity,
            reservedQuantity,
            totalInventoryValue, // Based on selling price
            lowStockCount,
            outOfStockCount,
          },
        }
      })
    },
    [`seller-warehouses`],
    {
      revalidate: 300, // 5 minutes
      tags: ["warehouses", "seller-inventory"],
    }
  )()
}

// Get seller inventory products aggregated across all visible warehouses
export async function getSellerInventoryProducts(params: {
  search?: string
  category?: string
  stockLevel?: "all" | "in-stock" | "low-stock" | "out-of-stock"
  page?: string
  limit?: string
  sort?: string
  order?: "asc" | "desc"
}) {
  await requirePermission("inventory:view")

  const {
    search,
    category,
    stockLevel,
    page = "1",
    limit = "10",
    sort = "name",
    order = "asc",
  } = params

  const normalizedSort =
    sort === "recommended" ||
    sort === "name" ||
    sort === "price" ||
    sort === "quantity" ||
    sort === "code"
      ? sort
      : "name"

  const normalizedOrder = order === "desc" ? "desc" : "asc"

  const parsedPage = Number.parseInt(page, 10)
  const pageNum = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1
  const parsedLimit = Number.parseInt(limit, 10)
  const limitNum =
    Number.isFinite(parsedLimit) && parsedLimit > 0
      ? Math.min(parsedLimit, 100)
      : 10

  const session = await auth()
  if (!session?.user?.id) {
    throw new Error("Unauthorized")
  }

  const sellerContext = await loadSellerVisibilityContext(session.user.id)

  const visibleWarehouses = await db.warehouse.findMany({
    where: {
      isActive: true,
      isVisibleToSeller: true,
    },
    select: { id: true },
    orderBy: { id: "asc" },
  })

  const visibleWarehouseIds = visibleWarehouses.map((warehouse) => warehouse.id)

  if (visibleWarehouseIds.length === 0) {
    return {
      products: [],
      pagination: {
        page: pageNum,
        limit: limitNum,
        total: 0,
        totalPages: 0,
      },
    }
  }

  const cacheDescriptor = {
    search,
    category,
    stockLevel,
    page: pageNum,
    limit: limitNum,
    sort: normalizedSort,
    order: normalizedOrder,
    warehouses: visibleWarehouseIds,
    sellerId: sellerContext.sellerId,
    sellerType: sellerContext.sellerType,
  }

  return await unstable_cache(
    async () => {
      const trimmedSearch = search?.trim()
      const categorySlug = category?.trim()

      const productFilters: Prisma.ProductWhereInput[] = [
        buildProductVisibilityWhere(sellerContext),
      ]

      if (trimmedSearch) {
        productFilters.push({
          OR: [
            { name: { contains: trimmedSearch, mode: "insensitive" } },
            { code: { contains: trimmedSearch, mode: "insensitive" } },
          ],
        })
      }

      if (categorySlug) {
        productFilters.push({
          category: {
            slug: categorySlug,
          },
        })
      }

      const combinedProductWhere: Prisma.ProductWhereInput =
        productFilters.length === 1
          ? productFilters[0]
          : { AND: productFilters }

      const warehouseStockWhere: Prisma.WarehouseStockWhereInput = {
        warehouseId: {
          in: visibleWarehouseIds,
        },
        productVariantAssignment: {
          product: combinedProductWhere,
        },
      }

      const productsQuery = await db.warehouseStock.findMany({
        where: warehouseStockWhere,
        select: {
          quantity: true,
          reservedQuantity: true,
          productVariantAssignment: {
            select: {
              productId: true,
            },
          },
        },
      })

      const productStockTotals = new Map<
        number,
        {
          totalQuantity: number
          availableQuantity: number
          reservedQuantity: number
        }
      >()

      productsQuery.forEach((product) => {
        const productId = product.productVariantAssignment.productId
        const existing = productStockTotals.get(productId) ?? {
          totalQuantity: 0,
          availableQuantity: 0,
          reservedQuantity: 0,
        }

        existing.totalQuantity += product.quantity
        existing.reservedQuantity += product.reservedQuantity
        existing.availableQuantity +=
          product.quantity - product.reservedQuantity

        productStockTotals.set(productId, existing)
      })

      const uniqueProductIds = Array.from(productStockTotals.keys())

      const filteredProductIds =
        stockLevel && stockLevel !== "all"
          ? uniqueProductIds.filter((productId) => {
              const totals = productStockTotals.get(productId)
              if (!totals) {
                return false
              }

              switch (stockLevel) {
                case "out-of-stock":
                  return totals.availableQuantity === 0
                case "low-stock":
                  return (
                    totals.availableQuantity > 0 &&
                    totals.availableQuantity <= 5
                  )
                case "in-stock":
                  return totals.availableQuantity > 5
                default:
                  return true
              }
            })
          : uniqueProductIds

      const totalCount = filteredProductIds.length

      if (totalCount === 0) {
        return {
          products: [],
          pagination: {
            page: pageNum,
            limit: limitNum,
            total: 0,
            totalPages: 0,
          },
        }
      }

      let sortedProductIds = [...filteredProductIds]

      if (normalizedSort === "recommended") {
        try {
          const recommendations = await getRecommendedProducts(
            {
              sellerId: sellerContext.sellerId,
              warehouseId: visibleWarehouseIds[0],
              sellerType: sellerContext.sellerType,
            },
            {
              weights: {
                trending: 0.25,
                history: 0.35,
                similarSellers: 0.2,
                engagement: 0.05,
                stockAvailability: 0.1,
                newness: 0.05,
              },
              maxResults: filteredProductIds.length,
            }
          )

          const scoreMap = new Map(
            recommendations.map((recommendation) => [
              recommendation.productId,
              recommendation.score,
            ])
          )

          sortedProductIds = [...filteredProductIds].sort((a, b) => {
            const scoreA = scoreMap.get(a) ?? -1
            const scoreB = scoreMap.get(b) ?? -1
            return normalizedOrder === "asc" ? scoreA - scoreB : scoreB - scoreA
          })
        } catch (error) {
          console.warn(
            "[Inventory] Failed to get recommendations, using fallback sort:",
            error
          )
          sortedProductIds = [...filteredProductIds].sort((a, b) => a - b)
        }
      } else if (normalizedSort === "quantity") {
        sortedProductIds = [...filteredProductIds].sort((a, b) => {
          const quantityA = productStockTotals.get(a)?.availableQuantity ?? 0
          const quantityB = productStockTotals.get(b)?.availableQuantity ?? 0
          return normalizedOrder === "asc"
            ? quantityA - quantityB
            : quantityB - quantityA
        })
      } else {
        const productMeta = await db.product.findMany({
          where: {
            id: {
              in: filteredProductIds,
            },
          },
          select: {
            id: true,
            name: true,
            code: true,
            sellingPrice: true,
            specialSellerPrices: {
              where: {
                sellerId: sellerContext.sellerId,
              },
              select: {
                price: true,
              },
            },
          },
        })

        const productMetaMap = new Map(
          productMeta.map((product) => [product.id, product])
        )

        sortedProductIds = [...filteredProductIds].sort((a, b) => {
          const productA = productMetaMap.get(a)
          const productB = productMetaMap.get(b)

          if (!productA || !productB) {
            return normalizedOrder === "asc" ? a - b : b - a
          }

          if (normalizedSort === "price") {
            const priceA =
              productA.specialSellerPrices?.[0]?.price ?? productA.sellingPrice
            const priceB =
              productB.specialSellerPrices?.[0]?.price ?? productB.sellingPrice
            return normalizedOrder === "asc" ? priceA - priceB : priceB - priceA
          }

          const valueA =
            normalizedSort === "code" ? productA.code : productA.name
          const valueB =
            normalizedSort === "code" ? productB.code : productB.name
          const comparison = valueA.localeCompare(valueB, undefined, {
            sensitivity: "base",
            numeric: true,
          })

          return normalizedOrder === "asc" ? comparison : -comparison
        })
      }

      const offset = (pageNum - 1) * limitNum
      const paginatedProductIds = sortedProductIds.slice(
        offset,
        offset + limitNum
      )

      if (paginatedProductIds.length === 0) {
        return {
          products: [],
          pagination: {
            page: pageNum,
            limit: limitNum,
            total: totalCount,
            totalPages: Math.ceil(totalCount / limitNum),
          },
        }
      }

      const baseProductVariantAssignmentWhere: Prisma.ProductVariantAssignmentWhereInput =
        warehouseStockWhere.productVariantAssignment ?? {}

      const stocks = await db.warehouseStock.findMany({
        where: {
          ...warehouseStockWhere,
          productVariantAssignment: {
            ...baseProductVariantAssignmentWhere,
            productId: {
              in: paginatedProductIds,
            },
          },
        },
        include: {
          productVariantAssignment: {
            include: {
              product: {
                include: {
                  category: true,
                  specialSellerPrices: {
                    where: {
                      sellerId: sellerContext.sellerId,
                    },
                    select: {
                      price: true,
                    },
                  },
                },
              },
              productVariant: {
                include: {
                  color: true,
                  size: true,
                  customType: true,
                },
              },
            },
          },
        },
        orderBy: { id: "asc" },
      })

      const productMap = new Map<
        number,
        Omit<SellerInventoryProduct, "variants"> & {
          variantMap: Map<number, SellerInventoryProduct["variants"][number]>
        }
      >()

      stocks.forEach((stock) => {
        const { productVariantAssignment } = stock
        const { product, productVariant } = productVariantAssignment

        if (!productMap.has(product.id)) {
          const baseSellingPrice = product.sellingPrice
          const specialSellerPrice =
            product.specialSellerPrices?.[0]?.price ?? null
          const effectiveSellingPrice = specialSellerPrice ?? baseSellingPrice
          const ratingStars = product.ratingStars ?? 0
          const oldPrice = product.oldPrice ?? null

          productMap.set(product.id, {
            id: product.id,
            name: product.name,
            code: product.code,
            categoryName: product.category.name,
            buyPrice: product.buyPrice,
            sellingPrice: effectiveSellingPrice,
            baseSellingPrice,
            specialSellerPrice,
            oldPrice,
            ratingStars,
            image: product.images?.[0],
            totalQuantity: 0,
            availableQuantity: 0,
            reservedQuantity: 0,
            variantCount: 0,
            variantMap: new Map(),
            engagement: {
              likeCount: 0,
              commentCount: 0,
              viewerLiked: false,
            },
          })
        }

        const productData = productMap.get(product.id)
        if (!productData) {
          return
        }

        productData.totalQuantity += stock.quantity
        productData.availableQuantity += stock.quantity - stock.reservedQuantity
        productData.reservedQuantity += stock.reservedQuantity

        const existingVariant = productData.variantMap.get(
          productVariantAssignment.id
        )
        if (existingVariant) {
          existingVariant.quantity += stock.quantity
          existingVariant.reservedQuantity += stock.reservedQuantity
          existingVariant.availableQuantity +=
            stock.quantity - stock.reservedQuantity

          if (
            stock.updatedAt &&
            (!existingVariant.lastMovementAt ||
              stock.updatedAt > existingVariant.lastMovementAt)
          ) {
            existingVariant.lastMovementAt = stock.updatedAt
          }
        } else {
          productData.variantMap.set(productVariantAssignment.id, {
            variantAssignmentId: productVariantAssignment.id,
            variantId: productVariant.id,
            variantName: productVariant.name,
            sku: productVariant.sku ?? "",
            colorName: productVariant.color?.name,
            sizeName: productVariant.size?.name,
            customType: productVariant.customType?.name,
            customValue: productVariant.customValue ?? undefined,
            quantity: stock.quantity,
            reservedQuantity: stock.reservedQuantity,
            availableQuantity: stock.quantity - stock.reservedQuantity,
            lastMovementAt: stock.updatedAt,
          })
          productData.variantCount += 1
        }
      })

      const products = paginatedProductIds
        .map((id) => {
          const productData = productMap.get(id)
          if (!productData) {
            return null
          }

          const { variantMap, ...rest } = productData

          return {
            ...rest,
            variants: Array.from(variantMap.values()),
          }
        })
        .filter(
          (product): product is SellerInventoryProduct => product !== null
        )

      const productIds = products.map((product) => product.id)

      if (productIds.length > 0) {
        const [likeGroups, commentGroups, viewerReactions] = await Promise.all([
          db.productReaction.groupBy({
            by: ["productId"],
            where: {
              productId: { in: productIds },
            },
            _count: { productId: true },
          }),
          db.productComment.groupBy({
            by: ["productId"],
            where: {
              productId: { in: productIds },
            },
            _count: { productId: true },
          }),
          db.productReaction.findMany({
            where: {
              productId: { in: productIds },
              userId: session.user.id,
            },
            select: { productId: true },
          }),
        ])

        const likeCountMap = new Map<number, number>()
        likeGroups.forEach((group) => {
          likeCountMap.set(group.productId, group._count.productId)
        })

        const commentCountMap = new Map<number, number>()
        commentGroups.forEach((group) => {
          commentCountMap.set(group.productId, group._count.productId)
        })

        const viewerLikedSet = new Set<number>()
        viewerReactions.forEach((reaction) => {
          viewerLikedSet.add(reaction.productId)
        })

        products.forEach((product) => {
          product.engagement.likeCount = likeCountMap.get(product.id) ?? 0
          product.engagement.commentCount = commentCountMap.get(product.id) ?? 0
          product.engagement.viewerLiked = viewerLikedSet.has(product.id)
        })
      }

      return {
        products,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total: totalCount,
          totalPages: Math.ceil(totalCount / limitNum),
        },
      }
    },
    [`seller-inventory-all-${JSON.stringify(cacheDescriptor)}`],
    {
      revalidate: 60,
      tags: [
        "seller-inventory",
        `seller-${sellerContext.sellerId}`,
        ...visibleWarehouseIds.map((warehouseId) => `warehouse-${warehouseId}`),
      ],
    }
  )()
}

// Get categories for filtering
export async function getInventoryCategories() {
  await requirePermission("inventory:view")

  return await unstable_cache(
    async () => {
      return await db.category.findMany({
        select: {
          id: true,
          name: true,
          slug: true,
        },
        orderBy: { name: "asc" },
      })
    },
    ["inventory-categories"],
    {
      revalidate: 3600, // 1 hour
      tags: ["categories"],
    }
  )()
}
