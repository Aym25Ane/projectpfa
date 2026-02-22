import { revalidateTag } from "next/cache"
import { NextResponse } from "next/server"
import { auth } from "@/auth"

import { hasPermission } from "@/lib/rbac"

export async function POST() {
  try {
    const session = await auth()

    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      )
    }

    const allowed = await hasPermission(session.user.id, "profile:view")
    if (!allowed) {
      return NextResponse.json(
        { success: false, error: "Forbidden" },
        { status: 403 }
      )
    }

    // Clear all seller-specific cache tags
    revalidateTag(`seller-${session.user.id}`)
    revalidateTag(`user-${session.user.id}`)
    revalidateTag("seller-inventory")
    revalidateTag("warehouses")

    // Also clear any product-specific caches for this seller
    // This ensures complete cleanup of cached data
    revalidateTag(`seller-context-${session.user.id}`)

    return NextResponse.json({
      success: true,
      message: "Cache cleared successfully",
    })
  } catch (error) {
    console.error("Cache clear error:", error)
    return NextResponse.json(
      { success: false, error: "Failed to clear cache" },
      { status: 500 }
    )
  }
}
