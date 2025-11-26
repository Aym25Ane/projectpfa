import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

import {
  getAvailablePurchasesForReturn,
  searchProductsForReturn,
} from "@/app/[lang]/(dashboard-layout)/dashboards/admin/returns/new/_lib/queries"

const DEFAULT_LIMIT = 10
const MAX_LIMIT = 50

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)

  const rawLimit = searchParams.get("limit")
  const search = searchParams.get("search")?.trim()

  let limit = DEFAULT_LIMIT
  if (rawLimit) {
    const parsed = Number.parseInt(rawLimit, 10)
    if (!Number.isNaN(parsed) && parsed > 0) {
      limit = Math.min(parsed, MAX_LIMIT)
    }
  }

  try {
    const result = search
      ? await searchProductsForReturn(search, limit)
      : await getAvailablePurchasesForReturn(limit)

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          products: [],
          error: "Failed to fetch products",
        },
        { status: 500 }
      )
    }

    return NextResponse.json({ success: true, products: result.products })
  } catch (error) {
    console.error("Error fetching return products:", error)
    return NextResponse.json(
      {
        success: false,
        products: [],
        error: "Unexpected error while fetching products",
      },
      { status: 500 }
    )
  }
}
