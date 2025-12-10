/**
 * Product Recommendation Queries
 *
 * This module provides efficient queries for product recommendations
 * using pre-computed trending scores and real-time adjustments.
 *
 * Architecture:
 * - Pre-computed: Trending scores are calculated by background workers
 * - Real-time: Personal history adjustments applied at query time
 * - Cached: Results are cached with appropriate TTL
 */
"use server"

import { unstable_cache } from "next/cache"

import type { SellerType } from "@prisma/client"
import type {
  ProductRecommendation,
  RecommendationConfig,
  RecommendationContext,
  RecommendationSource,
} from "./types"

import { db } from "@/lib/prisma"
import { buildProductVisibilityWhere } from "@/lib/seller-visibility"

/**
 * Get recommended products for a seller at a specific warehouse
 *
 * This uses a hybrid approach:
 * 1. Fetch pre-computed trending scores (fast, indexed)
 * 2. Apply personal history adjustments (lightweight queries)
 * 3. Combine and rank results
 */
export async function getRecommendedProducts(
  context: RecommendationContext,
  config: RecommendationConfig = {
    weights: {
      trending: 0.25,
      history: 0.35,
      similarSellers: 0.2,
      engagement: 0.05,
      stockAvailability: 0.1,
      newness: 0.05,
    },
    excludeRecentlyOrdered: 7,
    minStockLevel: 1,
    maxResults: 20,
  }
): Promise<ProductRecommendation[]> {
  const { sellerId, warehouseId, sellerType } = context
  const { weights, maxResults = 20 } = config

  console.log("[Recommendations] getRecommendedProducts called for:", {
    sellerId,
    warehouseId,
    sellerType,
    maxResults,
  })

  // Use cache for the heavy computation - short TTL for testing
  return unstable_cache(
    async () => {
      // Run queries in parallel for performance
      const [trendingProducts, sellerHistory, sellerPreferences] =
        await Promise.all([
          getTrendingProducts(warehouseId, sellerType as SellerType, sellerId),
          getSellerOrderHistory(sellerId, 30), // Last 30 days
          getSellerPreferences(sellerId),
        ])

      // Build a scoring map
      const productScores = new Map<
        number,
        { score: number; sources: RecommendationSource[] }
      >()

      // Find max trend score for normalization
      const maxTrendScore = Math.max(
        ...trendingProducts.map((p) => p.trendScore),
        1 // Prevent division by zero
      )

      // Apply trending scores (25% weight) - use relative ranking
      trendingProducts.forEach((product, index) => {
        // Normalize based on max score in current set + position bonus
        const normalizedScore =
          maxTrendScore > 0 ? (product.trendScore / maxTrendScore) * 100 : 0
        const positionBonus = Math.max(0, 100 - index * 5) // Top products get bonus

        const existing = productScores.get(product.productId) || {
          score: 0,
          sources: [],
        }
        existing.score +=
          (normalizedScore * 0.7 + positionBonus * 0.3) * weights.trending
        existing.sources.push("trending")
        productScores.set(product.productId, existing)
      })

      // Apply personal history (35% weight)
      const orderedProductIds = new Set(sellerHistory.map((h) => h.productId))
      const recentlyOrderedIds = new Set(
        sellerHistory
          .filter((h) => {
            const daysAgo =
              (Date.now() - h.lastOrderedAt.getTime()) / (1000 * 60 * 60 * 24)
            return daysAgo <= (config.excludeRecentlyOrdered ?? 7)
          })
          .map((h) => h.productId)
      )

      // Use seller's category preferences from computed SellerPreferences
      const categoryScores =
        (sellerPreferences?.categoryScores as Array<{
          categoryId: number
          score: number
        }>) || []
      const favoriteCategories = categoryScores
        .sort((a, b) => b.score - a.score)
        .slice(0, 5)
        .map((c) => c.categoryId)

      // Get products in favorite categories that seller hasn't ordered recently
      if (favoriteCategories.length > 0) {
        const categoryProducts = await getProductsByCategories(
          warehouseId,
          favoriteCategories,
          sellerType as SellerType,
          sellerId,
          50
        )

        categoryProducts.forEach((product) => {
          if (recentlyOrderedIds.has(product.id)) return

          const existing = productScores.get(product.id) || {
            score: 0,
            sources: [],
          }

          // Previously ordered products get restocking recommendation
          if (orderedProductIds.has(product.id)) {
            existing.score += 80 * weights.history // High score for restocking
            existing.sources.push("restocking")
          } else {
            existing.score += 50 * weights.history // Medium score for category match
            existing.sources.push("history")
          }

          productScores.set(product.id, existing)
        })
      }

      // Apply engagement scores (5% weight)
      const engagementScores = await getEngagementScores(
        Array.from(productScores.keys())
      )
      engagementScores.forEach(({ productId, score }) => {
        const existing = productScores.get(productId)
        if (existing) {
          existing.score += score * weights.engagement
          if (!existing.sources.includes("engagement")) {
            existing.sources.push("engagement")
          }
        }
      })

      // Apply newness bonus (5% weight)
      const newProducts = await getNewProducts(
        warehouseId,
        sellerType as SellerType,
        sellerId,
        14 // Last 14 days
      )
      newProducts.forEach((product) => {
        const existing = productScores.get(product.id) || {
          score: 0,
          sources: [],
        }
        existing.score += 70 * weights.newness
        existing.sources.push("new")
        productScores.set(product.id, existing)
      })

      // Filter out recently ordered products
      const filteredScores = Array.from(productScores.entries())
        .filter(([productId]) => {
          if (recentlyOrderedIds.has(productId)) return false
          return true
        })
        .map(([productId, data]) => ({
          productId,
          score: Math.min(100, Math.round(data.score)),
          sources: data.sources,
        }))

      // Sort by score and return top N
      const result = filteredScores
        .sort((a, b) => b.score - a.score)
        .slice(0, maxResults)

      console.log("[Recommendations] Generated scores:", result.slice(0, 5))
      return result
    },
    [`recommendations-${sellerId}-${warehouseId}-v2`],
    {
      revalidate: 60, // 1 minute cache for testing
      tags: [
        "recommendations",
        `seller-${sellerId}`,
        `warehouse-${warehouseId}`,
      ],
    }
  )()
}

/**
 * Get trending products for a warehouse
 * Uses pre-computed scores from ProductTrendingScore table
 */
async function getTrendingProducts(
  warehouseId: number,
  sellerType: SellerType,
  sellerId: string,
  limit: number = 50
) {
  const visibilityWhere = buildProductVisibilityWhere({
    sellerId,
    sellerType,
  })

  const trendingScores = await db.productTrendingScore.findMany({
    where: {
      warehouseId,
      product: visibilityWhere,
    },
    orderBy: { trendScore: "desc" },
    take: limit,
    select: {
      productId: true,
      trendScore: true,
      orders7d: true,
      quantity7d: true,
    },
  })

  return trendingScores
}

/**
 * Get seller's order history for personalization
 */
async function getSellerOrderHistory(sellerId: string, days: number = 30) {
  const startDate = new Date()
  startDate.setDate(startDate.getDate() - days)

  const orders = await db.orderItem.findMany({
    where: {
      order: {
        sellerId,
        createdAt: { gte: startDate },
        status: "CONFIRMED",
      },
    },
    include: {
      productVariantAssignment: {
        include: {
          product: {
            select: {
              categoryId: true,
            },
          },
        },
      },
      order: {
        select: {
          createdAt: true,
        },
      },
    },
    orderBy: {
      order: { createdAt: "desc" },
    },
  })

  // Group by product and get latest order date
  const productHistory = new Map<
    number,
    { productId: number; categoryId: number; lastOrderedAt: Date }
  >()

  orders.forEach((item) => {
    const productId = item.productVariantAssignment.productId
    const existing = productHistory.get(productId)

    if (
      !existing ||
      item.order.createdAt.getTime() > existing.lastOrderedAt.getTime()
    ) {
      productHistory.set(productId, {
        productId,
        categoryId: item.productVariantAssignment.product.categoryId,
        lastOrderedAt: item.order.createdAt,
      })
    }
  })

  return Array.from(productHistory.values())
}

/**
 * Get seller preferences from database
 */
async function getSellerPreferences(sellerId: string) {
  const preferences = await db.sellerPreferences.findUnique({
    where: { sellerId },
    select: {
      categoryScores: true,
      avgOrderValue: true,
      priceRangeMin: true,
      priceRangeMax: true,
      lastOrderAt: true,
    },
  })

  return preferences
}

/**
 * Get products by categories with stock availability
 */
async function getProductsByCategories(
  warehouseId: number,
  categoryIds: number[],
  sellerType: SellerType,
  sellerId: string,
  limit: number = 50
) {
  const visibilityWhere = buildProductVisibilityWhere({
    sellerId,
    sellerType,
  })

  const stocks = await db.warehouseStock.findMany({
    where: {
      warehouseId,
      quantity: { gt: 0 },
      productVariantAssignment: {
        product: {
          ...visibilityWhere,
          categoryId: { in: categoryIds },
        },
      },
    },
    select: {
      productVariantAssignment: {
        select: {
          productId: true,
        },
      },
    },
    take: limit * 2, // Get more to account for duplicates
    distinct: ["productVariantAssignmentId"],
  })

  // Deduplicate by product ID
  const uniqueProducts = Array.from(
    new Set(stocks.map((s) => s.productVariantAssignment.productId))
  )
    .slice(0, limit)
    .map((id) => ({ id }))

  return uniqueProducts
}

/**
 * Get engagement scores for products
 */
async function getEngagementScores(productIds: number[]) {
  if (productIds.length === 0) return []

  const [likes, comments] = await Promise.all([
    db.productReaction.groupBy({
      by: ["productId"],
      where: { productId: { in: productIds } },
      _count: { productId: true },
    }),
    db.productComment.groupBy({
      by: ["productId"],
      where: { productId: { in: productIds } },
      _count: { productId: true },
    }),
  ])

  const likeMap = new Map(likes.map((l) => [l.productId, l._count.productId]))
  const commentMap = new Map(
    comments.map((c) => [c.productId, c._count.productId])
  )

  return productIds.map((productId) => {
    const likeCount = likeMap.get(productId) || 0
    const commentCount = commentMap.get(productId) || 0
    // Normalize: max 50 likes = 100 score, comments worth 2x likes
    const score = Math.min(100, (likeCount + commentCount * 2) * 2)
    return { productId, score }
  })
}

/**
 * Get newly added products
 */
async function getNewProducts(
  warehouseId: number,
  sellerType: SellerType,
  sellerId: string,
  days: number = 14
) {
  const startDate = new Date()
  startDate.setDate(startDate.getDate() - days)

  const visibilityWhere = buildProductVisibilityWhere({
    sellerId,
    sellerType,
  })

  const stocks = await db.warehouseStock.findMany({
    where: {
      warehouseId,
      quantity: { gt: 0 },
      productVariantAssignment: {
        product: {
          ...visibilityWhere,
          createdAt: { gte: startDate },
        },
      },
    },
    select: {
      productVariantAssignment: {
        select: {
          productId: true,
        },
      },
    },
    distinct: ["productVariantAssignmentId"],
    take: 20,
  })

  return Array.from(
    new Set(stocks.map((s) => s.productVariantAssignment.productId))
  ).map((id) => ({ id }))
}

/**
 * Update seller preferences - this is now handled by the background worker
 * but we keep an API for manual category tracking
 */
export async function updateSellerPreferences(
  sellerId: string,
  updates: {
    addFavoriteCategory?: number
    removeFavoriteCategory?: number
    hideProduct?: number
    unhideProduct?: number
  }
) {
  // Get existing preferences
  const existing = await db.sellerPreferences.findUnique({
    where: { sellerId },
  })

  let categoryScores =
    (existing?.categoryScores as Array<{
      categoryId: number
      score: number
    }>) || []

  // Handle category updates
  if (updates.addFavoriteCategory) {
    const idx = categoryScores.findIndex(
      (c) => c.categoryId === updates.addFavoriteCategory
    )
    if (idx >= 0) {
      categoryScores[idx].score += 10 // Boost the score
    } else {
      categoryScores.push({
        categoryId: updates.addFavoriteCategory,
        score: 50, // Starting score for manually added
      })
    }
  }
  if (updates.removeFavoriteCategory) {
    categoryScores = categoryScores.filter(
      (c) => c.categoryId !== updates.removeFavoriteCategory
    )
  }

  return db.sellerPreferences.upsert({
    where: { sellerId },
    create: {
      sellerId,
      categoryScores,
      avgOrderValue: 0,
      priceRangeMin: 0,
      priceRangeMax: 0,
      totalOrders: 0,
      totalProducts: 0,
    },
    update: {
      categoryScores,
      computedAt: new Date(),
    },
  })
}

/**
 * Track seller activity for preference learning
 * Called when seller views/orders a product
 */
export async function trackSellerActivity(
  sellerId: string,
  productId: number,
  activityType: "view" | "order" | "like"
) {
  // Get product category
  const product = await db.product.findUnique({
    where: { id: productId },
    select: { categoryId: true },
  })

  if (!product) return

  const existing = await db.sellerPreferences.findUnique({
    where: { sellerId },
  })

  const categoryScores =
    (existing?.categoryScores as Array<{
      categoryId: number
      score: number
    }>) || []

  // Auto-learn favorite categories based on activity
  // If seller orders from a category, boost its score
  if (activityType === "order") {
    const idx = categoryScores.findIndex(
      (c) => c.categoryId === product.categoryId
    )
    if (idx >= 0) {
      categoryScores[idx].score += 5 // Increment score for each order
    } else {
      categoryScores.push({
        categoryId: product.categoryId,
        score: 5,
      })
    }

    await db.sellerPreferences.upsert({
      where: { sellerId },
      create: {
        sellerId,
        categoryScores,
        avgOrderValue: 0,
        priceRangeMin: 0,
        priceRangeMax: 0,
        totalOrders: 1,
        totalProducts: 1,
      },
      update: {
        categoryScores,
        totalOrders: { increment: 1 },
        computedAt: new Date(),
      },
    })
  }
}
