/**
 * Vercel Cron Job: Compute Trending Scores
 *
 * This endpoint is called by Vercel Cron to update product trending scores.
 * Runs daily on hobby plan (configure in vercel.json)
 *
 * Security: Protected by CRON_SECRET env variable
 */

import { NextResponse } from "next/server"

import type { NextRequest } from "next/server"

import { db } from "@/lib/prisma"

export const maxDuration = 60 // Max 60 seconds on hobby plan
export const dynamic = "force-dynamic"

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
  const weights = {
    orders7d: 0.3,
    orders30d: 0.15,
    quantity7d: 0.25,
    engagement: 0.3,
  }

  const maxOrders7d = 50
  const maxOrders30d = 200
  const maxQuantity7d = 100
  const maxEngagement = 100

  const normalizedOrders7d = Math.min(data.orders7d / maxOrders7d, 1)
  const normalizedOrders30d = Math.min(data.orders30d / maxOrders30d, 1)
  const normalizedQuantity7d = Math.min(data.quantity7d / maxQuantity7d, 1)
  const normalizedEngagement = Math.min(
    (data.likesCount + data.commentsCount * 2) / maxEngagement,
    1
  )

  const score =
    normalizedOrders7d * weights.orders7d * 100 +
    normalizedOrders30d * weights.orders30d * 100 +
    normalizedQuantity7d * weights.quantity7d * 100 +
    normalizedEngagement * weights.engagement * 100

  return Math.round(Math.min(score, 100))
}

export async function GET(request: NextRequest) {
  // Verify cron secret for security
  const authHeader = request.headers.get("authorization")
  const cronSecret = process.env.CRON_SECRET

  // In development, allow without secret
  if (process.env.NODE_ENV === "production" && cronSecret) {
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
  }

  const startTime = Date.now()
  console.log("[Cron] Starting trending scores computation...")

  try {
    // Get all active warehouses
    const warehouses = await db.warehouse.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
    })

    console.log(`[Cron] Processing ${warehouses.length} warehouses`)

    const now = new Date()
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)

    let totalProcessed = 0

    for (const warehouse of warehouses) {
      // Get all products with stock in this warehouse
      const stocks = await db.warehouseStock.findMany({
        where: {
          warehouseId: warehouse.id,
          quantity: { gt: 0 },
        },
        include: {
          productVariantAssignment: {
            select: { productId: true },
          },
        },
      })

      // Get unique product IDs
      const productIds = [
        ...new Set(stocks.map((s) => s.productVariantAssignment.productId)),
      ]

      console.log(
        `[Cron] Warehouse ${warehouse.id}: ${productIds.length} products`
      )

      // Process in batches
      for (let i = 0; i < productIds.length; i += BATCH_SIZE) {
        const batchIds = productIds.slice(i, i + BATCH_SIZE)

        // Get 7-day order stats
        const orderStats7d = await db.orderItem.groupBy({
          by: ["productId"],
          where: {
            productId: { in: batchIds },
            order: {
              fulfillmentWarehouseId: warehouse.id,
              status: "CONFIRMED",
              createdAt: { gte: sevenDaysAgo },
            },
          },
          _count: { id: true },
          _sum: { quantity: true },
        })

        // Get 30-day order stats
        const orderStats30d = await db.orderItem.groupBy({
          by: ["productId"],
          where: {
            productId: { in: batchIds },
            order: {
              fulfillmentWarehouseId: warehouse.id,
              status: "CONFIRMED",
              createdAt: { gte: thirtyDaysAgo },
            },
          },
          _count: { id: true },
          _sum: { quantity: true },
        })

        // Get engagement stats
        const engagementStats = await db.product.findMany({
          where: { id: { in: batchIds } },
          select: {
            id: true,
            _count: {
              select: {
                reactions: true,
                comments: true,
              },
            },
          },
        })

        // Build score inputs
        const scoreInputs: TrendingScoreInput[] = batchIds.map((productId) => {
          const stats7d = orderStats7d.find((s) => s.productId === productId)
          const stats30d = orderStats30d.find((s) => s.productId === productId)
          const engagement = engagementStats.find((e) => e.id === productId)

          return {
            productId,
            warehouseId: warehouse.id,
            orders7d: stats7d?._count.id ?? 0,
            orders30d: stats30d?._count.id ?? 0,
            quantity7d: stats7d?._sum.quantity ?? 0,
            quantity30d: stats30d?._sum.quantity ?? 0,
            likesCount: engagement?._count.reactions ?? 0,
            commentsCount: engagement?._count.comments ?? 0,
          }
        })

        // Upsert scores
        await Promise.all(
          scoreInputs.map((input) =>
            db.productTrendingScore.upsert({
              where: {
                warehouseId_productId: {
                  productId: input.productId,
                  warehouseId: input.warehouseId,
                },
              },
              update: {
                orders7d: input.orders7d,
                orders30d: input.orders30d,
                quantity7d: input.quantity7d,
                quantity30d: input.quantity30d,
                likesCount: input.likesCount,
                commentsCount: input.commentsCount,
                trendScore: calculateTrendingScore(input),
                computedAt: now,
              },
              create: {
                productId: input.productId,
                warehouseId: input.warehouseId,
                orders7d: input.orders7d,
                orders30d: input.orders30d,
                quantity7d: input.quantity7d,
                quantity30d: input.quantity30d,
                likesCount: input.likesCount,
                commentsCount: input.commentsCount,
                trendScore: calculateTrendingScore(input),
              },
            })
          )
        )

        totalProcessed += batchIds.length
      }
    }

    const duration = Date.now() - startTime
    console.log(`[Cron] Completed: ${totalProcessed} products in ${duration}ms`)

    return NextResponse.json({
      success: true,
      processed: totalProcessed,
      warehouses: warehouses.length,
      duration: `${duration}ms`,
    })
  } catch (error) {
    console.error("[Cron] Error computing trending scores:", error)
    return NextResponse.json(
      { error: "Failed to compute trending scores" },
      { status: 500 }
    )
  }
}
