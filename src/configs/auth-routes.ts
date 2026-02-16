import type { RouteType } from "@/types"

export const routeMap = new Map<string, RouteType>([
  ["/sign-in", { type: "guest" }],
  ["/register", { type: "guest" }],
  ["/forgot-password", { type: "guest" }],
  ["/verify-email", { type: "guest" }],
  ["/new-password", { type: "guest" }],
  ["/impersonate", { type: "public" }], // Impersonation page (token-protected)
  ["/return-to-admin", { type: "public" }], // Return to admin page (token-protected)
  ["/", { type: "public" }],
  ["/offers", { type: "public" }],
  ["/blog", { type: "public" }],
  // PWA-related files
  ["/manifest.json", { type: "public" }],
  ["/icons", { type: "public" }],
  ["/sw.js", { type: "public" }],
  ["/workbox-*.js", { type: "public" }],
  ["/offline", { type: "public" }],
])
