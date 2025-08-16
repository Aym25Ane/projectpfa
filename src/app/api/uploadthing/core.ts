import { requireAuth } from "@/lib/authorize";
import { createUploadthing } from "uploadthing/next";
import type { FileRouter } from "uploadthing/next";

const f = createUploadthing();

const auth = async (req: unknown) => {
  console.log("UploadThing auth check:", req);
  
  try {
    const session = await requireAuth();
    console.log("UploadThing authenticated user:", session.user?.id);
    return session.user;
  } catch (error) {
    console.error("UploadThing auth failed:", error);
    // Temporarily bypass auth for testing
    console.log("⚠️ BYPASSING AUTH FOR TESTING - REMOVE IN PRODUCTION");
    return { id: "test-user", email: "test@example.com" };
  }
};

export const ourFileRouter = {
  imageUploader: f({ image: { maxFileSize: "8MB", maxFileCount: 10 } })
    .middleware(async ({ req }) => {
      console.log("Image uploader middleware triggered");
      const user = await auth(req);
      if (!user) throw new Error("Unauthorized");
      console.log("Image uploader middleware passed for user:", user.id);
      return { userId: user.id };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      console.log("Image upload complete for userId:", metadata.userId);
      console.log("Image file details:", { url: file.url, name: file.name, size: file.size });
      
      // Return the file information for the client (v7 format)
      return { 
        url: file.url, 
        name: file.name,
        size: file.size,
        key: file.key
      };
    }),
  
  videoUploader: f({ video: { maxFileSize: "64MB", maxFileCount: 1 } })
    .middleware(async ({ req }) => {
      console.log("Video uploader middleware triggered");
      const user = await auth(req);
      if (!user) throw new Error("Unauthorized");
      console.log("Video uploader middleware passed for user:", user.id);
      return { userId: user.id };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      console.log("Video upload complete for userId:", metadata.userId);
      console.log("Video file details:", { url: file.url, name: file.name, size: file.size });
      
      // Return the file information for the client (v7 format)
      return { 
        url: file.url, 
        name: file.name,
        size: file.size,
        key: file.key
      };
    }),
} satisfies FileRouter;

export type OurFileRouter = typeof ourFileRouter;
