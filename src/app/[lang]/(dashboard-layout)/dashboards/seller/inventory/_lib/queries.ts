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
import { validateWarehouse } from "@/lib/warehouse-validation"

// Get warehouses optimized for seller view (showing selling price as their cost)
export async function getWarehousesForSeller(): Promise<WarehouseForSeller[]> {
  await requirePermission("inventory:view")

  return await unstable_cache(
    async () => {
      const warehouses = await db.warehouse.findMany({
        where: { isActive: true, isVisibleToSeller: true },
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

// Get warehouse inventory products for seller with filtering and pagination
export async function getSellerInventoryProducts(params: {
  warehouseId: number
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
    warehouseId,
    search,
    category,
    stockLevel,
    page = "1",
    limit = "10",
    sort = "name",
    order = "asc",
  } = params

  const session = await auth()
  if (!session?.user?.id) {
    throw new Error("Unauthorized")
  }

  // Validate warehouse
  const validWarehouse = await validateWarehouse(warehouseId)
  if (!validWarehouse) {
    throw new Error("Invalid or inactive warehouse")
  }

  const sellerContext = await loadSellerVisibilityContext(session.user.id)

  const cacheDescriptor = {
    search,
    category,
    stockLevel,
    page,
    limit,
    sort,
    order,
    sellerId: sellerContext.sellerId,
    sellerType: sellerContext.sellerType,
  }

  return await unstable_cache(
    async () => {
      const pageNum = Number.parseInt(page, 10)
      const limitNum = Number.parseInt(limit, 10)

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
        warehouseId,
        productVariantAssignment: {
          product: combinedProductWhere,
        },
      }

      if (stockLevel && stockLevel !== "all") {
        switch (stockLevel) {
          case "out-of-stock":
            warehouseStockWhere.quantity = 0
            break
          case "low-stock":
            {
              const existing = warehouseStockWhere.AND
              const asArray = Array.isArray(existing)
                ? existing
                : existing
                  ? [existing]
                  : []

              warehouseStockWhere.AND = [
                ...asArray,
                { quantity: { gt: 0 } },
                { quantity: { lte: 5 } },
              ]
            }
            break
          case "in-stock":
            warehouseStockWhere.quantity = { gt: 5 }
            break
        }
      }

      const productsQuery = await db.warehouseStock.findMany({
        where: warehouseStockWhere,
        select: {
          productVariantAssignment: {
            select: {
              productId: true,
            },
          },
        },
        distinct: ["productVariantAssignmentId"],
      })

      const uniqueProductIds = Array.from(
        new Set(
          productsQuery.map(
            (product) => product.productVariantAssignment.productId
          )
        )
      )

      const totalCount = uniqueProductIds.length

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

      // For "recommended" sort, fetch recommendation scores and sort by them
      let sortedProductIds = uniqueProductIds
      console.log(
        "[Inventory] Sort option:",
        sort,
        "| Products:",
        uniqueProductIds.length
      )
      if (sort === "recommended") {
        try {
          console.log(
            "[Inventory] Fetching recommendations for sellerId:",
            sellerContext.sellerId,
            "warehouseId:",
            warehouseId
          )
          const recommendations = await getRecommendedProducts(
            {
              sellerId: sellerContext.sellerId,
              warehouseId,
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
              maxResults: uniqueProductIds.length,
            }
          )

          console.log(
            "[Inventory] Got",
            recommendations.length,
            "recommendations"
          )
          if (recommendations.length > 0) {
            console.log(
              "[Inventory] Top recommendations:",
              recommendations.slice(0, 5).map((r) => ({
                id: r.productId,
                score: r.score,
                sources: r.sources,
              }))
            )
          }

          // Create a score map for sorting
          const scoreMap = new Map(
            recommendations.map((r) => [r.productId, r.score])
          )

          // Sort by recommendation score (descending)
          // Products without scores get -1 to push them to the end
          sortedProductIds = [...uniqueProductIds].sort((a, b) => {
            const scoreA = scoreMap.get(a) ?? -1
            const scoreB = scoreMap.get(b) ?? -1
            return scoreB - scoreA
          })

          console.log(
            "[Inventory] Sorted order (first 5):",
            sortedProductIds.slice(0, 5)
          )
        } catch (error) {
          console.warn(
            "[Inventory] Failed to get recommendations, using default sort:",
            error
          )
          sortedProductIds = [...uniqueProductIds].sort((a, b) => a - b)
        }
      } else {
        sortedProductIds = [...uniqueProductIds].sort((a, b) => a - b)
      }

      const offset = (pageNum - 1) * limitNum
      const paginatedProductIds = sortedProductIds.slice(
        offset,
        offset + limitNum
      )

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
        // For "recommended" sort, we've already sorted productIds in JS by recommendation score
        // For other sorts, use Prisma's orderBy
        orderBy:
          sort === "recommended"
            ? undefined // Already sorted by recommendation score
            : sort === "quantity"
              ? { quantity: order }
              : sort === "price"
                ? {
                    productVariantAssignment: {
                      product: { sellingPrice: order },
                    },
                  }
                : { productVariantAssignment: { product: { [sort]: order } } },
      })

      const productMap = new Map<number, any>()

      stocks.forEach((stock: any) => {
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
            variants: [],
            engagement: {
              likeCount: 0,
              commentCount: 0,
              viewerLiked: false,
            },
          })
        }

        const productData = productMap.get(product.id)
        productData.totalQuantity += stock.quantity
        productData.availableQuantity += stock.quantity - stock.reservedQuantity
        productData.reservedQuantity += stock.reservedQuantity
        productData.variantCount += 1

        productData.variants.push({
          variantAssignmentId: productVariantAssignment.id,
          variantId: productVariant.id,
          variantName: productVariant.name,
          sku: productVariant.sku,
          colorName: productVariant.color?.name,
          sizeName: productVariant.size?.name,
          customType: productVariant.customType?.name,
          customValue: productVariant.customValue,
          quantity: stock.quantity,
          reservedQuantity: stock.reservedQuantity,
          availableQuantity: stock.quantity - stock.reservedQuantity,
          lastMovementAt: stock.updatedAt,
        })
      })

      const productIds = Array.from(productMap.keys())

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

        productMap.forEach((productData, id) => {
          productData.engagement.likeCount = likeCountMap.get(id) ?? 0
          productData.engagement.commentCount = commentCountMap.get(id) ?? 0
          productData.engagement.viewerLiked = viewerLikedSet.has(id)
        })
      }

      // Convert map to array, maintaining order for recommended sort
      let products: SellerInventoryProduct[]
      if (sort === "recommended") {
        // Maintain the order from paginatedProductIds (which is sorted by recommendation score)
        products = paginatedProductIds
          .map((id) => productMap.get(id))
          .filter((p): p is SellerInventoryProduct => p !== undefined)
      } else {
        products = Array.from(productMap.values())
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
    [`seller-inventory-${warehouseId}-${JSON.stringify(cacheDescriptor)}`],
    {
      revalidate: 60,
      tags: [
        "seller-inventory",
        `warehouse-${warehouseId}`,
        `seller-${sellerContext.sellerId}`,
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
