import { NextResponse } from "next/server"

import { db } from "@/lib/prisma"

export async function GET() {
  try {
    const data = await db.user.findMany({
      where: {
        userRoles: {
          some: {
            role: { name: "Affiliate" },
          },
        },
      },
      select: { id: true, firstName: true, lastName: true },
      orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
    })
    return NextResponse.json({ success: true, data })
  } catch (error) {
    console.error({ error })
    return NextResponse.json(
      { success: false, error: "Failed to fetch affiliates" },
      { status: 500 }
    )
  }
}
