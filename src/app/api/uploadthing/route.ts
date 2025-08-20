import { createRouteHandler } from "uploadthing/next";

import { ourFileRouter } from "./core";

// Specify Node.js runtime to avoid edge runtime issues in development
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

// Export routes for Next App Router (v7) - Let UploadThing auto-detect URLs
export const { GET, POST } = createRouteHandler({
  router: ourFileRouter,
  config: {
    token: process.env.UPLOADTHING_TOKEN,
    logLevel: "Debug",
    isDev: process.env.NODE_ENV === "development",
    // Remove callbackUrl - let UploadThing auto-detect
  }
});

console.log("UploadThing route handler initialized successfully");

