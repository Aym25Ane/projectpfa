import { NextResponse } from "next/server"
import { auth } from "@/auth"

import type { NextRequest } from "next/server"

import type { DateRangePreset } from "@/components/dashboards/cash-management/_lib/types"
import { getCashDashboardData } from "@/components/dashboards/cash-management/_lib/queries"

export async function GET(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const warehouseId = searchParams.get("warehouseId")
    const period = (searchParams.get("period") || "allTime") as DateRangePreset

    if (!warehouseId) {
      return NextResponse.json(
        { error: "warehouseId is required" },
        { status: 400 }
      )
    }

    const data = await getCashDashboardData(parseInt(warehouseId), period)

    return NextResponse.json(data)
  } catch (error) {
    console.error("Error fetching cash management data:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
