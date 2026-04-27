import { NextResponse } from "next/server"
import NextAuth from "next-auth"

import type { NextRequest } from "next/server"

import { isGuestRoute, isPublicRoute } from "@/lib/auth-routes"
import {
  ensureLocalizedPathname,
  getLocaleFromPathname,
  getPreferredLocale,
  isPathnameMissingLocale,
} from "@/lib/i18n"
import { ensureWithoutPrefix } from "@/lib/utils"

import authConfig from "@/auth.config"

// Use edge-compatible auth without database
const { auth } = NextAuth(authConfig)

function resolveLocaleForRedirect(request: NextRequest) {
  const pathnameLocale = getLocaleFromPathname(request.nextUrl.pathname)
  if (pathnameLocale) {
    return pathnameLocale
  }

  const referer = request.headers.get("referer")
  if (referer) {
    try {
      const refererPathname = new URL(referer).pathname
      const refererLocale = getLocaleFromPathname(refererPathname)

      if (refererLocale) {
        return refererLocale
      }
    } catch {
      // Ignore malformed referer values and fallback to preferred locale.
    }
  }

  return getPreferredLocale(request)
}

function redirect(pathname: string, request: NextRequest) {
  const { search, hash } = request.nextUrl
  let resolvedPathname = pathname

  if (isPathnameMissingLocale(pathname)) {
    const preferredLocale = resolveLocaleForRedirect(request)
    resolvedPathname = ensureLocalizedPathname(pathname, preferredLocale)
  }
  if (search) {
    resolvedPathname += search
  }
  if (hash) {
    resolvedPathname += hash
  }

  const redirectUrl = new URL(resolvedPathname, request.url).toString()
  return NextResponse.redirect(redirectUrl)
}

export default auth(async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const timestamp = new Date().toISOString()

  console.log(`[MIDDLEWARE] ${timestamp} - Processing: ${pathname}`)
  console.log(`[MIDDLEWARE] 🚨 MIDDLEWARE IS RUNNING FOR: ${pathname}`)

  // Skip middleware for API routes (including NextAuth and UploadThing)
  if (pathname.startsWith("/api/")) {
    console.log(`[MIDDLEWARE] Skipping API route: ${pathname}`)
    return NextResponse.next()
  }

  const locale = getLocaleFromPathname(pathname)
  const pathnameWithoutLocale = ensureWithoutPrefix(pathname, `/${locale}`)
  const isNotPublic = !isPublicRoute(pathnameWithoutLocale)

  console.log(
    `[MIDDLEWARE] Locale: ${locale}, PathWithoutLocale: ${pathnameWithoutLocale}, IsNotPublic: ${isNotPublic}`
  )
  console.log(
    `[MIDDLEWARE] isPublicRoute(${pathnameWithoutLocale}) = ${isPublicRoute(pathnameWithoutLocale)}`
  )
  console.log(
    `[MIDDLEWARE] isGuestRoute(${pathnameWithoutLocale}) = ${isGuestRoute(pathnameWithoutLocale)}`
  )
  console.log(`[MIDDLEWARE] About to check isNotPublic: ${isNotPublic}`)

  // Handle authentication for protected and guest routes
  if (isNotPublic) {
    console.log(
      `[MIDDLEWARE] 🔐 Processing protected route: ${pathnameWithoutLocale}`
    )

    try {
      // Get session using the edge-compatible auth function
      const session = (request as any).auth || null
      const isAuthenticated = !!session?.user
      const isGuest = isGuestRoute(pathnameWithoutLocale)
      const isProtected = !isGuest

      console.log(
        `[MIDDLEWARE] Session exists: ${isAuthenticated}, IsGuest: ${isGuest}, IsProtected: ${isProtected}`
      )

      if (session) {
        console.log(`[MIDDLEWARE] Session details:`, {
          id: session.user?.id,
          email: session.user?.email,
          name: session.user?.name,
        })
      } else {
        console.log(`[MIDDLEWARE] No session found`)
      }

      // Redirect authenticated users away from guest routes
      if (isAuthenticated && isGuest) {
        console.log(
          `[MIDDLEWARE] Redirecting authenticated user away from guest route`
        )

        // Dynamic redirect based on user's dashboard permissions
        const dashboards = session.dashboards || {}
        let redirectPath = "/"

        if (dashboards.admin) {
          redirectPath = "/dashboards/admin/analytics"
        } else if (dashboards.seller) {
          redirectPath = "/dashboards/seller/content"
        } else if (dashboards.warehouse) {
          redirectPath = "/dashboards/warehouse"
        } else if (dashboards.delivery) {
          redirectPath = "/delivery"
        } else {
          redirectPath = process.env.HOME_PATHNAME || "/"
        }

        console.log(`[MIDDLEWARE] Dynamic redirect path: ${redirectPath}`)
        return redirect(redirectPath, request)
      }

      // Redirect unauthenticated users from protected routes to sign-in
      if (!isAuthenticated && isProtected) {
        console.log(
          `[MIDDLEWARE] 🚨 REDIRECTING TO SIGN-IN - Reason: not authenticated and protected route`
        )
        console.log(
          `[MIDDLEWARE] isAuthenticated: ${isAuthenticated}, isProtected: ${isProtected}`
        )
        console.log(
          `[MIDDLEWARE] pathnameWithoutLocale: ${pathnameWithoutLocale}`
        )
        let redirectPathname = "/sign-in"

        // Maintain the original path for redirection
        if (pathnameWithoutLocale !== "") {
          redirectPathname = `/sign-in?callbackUrl=${encodeURIComponent(pathname)}`
        }

        console.log(`[MIDDLEWARE] Final redirect path: ${redirectPathname}`)
        return redirect(redirectPathname, request)
      }

      // Skip RBAC in middleware for edge runtime compatibility
      // Dashboard access will be handled by page-level RBAC checks
      if (isAuthenticated && pathnameWithoutLocale.startsWith("/dashboards")) {
        console.log(
          `[MIDDLEWARE] 🚨 EDGE RUNTIME: Skipping dashboard RBAC in middleware - page-level RBAC will handle authorization`
        )
      }
    } catch (error) {
      console.error(`[MIDDLEWARE] Error during session processing:`, error)
      // If there's an error getting the session, treat as unauthenticated
      if (!isGuestRoute(pathnameWithoutLocale)) {
        console.log(`[MIDDLEWARE] Session error - redirecting to sign-in`)
        return redirect("/sign-in", request)
      }
    }
  }

  // Redirect to localized URL if the pathname is missing a locale
  if (!locale) {
    console.log(`[MIDDLEWARE] No locale found, redirecting to add locale`)
    return redirect(pathname, request)
  }

  console.log(`[MIDDLEWARE] Processing complete - allowing request to continue`)

  return NextResponse.next()
})

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes) - IMPORTANT: This excludes /api/uploadthing
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, sitemap.xml, robots.txt (metadata files)
     * - manifest.json (PWA manifest)
     * - sw.js, workbox-*.js, worker-*.js (service worker files)
     * - fallback-*.js (PWA fallback files)
     * - icons folder (PWA icons)
     * - images folder
     * - docs
     * - offline (PWA offline fallback page)
     */
    "/((?!api|_next/static|_next/image|favicon.ico|icon.ico|sitemap.xml|robots.txt|manifest.json|sw.js|workbox-.*\\.js|worker-.*\\.js|fallback-.*\\.js|icons|images|docs|offline).*)",
  ],
}
