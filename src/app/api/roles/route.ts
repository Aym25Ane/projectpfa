import { NextResponse } from "next/server"

import { db } from "@/lib/prisma"

export async function GET() {
  try {
    const roles = await db.role.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, description: true, isSystem: true },
    })
    return NextResponse.json({ success: true, data: roles })
  } catch (error) {
    console.error({ error })
    return NextResponse.json(
      { success: false, error: "Failed to fetch roles" },
      { status: 500 }
    )
  }
}
