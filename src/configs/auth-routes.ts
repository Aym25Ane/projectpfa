import type { RouteType } from "@/types"

export const routeMap = new Map<string, RouteType>([
  ["/sign-in", { type: "guest" }],
  ["/register", { type: "guest" }],
  ["/forgot-password", { type: "guest" }],
  ["/verify-email", { type: "guest" }],
  ["/new-password", { type: "guest" }],
  ["/", { type: "public" }],
  // PWA-related files
  ["/manifest.json", { type: "public" }],
  ["/icons", { type: "public" }],
  ["/sw.js", { type: "public" }],
  ["/workbox-*.js", { type: "public" }],
  ["/offline", { type: "public" }],
])
