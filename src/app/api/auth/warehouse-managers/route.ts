import { NextResponse } from "next/server"

import { auth } from "@/auth"
import { db } from "@/lib/prisma"

/**
 * GET /api/auth/warehouse-managers
 *
 * Returns the list of co-managers for the current user's warehouse.
 * Used by the manager switch feature on the warehouse dashboard.
 */
export async function GET() {
  try {
    const session = await auth()

    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      )
    }

    // Get the current user's warehouse
    const currentUser = await db.user.findUnique({
      where: { id: session.user.id },
      select: { managedWarehouseId: true },
    })

    if (!currentUser?.managedWarehouseId) {
      return NextResponse.json({
        success: true,
        managers: [],
      })
    }

    // Get all managers for this warehouse, excluding the current user
    const coManagers = await db.user.findMany({
      where: {
        managedWarehouseId: currentUser.managedWarehouseId,
        id: { not: session.user.id },
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        image: true,
      },
      orderBy: { firstName: "asc" },
    })

    return NextResponse.json({
      success: true,
      managers: coManagers.map((m) => ({
        id: m.id,
        name: `${m.firstName} ${m.lastName}`,
        email: m.email,
        avatar: m.image || "/images/avatars/male-01.svg",
      })),
    })
  } catch (error) {
    console.error("Error fetching warehouse co-managers:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch managers" },
      { status: 500 }
    )
  }
}
