import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"
import { UTApi } from "uploadthing/server"

const utapi = new UTApi()

export async function POST(request: NextRequest) {
  try {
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
      message: `Successfully deleted ${result.deletedCount} file(s)` 
    })
  } catch (error) {
    console.error("Error deleting files from UploadThing:", error)
    return NextResponse.json(
      { error: "Failed to delete files" },
      { status: 500 }
    )
  }
}
