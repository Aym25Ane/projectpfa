import { NextResponse } from "next/server"

import { getManagers } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/queries"

export async function GET() {
  try {
    const managers = await getManagers()
    return NextResponse.json(managers)
  } catch (error) {
    console.error("Error fetching available managers:", error)
    return NextResponse.json(
      { error: "Failed to fetch available managers" },
      { status: 500 }
    )
  }
}
