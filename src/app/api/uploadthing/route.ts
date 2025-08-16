import { createRouteHandler } from "uploadthing/next";

import { ourFileRouter } from "./core";

console.log("UploadThing route handler initializing...");
console.log("Environment check:", {
  hasToken: !!process.env.UPLOADTHING_TOKEN,
  tokenLength: process.env.UPLOADTHING_TOKEN?.length,
  nodeEnv: process.env.NODE_ENV
});

// Export routes for Next App Router (v7)
export const { GET, POST } = createRouteHandler({
  router: ourFileRouter,
  config: {
    token: process.env.UPLOADTHING_TOKEN,
    logLevel: "Debug",
    isDev: process.env.NODE_ENV === "development",
  }
});

console.log("UploadThing route handler initialized successfully");

