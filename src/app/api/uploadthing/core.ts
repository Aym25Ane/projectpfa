import { createUploadthing } from "uploadthing/next"
import { UploadThingError } from "uploadthing/server"

import type { FileRouter } from "uploadthing/next"

import { requireAuth } from "@/lib/authorize"

const f = createUploadthing()

const auth = async () => {
  console.log("UploadThing auth check")

  try {
    const session = await requireAuth()
    console.log("UploadThing authenticated user:", session.user?.id)
    return session.user
  } catch (error) {
    console.error("UploadThing auth failed:", error)
    throw new UploadThingError("Authentication required")
  }
}

export const ourFileRouter = {
  // Images are compressed client-side before upload (max ~500KB for products, ~150KB for profiles)
  // Keeping 2MB limit as safety margin for edge cases
  imageUploader: f({ image: { maxFileSize: "2MB", maxFileCount: 20 } })
    .middleware(async ({ req: _req }: { req: any }) => {
      console.log("Image uploader middleware triggered")
      const user = await auth()
      if (!user) throw new UploadThingError("Unauthorized")
      console.log("Image uploader middleware passed for user:", user.id)
      return { userId: user.id }
    })
    .onUploadComplete(
      async ({ metadata, file }: { metadata: any; file: any }) => {
        console.log("Image upload complete for userId:", metadata.userId)
        console.log("Image file details:", {
          url: file.url,
          ufsUrl: file.ufsUrl,
          name: file.name,
          size: file.size,
        })

        // Return the file information for the client (v7 format)
        return {
          url: file.ufsUrl,
          ufsUrl: file.ufsUrl,
          name: file.name,
          size: file.size,
          key: file.key,
        }
      }
    ),

  videoUploader: f({ video: { maxFileSize: "64MB", maxFileCount: 1 } })
    .middleware(async ({ req: _req }: { req: any }) => {
      console.log("Video uploader middleware triggered")
      const user = await auth()
      if (!user) throw new UploadThingError("Unauthorized")
      console.log("Video uploader middleware passed for user:", user.id)
      return { userId: user.id }
    })
    .onUploadComplete(
      async ({ metadata, file }: { metadata: any; file: any }) => {
        console.log("Video upload complete for userId:", metadata.userId)
        console.log("Video file details:", {
          url: file.url,
          ufsUrl: file.ufsUrl,
          name: file.name,
          size: file.size,
        })

        // Return the file information for the client (v7 format)
        return {
          url: file.ufsUrl,
          ufsUrl: file.ufsUrl,
          name: file.name,
          size: file.size,
          key: file.key,
        }
      }
    ),
} satisfies FileRouter

export type OurFileRouter = typeof ourFileRouter
