/**
 * Trending Scores Computation Worker
 *
 * This script computes trending scores for products based on:
 * - Order volume (7-day and 30-day)
 * - Unique buyers
 * - Engagement (likes, comments)
 *
 * Run this as a scheduled job (cron) every hour or daily:
 * ```bash
 * npx tsx src/workers/compute-trending-scores.ts
 * ```
 *
 * Or schedule via cron:
 * ```
 * 0 * * * * cd /path/to/project && npx tsx src/workers/compute-trending-scores.ts >> /var/log/trending-scores.log 2>&1
 * ```
 */

// Load environment variables first
import "dotenv/config"

import { db } from "@/lib/prisma"

const BATCH_SIZE = 100

interface TrendingScoreInput {
  productId: number
  warehouseId: number
  orders7d: number
  orders30d: number
  quantity7d: number
  quantity30d: number
  likesCount: number
  commentsCount: number
}

/**
 * Calculate trending score using weighted formula
 */
function calculateTrendingScore(data: TrendingScoreInput): number {
  // Weights for different signals
  const weights = {
    orders7d: 0.3, // Recent orders are important
    orders30d: 0.15, // Longer-term popularity
    quantity7d: 0.25, // Volume matters
    engagement: 0.3, // Social proof
  }

  // Normalize each metric (assuming reasonable maximums)
  const normalized = {
    orders7d: Math.min(data.orders7d / 50, 1), // Max 50 orders/week
    orders30d: Math.min(data.orders30d / 150, 1), // Max 150 orders/month
    quantity7d: Math.min(data.quantity7d / 200, 1), // Max 200 units/week
    engagement: Math.min((data.likesCount + data.commentsCount * 2) / 100, 1),
  }

  // Calculate weighted score
  const score =
    normalized.orders7d * weights.orders7d +
    normalized.orders30d * weights.orders30d +
    normalized.quantity7d * weights.quantity7d +
    normalized.engagement * weights.engagement

  // Return as 0-100 score
  return Math.round(score * 100)
}

/**
 * Get engagement counts for a product
 */
async function getEngagementCounts(
  productId: number
): Promise<{ likesCount: number; commentsCount: number }> {
  const [likes, comments] = await Promise.all([
    db.productReaction.count({ where: { productId } }),
    db.productComment.count({ where: { productId } }),
  ])

  return { likesCount: likes, commentsCount: comments }
}

/**
 * Compute trending scores for all products in a warehouse
 */
async function computeWarehouseTrendingScores(warehouseId: number) {
  console.log(`[TrendingScores] Computing scores for warehouse ${warehouseId}`)

  const now = new Date()
  const sevenDaysAgo = new Date(now)
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
  const thirtyDaysAgo = new Date(now)
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

  // Get all unique products with stock in this warehouse
  const stockedProducts = await db.warehouseStock.findMany({
    where: {
      warehouseId,
      quantity: { gt: 0 },
    },
    select: {
      productVariantAssignment: {
        select: { productId: true },
      },
    },
    distinct: ["productVariantAssignmentId"],
  })

  const productIds = [
    ...new Set(
      stockedProducts.map((s) => s.productVariantAssignment.productId)
    ),
  ]

  console.log(`[TrendingScores] Processing ${productIds.length} products`)

  // Process in batches to avoid memory issues
  for (let i = 0; i < productIds.length; i += BATCH_SIZE) {
    const batchIds = productIds.slice(i, i + BATCH_SIZE)

    // Get order statistics for this batch - 30 day
    const orderStats = await db.orderItem.groupBy({
      by: ["productVariantAssignmentId"],
      where: {
        order: {
          fulfillmentWarehouseId: warehouseId,
          createdAt: { gte: thirtyDaysAgo },
          status: "CONFIRMED",
        },
        productVariantAssignment: {
          productId: { in: batchIds },
        },
      },
      _count: { id: true },
      _sum: { quantity: true },
    })

    // Get 7-day stats
    const orderStats7d = await db.orderItem.groupBy({
      by: ["productVariantAssignmentId"],
      where: {
        order: {
          fulfillmentWarehouseId: warehouseId,
          createdAt: { gte: sevenDaysAgo },
          status: "CONFIRMED",
        },
        productVariantAssignment: {
          productId: { in: batchIds },
        },
      },
      _count: { id: true },
      _sum: { quantity: true },
    })

    // Map variant assignments to products
    const variantToProduct = new Map<number, number>()
    const variants = await db.productVariantAssignment.findMany({
      where: { productId: { in: batchIds } },
      select: { id: true, productId: true },
    })
    variants.forEach((v) => variantToProduct.set(v.id, v.productId))

    // Aggregate stats by product
    const productStats = new Map<
      number,
      {
        orders7d: number
        orders30d: number
        quantity7d: number
        quantity30d: number
      }
    >()

    // Initialize all products
    batchIds.forEach((id) => {
      productStats.set(id, {
        orders7d: 0,
        orders30d: 0,
        quantity7d: 0,
        quantity30d: 0,
      })
    })

    // Aggregate 30-day stats
    orderStats.forEach((stat) => {
      const productId = variantToProduct.get(stat.productVariantAssignmentId)
      if (productId) {
        const existing = productStats.get(productId)!
        existing.orders30d += stat._count?.id ?? 0
        existing.quantity30d += stat._sum?.quantity ?? 0
      }
    })

    // Aggregate 7-day stats
    orderStats7d.forEach((stat) => {
      const productId = variantToProduct.get(stat.productVariantAssignmentId)
      if (productId) {
        const existing = productStats.get(productId)!
        existing.orders7d += stat._count?.id ?? 0
        existing.quantity7d += stat._sum?.quantity ?? 0
      }
    })

    // Calculate and upsert trending scores
    const upsertPromises = batchIds.map(async (productId) => {
      const stats = productStats.get(productId)!
      const engagement = await getEngagementCounts(productId)

      const trendScore = calculateTrendingScore({
        productId,
        warehouseId,
        orders7d: stats.orders7d,
        orders30d: stats.orders30d,
        quantity7d: stats.quantity7d,
        quantity30d: stats.quantity30d,
        likesCount: engagement.likesCount,
        commentsCount: engagement.commentsCount,
      })

      return db.productTrendingScore.upsert({
        where: {
          warehouseId_productId: {
            warehouseId,
            productId,
          },
        },
        create: {
          productId,
          warehouseId,
          orders7d: stats.orders7d,
          orders30d: stats.orders30d,
          quantity7d: stats.quantity7d,
          quantity30d: stats.quantity30d,
          likesCount: engagement.likesCount,
          commentsCount: engagement.commentsCount,
          trendScore,
        },
        update: {
          orders7d: stats.orders7d,
          orders30d: stats.orders30d,
          quantity7d: stats.quantity7d,
          quantity30d: stats.quantity30d,
          likesCount: engagement.likesCount,
          commentsCount: engagement.commentsCount,
          trendScore,
          computedAt: new Date(),
        },
      })
    })

    await Promise.all(upsertPromises)

    console.log(
      `[TrendingScores] Processed batch ${i / BATCH_SIZE + 1}/${Math.ceil(productIds.length / BATCH_SIZE)}`
    )
  }

  console.log(
    `[TrendingScores] Completed warehouse ${warehouseId}: ${productIds.length} products processed`
  )
}

/**
 * Main entry point - compute trending scores for all active warehouses
 */
async function main() {
  console.log("[TrendingScores] Starting computation...")
  const startTime = Date.now()

  try {
    // Get all active warehouses
    const warehouses = await db.warehouse.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
    })

    console.log(`[TrendingScores] Found ${warehouses.length} active warehouses`)

    // Process each warehouse
    for (const warehouse of warehouses) {
      await computeWarehouseTrendingScores(warehouse.id)
    }

    // Clean up old scores for products no longer in stock
    const deleted = await db.productTrendingScore.deleteMany({
      where: {
        computedAt: {
          lt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // Older than 7 days
        },
      },
    })

    console.log(`[TrendingScores] Cleaned up ${deleted.count} stale records`)

    const duration = (Date.now() - startTime) / 1000
    console.log(
      `[TrendingScores] Computation completed in ${duration.toFixed(2)}s`
    )
  } catch (error) {
    console.error("[TrendingScores] Error:", error)
    process.exit(1)
  } finally {
    await db.$disconnect()
  }
}

// Run if called directly
main()
