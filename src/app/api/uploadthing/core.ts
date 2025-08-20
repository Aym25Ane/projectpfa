import { auth } from "@/auth";
import { createUploadthing } from "uploadthing/next";
import { UploadThingError } from "uploadthing/server";
import type { FileRouter } from "uploadthing/next";

const f = createUploadthing();

// Enhanced authentication function with detailed production debugging
const getAuthenticatedUser = async () => {
  console.log("UploadThing: Starting authentication check");
  console.log("UploadThing: Environment details:", {
    nodeEnv: process.env.NODE_ENV,
    hasNextAuthUrl: !!process.env.NEXTAUTH_URL,
    hasNextAuthSecret: !!process.env.NEXTAUTH_SECRET,
    timestamp: new Date().toISOString(),
  });
  
  try {
    // Use auth() directly instead of requireAuth to avoid double error throwing
    const session = await auth();
    
    console.log("UploadThing: Session check result:", {
      hasSession: !!session,
      hasUser: !!session?.user,
      hasUserId: !!session?.user?.id,
      userEmail: session?.user?.email,
      sessionKeys: session ? Object.keys(session) : [],
      userKeys: session?.user ? Object.keys(session.user) : [],
    });
    
    if (!session) {
      console.warn("UploadThing: No session found");
      throw new UploadThingError("Authentication required - no session found");
    }
    
    if (!session.user) {
      console.warn("UploadThing: Session exists but no user object");
      throw new UploadThingError("Authentication required - no user in session");
    }
    
    if (!session.user.id) {
      console.warn("UploadThing: User exists but no ID");
      throw new UploadThingError("Authentication required - user has no ID");
    }
    
    console.log("UploadThing: User authenticated successfully:", {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
    });
    
    return session.user;
  } catch (error) {
    console.error("UploadThing: Authentication error:", error);
    console.error("UploadThing: Error type:", typeof error);
    console.error("UploadThing: Error constructor:", error?.constructor?.name);
    
    // Ensure we always throw UploadThingError for proper client error handling
    if (error instanceof UploadThingError) {
      console.log("UploadThing: Re-throwing UploadThingError");
      throw error;
    }
    
    // Convert any other error to UploadThingError
    const message = error instanceof Error ? error.message : "Authentication required to upload files";
    console.log("UploadThing: Converting error to UploadThingError:", message);
    throw new UploadThingError(message);
  }
};

export const ourFileRouter = {
  imageUploader: f({ image: { maxFileSize: "8MB", maxFileCount: 20 } })
    .middleware(async ({ req }: { req: any }) => {
      console.log("UploadThing: Image uploader middleware triggered");
      console.log("UploadThing: Request details:", {
        url: req?.url,
        method: req?.method,
        hasHeaders: !!req?.headers,
        origin: req?.headers?.origin,
        referer: req?.headers?.referer,
        userAgent: req?.headers?.['user-agent']?.substring(0, 50) + "...",
        authorization: req?.headers?.authorization ? "Present" : "Missing",
        cookie: req?.headers?.cookie ? "Present" : "Missing",
      });
      
      const user = await getAuthenticatedUser();
      console.log("UploadThing: Image uploader middleware passed for user:", user.id);
      return { userId: user.id, uploadType: 'image' };
    })
    .onUploadComplete(async ({ metadata, file }: { metadata: any; file: any }) => {
      console.log("UploadThing: Image upload complete for userId:", metadata.userId);
      console.log("UploadThing: Image file details:", { 
        url: file.url, 
        name: file.name, 
        size: file.size,
        key: file.key,
        type: file.type
      });
      
      // Return the file information for the client (v7 format)
      return { 
        url: file.url, 
        name: file.name,
        size: file.size,
        key: file.key,
        uploadType: metadata.uploadType
      };
    }),
  
  videoUploader: f({ video: { maxFileSize: "64MB", maxFileCount: 1 } })
    .middleware(async ({ req }: { req: any }) => {
      console.log("UploadThing: Video uploader middleware triggered");
      console.log("UploadThing: Request details:", {
        url: req?.url,
        method: req?.method,
        hasHeaders: !!req?.headers,
        origin: req?.headers?.origin,
        referer: req?.headers?.referer,
        userAgent: req?.headers?.['user-agent']?.substring(0, 50) + "...",
        authorization: req?.headers?.authorization ? "Present" : "Missing",
        cookie: req?.headers?.cookie ? "Present" : "Missing",
      });
      
      const user = await getAuthenticatedUser();
      console.log("UploadThing: Video uploader middleware passed for user:", user.id);
      return { userId: user.id, uploadType: 'video' };
    })
    .onUploadComplete(async ({ metadata, file }: { metadata: any; file: any }) => {
      console.log("UploadThing: Video upload complete for userId:", metadata.userId);
      console.log("UploadThing: Video file details:", { 
        url: file.url, 
        name: file.name, 
        size: file.size,
        key: file.key,
        type: file.type
      });
      
      // Return the file information for the client (v7 format)
      return { 
        url: file.url, 
        name: file.name,
        size: file.size,
        key: file.key,
        uploadType: metadata.uploadType
      };
    }),
} satisfies FileRouter;

export type OurFileRouter = typeof ourFileRouter;
