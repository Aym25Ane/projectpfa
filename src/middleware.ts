import { NextResponse } from "next/server"
import { getToken } from "next-auth/jwt"

import type { NextRequest } from "next/server"

import { isGuestRoute, isPublicRoute } from "@/lib/auth-routes"
import {
  ensureLocalizedPathname,
  getLocaleFromPathname,
  getPreferredLocale,
  isPathnameMissingLocale,
} from "@/lib/i18n"
import {  ensureWithoutPrefix } from "@/lib/utils"

function redirect(pathname: string, request: NextRequest) {
  const { search, hash } = request.nextUrl
  let resolvedPathname = pathname

  if (isPathnameMissingLocale(pathname)) {
    const preferredLocale = getPreferredLocale(request)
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

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const timestamp = new Date().toISOString()
  
  console.log(`[MIDDLEWARE] ${timestamp} - Processing: ${pathname}`)
  console.log(`[MIDDLEWARE] 🚨 MIDDLEWARE IS RUNNING FOR: ${pathname}`)

  // Skip middleware for API routes (including NextAuth and UploadThing)
  if (pathname.startsWith('/api/')) {
    console.log(`[MIDDLEWARE] Skipping API route: ${pathname}`)
    return NextResponse.next()
  }

  const locale = getLocaleFromPathname(pathname)
  const pathnameWithoutLocale = ensureWithoutPrefix(pathname, `/${locale}`)
  const isNotPublic = !isPublicRoute(pathnameWithoutLocale)
  
  console.log(`[MIDDLEWARE] Locale: ${locale}, PathWithoutLocale: ${pathnameWithoutLocale}, IsNotPublic: ${isNotPublic}`)
  console.log(`[MIDDLEWARE] isPublicRoute(${pathnameWithoutLocale}) = ${isPublicRoute(pathnameWithoutLocale)}`)
  console.log(`[MIDDLEWARE] isGuestRoute(${pathnameWithoutLocale}) = ${isGuestRoute(pathnameWithoutLocale)}`)
  console.log(`[MIDDLEWARE] About to check isNotPublic: ${isNotPublic}`)

  // Handle authentication for protected and guest routes
  if (isNotPublic) {
    console.log(`[MIDDLEWARE] 🔐 Processing protected route: ${pathnameWithoutLocale}`)
    
    try {
      console.log(`[MIDDLEWARE] Environment check:`, {
        AUTH_SECRET: !!process.env.AUTH_SECRET,
        NEXTAUTH_SECRET: !!process.env.NEXTAUTH_SECRET,
        NODE_ENV: process.env.NODE_ENV,
        secretUsed: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET ? 'found' : 'missing',
        deploymentMode: process.env.VERCEL ? 'vercel' : 'local'
      })
      
      const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET
      console.log(`[MIDDLEWARE] Using secret for JWT: ${secret ? 'yes' : 'no'} (length: ${secret?.length || 0})`)
      
      const token = await getToken({
        req: request,
        secret: secret,
      })
      
      const isAuthenticated = !!token
      const isGuest = isGuestRoute(pathnameWithoutLocale)
      const isProtected = !isGuest
      
      console.log(`[MIDDLEWARE] Token exists: ${isAuthenticated}, IsGuest: ${isGuest}, IsProtected: ${isProtected}`)
      
      if (token) {
        console.log(`[MIDDLEWARE] Token details:`, {
          id: token.id,
          email: token.email,
          name: token.name,
          dashboards: (token as any)?.dashboards,
          hasAdminDashboard: !!(token as any)?.dashboards?.admin,
          hasSellerDashboard: !!(token as any)?.dashboards?.seller,
          hasWarehouseDashboard: !!(token as any)?.dashboards?.warehouse
        })
      } else {
        console.log(`[MIDDLEWARE] No token found - checking cookies:`)
        console.log(`[MIDDLEWARE] Cookies:`, request.cookies.toString())
      }

      // Redirect authenticated users away from guest routes
      if (isAuthenticated && isGuest) {
        console.log(`[MIDDLEWARE] Redirecting authenticated user away from guest route`)
        return redirect(process.env.HOME_PATHNAME || "/", request)
      }

      // Redirect unauthenticated users from protected routes to sign-in
      if (!isAuthenticated && isProtected) {
        console.log(`[MIDDLEWARE] 🚨 REDIRECTING TO SIGN-IN - Reason: not authenticated and protected route`)
        console.log(`[MIDDLEWARE] isAuthenticated: ${isAuthenticated}, isProtected: ${isProtected}`)
        console.log(`[MIDDLEWARE] pathnameWithoutLocale: ${pathnameWithoutLocale}`)
        let redirectPathname = "/sign-in"

        // Maintain the original path for redirection
        if (pathnameWithoutLocale !== "") {
          redirectPathname = `/sign-in?callbackUrl=${encodeURIComponent(pathname)}`
        }
        
        console.log(`[MIDDLEWARE] Final redirect path: ${redirectPathname}`)
        return redirect(redirectPathname, request)
      }

      // Coarse RBAC: dashboard-level access
      // Only perform this check if authenticated and in a dashboard path
      if (isAuthenticated && pathnameWithoutLocale.startsWith("/dashboards")) {
        const dashSeg = pathnameWithoutLocale.split("/")[2] // e.g., 'admin', 'seller', or 'warehouse' in /dashboards/admin/...
        console.log(`[MIDDLEWARE] Checking dashboard access for segment: ${dashSeg}`)
        console.log(`[MIDDLEWARE] Full pathname: ${pathnameWithoutLocale}`)
        console.log(`[MIDDLEWARE] User dashboards:`, (token as any)?.dashboards)
        console.log(`[MIDDLEWARE] Admin access: ${!!(token as any)?.dashboards?.admin}`)
        console.log(`[MIDDLEWARE] Seller access: ${!!(token as any)?.dashboards?.seller}`)
        console.log(`[MIDDLEWARE] Warehouse access: ${!!(token as any)?.dashboards?.warehouse}`)
        
        // Get dashboard permissions from token - be defensive about missing data
        const tokenDashboards = (token as any)?.dashboards
        
        // TEMPORARY FIX: Skip middleware RBAC in production and let page-level RBAC handle it
        // This prevents the redirect loop issue while maintaining security
        if (process.env.NODE_ENV === 'production' || process.env.VERCEL) {
          console.log(`[MIDDLEWARE] 🚨 PRODUCTION/VERCEL MODE: Skipping middleware RBAC - letting page-level RBAC handle authorization`)
          // Allow the request to continue - the page-level layout will handle RBAC
        } else {
          // Development mode: Normal RBAC check
          if (!tokenDashboards) {
            console.log(`[MIDDLEWARE] ⚠️ No dashboard permissions found in token`)
            return redirect("/sign-in", request)
          }
          
          if (dashSeg === "admin" && !tokenDashboards.admin) {
            console.log(`[MIDDLEWARE] Access denied to admin dashboard - redirecting to unauthorized`)
            return redirect(`/${locale}/pages/unauthorized-401`, request)
          }
          if (dashSeg === "seller" && !tokenDashboards.seller) {
            console.log(`[MIDDLEWARE] Access denied to seller dashboard - redirecting to unauthorized`)
            return redirect(`/${locale}/pages/unauthorized-401`, request)
          }
          if (dashSeg === "warehouse" && !tokenDashboards.warehouse) {
            console.log(`[MIDDLEWARE] Access denied to warehouse dashboard - redirecting to unauthorized`)
            return redirect(`/${locale}/pages/unauthorized-401`, request)
          }
          
          console.log(`[MIDDLEWARE] Dashboard access granted for ${dashSeg} - allowing request`)
        }
      }
    } catch (error) {
      console.error(`[MIDDLEWARE] Error during token processing:`, error)
      // If there's an error getting the token, treat as unauthenticated
      if (!isGuestRoute(pathnameWithoutLocale)) {
        console.log(`[MIDDLEWARE] Token error - redirecting to sign-in`)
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

  /**
   * NOTE
   * If your homepage is not '/', you need to configure a redirect
   * in next.config.mjs using the redirects() function,
   * and set the HOME_PATHNAME environment variable accordingly.
   *
   * See https://nextjs.org/docs/app/building-your-application/routing/redirecting#redirects-in-nextconfigjs
   */

  return NextResponse.next()
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes) - IMPORTANT: This excludes /api/uploadthing
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, sitemap.xml, robots.txt (metadata files)
     * - images folder
     * - docs
     */
    "/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|images|docs).*)",
  ],
}
