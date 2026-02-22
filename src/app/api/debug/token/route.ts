import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { getToken } from "next-auth/jwt"

import type { NextRequest } from "next/server"

import { hasPermission } from "@/lib/rbac"

export async function GET(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const allowed = await hasPermission(
      session.user.id,
      "dashboard:admin:access"
    )
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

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
      secretUsed: secret ? "found" : "missing",
      cookies: request.cookies.toString(),
      environment: process.env.NODE_ENV,
    })
  } catch (error) {
    console.error("[DEBUG] Error getting token:", error)
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Unknown error",
      authSecret: !!process.env.AUTH_SECRET,
      nextAuthSecret: !!process.env.NEXTAUTH_SECRET,
      environment: process.env.NODE_ENV,
    })
  }
}
