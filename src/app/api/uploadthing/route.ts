import { createRouteHandler } from "uploadthing/next";
import { NextRequest, NextResponse } from "next/server";

import { ourFileRouter } from "./core";

// Specify Node.js runtime to avoid edge runtime issues in production
export const runtime = "nodejs";

console.log("UploadThing route handler initializing...");
console.log("Environment check:", {
  hasToken: !!process.env.UPLOADTHING_TOKEN,
  tokenLength: process.env.UPLOADTHING_TOKEN?.length,
  tokenPrefix: process.env.UPLOADTHING_TOKEN?.substring(0, 10) + "...",
  nodeEnv: process.env.NODE_ENV,
  isDev: process.env.NODE_ENV === "development",
  allEnvKeys: Object.keys(process.env).filter(key => key.includes('UPLOAD')),
});

// Validate token
if (!process.env.UPLOADTHING_TOKEN) {
  console.error("❌ UPLOADTHING_TOKEN is missing!");
  console.error("Available environment variables:", Object.keys(process.env).sort());
}

// Create the route handlers with enhanced error handling
const handlers = createRouteHandler({
  router: ourFileRouter,
  config: {
    token: process.env.UPLOADTHING_TOKEN,
    logLevel: "Debug",
    isDev: process.env.NODE_ENV === "development",
    // Remove callbackUrl - let UploadThing auto-detect
  }
});

// Wrap GET handler with error handling
export async function GET(req: NextRequest) {
  try {
    console.log("UploadThing GET request received");
    return await handlers.GET(req);
  } catch (error) {
    console.error("UploadThing GET error:", error);
    return NextResponse.json(
      { error: "Internal server error during GET" },
      { status: 500 }
    );
  }
}

// Wrap POST handler with enhanced error handling
export async function POST(req: NextRequest) {
  try {
    console.log("UploadThing POST request received");
    console.log("Request headers:", Object.fromEntries(req.headers.entries()));
    
    const result = await handlers.POST(req);
    console.log("UploadThing POST completed successfully");
    return result;
  } catch (error) {
    console.error("UploadThing POST error:", error);
    
    // Return proper JSON error response
    return NextResponse.json(
      { 
        error: "Upload failed", 
        message: error instanceof Error ? error.message : "Unknown error",
        details: process.env.NODE_ENV === "development" ? error : undefined
      },
      { status: 500 }
    );
  }
}

console.log("UploadThing route handler initialized successfully");

