import { NextResponse } from "next/server"
import { auth } from "@/auth"

import { db } from "@/lib/prisma"
import { hasPermission } from "@/lib/rbac"

export async function GET() {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const allowed = await hasPermission(session.user.id, "users:view")
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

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
