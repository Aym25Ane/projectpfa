import { NextResponse } from "next/server"
import { auth } from "@/auth"

import { getAllWarehousesCashData } from "@/components/dashboards/cash-management/_lib/queries"

export async function GET() {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const data = await getAllWarehousesCashData()

    return NextResponse.json(data)
  } catch (error) {
    console.error("Error fetching all warehouses cash data:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
