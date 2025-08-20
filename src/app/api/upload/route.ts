import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"
import { requireAuth } from "@/lib/authorize"
import { UploadThingError, UTApi } from "uploadthing/server"
import type { UploadFileResult } from "uploadthing/types"

const utapi = new UTApi()

export async function POST(request: NextRequest) {
  try {
    console.log("Upload API route hit")
    
    // Check authentication
    try {
      await requireAuth()
    } catch (error) {
      console.error("Auth failed in upload route:", error)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const formData = await request.formData()
    const files = formData.getAll("files") as File[]
    
    if (!files || files.length === 0) {
      return NextResponse.json({ error: "No files provided" }, { status: 400 })
    }

    console.log(`Uploading ${files.length} files`)

    // Upload files to UploadThing
    const uploadResults = await Promise.all(
      files.map(async (file) => {
        try {
          const result = await utapi.uploadFiles(file)
          return result
        } catch (error) {
          console.error(`Failed to upload ${file.name}:`, error)
          throw error
        }
      })
    )

    // Transform results
    const successfulUploads = uploadResults
      .filter((result: UploadFileResult) => result.data !== null)
      .map((result: UploadFileResult) => ({
        url: result.data!.url,
        name: result.data!.name,
        size: result.data!.size,
        key: result.data!.key,
      }))

    console.log(`Successfully uploaded ${successfulUploads.length} files`)

    return NextResponse.json(successfulUploads)

  } catch (error) {
    console.error("Upload error:", error)
    
    if (error instanceof UploadThingError) {
      return NextResponse.json(
        { error: `Upload failed: ${error.message}` },
        { status: 400 }
      )
    }
    
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
