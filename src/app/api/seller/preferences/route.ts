import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { z } from "zod"

import { hasPermission } from "@/lib/rbac"
import { updateSellerPreferences } from "@/lib/recommendations"

const updatePreferencesSchema = z.object({
  addFavoriteCategory: z.number().optional(),
  removeFavoriteCategory: z.number().optional(),
  hideProduct: z.number().optional(),
  unhideProduct: z.number().optional(),
})

export async function POST(request: Request) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const allowed = await hasPermission(
      session.user.id,
      "dashboard:seller:access"
    )
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const validated = updatePreferencesSchema.parse(body)

    const result = await updateSellerPreferences(session.user.id, validated)

    // Extract category IDs from categoryScores JSON
    const categoryScores =
      (result.categoryScores as Array<{
        categoryId: number
        score: number
      }>) || []
    const favoriteCategories = categoryScores
      .sort((a, b) => b.score - a.score)
      .map((c) => c.categoryId)

    return NextResponse.json({
      success: true,
      data: {
        favoriteCategories,
      },
    })
  } catch (error) {
    console.error("[API] Failed to update preferences:", error)
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request body", details: error.errors },
        { status: 400 }
      )
    }
    return NextResponse.json(
      { error: "Failed to update preferences" },
      { status: 500 }
    )
  }
}

export async function GET() {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const allowed = await hasPermission(
      session.user.id,
      "dashboard:seller:access"
    )
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { db } = await import("@/lib/prisma")
    const preferences = await db.sellerPreferences.findUnique({
      where: { sellerId: session.user.id },
      select: {
        categoryScores: true,
        avgOrderValue: true,
        priceRangeMin: true,
        priceRangeMax: true,
        totalOrders: true,
        totalProducts: true,
        lastOrderAt: true,
      },
    })

    // Extract category IDs from categoryScores JSON
    const categoryScores =
      (preferences?.categoryScores as Array<{
        categoryId: number
        score: number
      }>) || []
    const favoriteCategories = categoryScores
      .sort((a, b) => b.score - a.score)
      .map((c) => c.categoryId)

    return NextResponse.json({
      success: true,
      data: {
        favoriteCategories,
        avgOrderValue: preferences?.avgOrderValue || 0,
        priceRange: {
          min: preferences?.priceRangeMin || 0,
          max: preferences?.priceRangeMax || 0,
        },
        totalOrders: preferences?.totalOrders || 0,
        totalProducts: preferences?.totalProducts || 0,
        lastOrderAt: preferences?.lastOrderAt || null,
      },
    })
  } catch (error) {
    console.error("[API] Failed to get preferences:", error)
    return NextResponse.json(
      { error: "Failed to get preferences" },
      { status: 500 }
    )
  }
}
