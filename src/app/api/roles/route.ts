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

    const allowed = await hasPermission(session.user.id, "users:assign-role")
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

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
