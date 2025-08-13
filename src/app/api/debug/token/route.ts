import { NextResponse } from "next/server"
import { getToken } from "next-auth/jwt"

import type { NextRequest } from "next/server"

export async function GET(request: NextRequest) {
  try {
    console.log("[DEBUG] Checking token in API route...")
    
    const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET
    console.log("[DEBUG] Secret available:", !!secret)
    
    const token = await getToken({
      req: request,
      secret: secret,
    })

    console.log("[DEBUG] Token result:", !!token)
    
    if (token) {
      console.log("[DEBUG] Token details:", {
        id: token.id,
        email: token.email,
        dashboards: (token as any)?.dashboards,
      })
    }

    return NextResponse.json({
      hasToken: !!token,
      tokenId: token?.id,
      tokenEmail: token?.email,
      dashboards: (token as any)?.dashboards,
      authSecret: !!process.env.AUTH_SECRET,
      nextAuthSecret: !!process.env.NEXTAUTH_SECRET,
      secretUsed: secret ? 'found' : 'missing',
      cookies: request.cookies.toString(),
      environment: process.env.NODE_ENV
    })
  } catch (error) {
    console.error("[DEBUG] Error getting token:", error)
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Unknown error",
      authSecret: !!process.env.AUTH_SECRET,
      nextAuthSecret: !!process.env.NEXTAUTH_SECRET,
      environment: process.env.NODE_ENV
    })
  }
}
