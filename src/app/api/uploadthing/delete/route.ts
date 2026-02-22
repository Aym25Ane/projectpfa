import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { UTApi } from "uploadthing/server"

import type { NextRequest } from "next/server"

import { hasPermission } from "@/lib/rbac"

const utapi = new UTApi()

export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const allowed = await hasPermission(session.user.id, "profile:view")
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { keys } = await request.json()

    if (!keys || !Array.isArray(keys) || keys.length === 0) {
      return NextResponse.json(
        { error: "No file keys provided" },
        { status: 400 }
      )
    }

    // Delete files from UploadThing
    const result = await utapi.deleteFiles(keys)

    return NextResponse.json({
      success: true,
      deleted: result.deletedCount,
      message: `Successfully deleted ${result.deletedCount} file(s)`,
    })
  } catch (error) {
    console.error("Error deleting files from UploadThing:", error)
    return NextResponse.json(
      { error: "Failed to delete files" },
      { status: 500 }
    )
  }
}
