import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { SignJWT, jwtVerify } from "jose"

import { db } from "@/lib/prisma"
import { getUserPermissions, hasPermission } from "@/lib/rbac"

// Token expiry time: 5 minutes for impersonation sessions
const TOKEN_EXPIRY_SECONDS = 300

function getImpersonationSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET
  if (!secret) {
    throw new Error("AUTH_SECRET or NEXTAUTH_SECRET must be configured")
  }

  return new TextEncoder().encode(secret)
}

// Generate a signed JWT token for impersonation
async function generateImpersonationToken(data: {
  userId: string
  adminId: string
  adminEmail: string
}): Promise<string> {
  const token = await new SignJWT({
    userId: data.userId,
    adminId: data.adminId,
    adminEmail: data.adminEmail,
    type: "impersonation",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${TOKEN_EXPIRY_SECONDS}s`)
    .sign(getImpersonationSecret())

  return token
}

// Generate a return token for the admin to restore their session
async function generateReturnToken(data: {
  adminId: string
  adminEmail: string
}): Promise<string> {
  const token = await new SignJWT({
    adminId: data.adminId,
    adminEmail: data.adminEmail,
    type: "return",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("24h") // Valid for 24 hours
    .sign(getImpersonationSecret())

  return token
}

// Verify and decode an impersonation token
async function verifyImpersonationToken(token: string): Promise<{
  userId: string
  adminId: string
  adminEmail: string
} | null> {
  try {
    const { payload } = await jwtVerify(token, getImpersonationSecret())
    if (payload.type !== "impersonation") {
      return null
    }
    return {
      userId: payload.userId as string,
      adminId: payload.adminId as string,
      adminEmail: payload.adminEmail as string,
    }
  } catch {
    return null
  }
}

// POST: Generate an impersonation token for a user
export async function POST(req: Request) {
  try {
    // Get current session
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Check if user has admin access
    const hasAdminAccess = await hasPermission(
      session.user.id,
      "dashboard:admin:access"
    )
    if (!hasAdminAccess) {
      return NextResponse.json(
        { error: "Forbidden: Admin access required" },
        { status: 403 }
      )
    }

    // Get target user ID and locale from request body
    const body = await req.json()
    const { userId, locale: requestLocale } = body
    const locale = requestLocale || "en"

    if (!userId) {
      return NextResponse.json(
        { error: "User ID is required" },
        { status: 400 }
      )
    }

    // Check if target user exists
    const targetUser = await db.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
      },
    })

    if (!targetUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    // Don't allow impersonating yourself
    if (targetUser.id === session.user.id) {
      return NextResponse.json(
        { error: "Cannot impersonate yourself" },
        { status: 400 }
      )
    }

    // Generate a signed JWT token for impersonation
    const token = await generateImpersonationToken({
      userId: targetUser.id,
      adminId: session.user.id,
      adminEmail: session.user.email || "",
    })

    // Generate a return token so admin can restore their session later
    const returnToken = await generateReturnToken({
      adminId: session.user.id,
      adminEmail: session.user.email || "",
    })

    // Get user's dashboard permissions to determine which dashboard to redirect to
    const userPermissions = await getUserPermissions(targetUser.id)
    const dashboards = {
      admin: userPermissions.has("dashboard:admin:access"),
      seller: userPermissions.has("dashboard:seller:access"),
      warehouse: userPermissions.has("dashboard:warehouse:access"),
      delivery: userPermissions.has("dashboard:delivery:access"),
    }

    // Determine the default dashboard for this user
    let defaultDashboard = `/${locale}/dashboards`
    if (dashboards.delivery) {
      defaultDashboard = `/${locale}/delivery`
    } else if (dashboards.seller) {
      defaultDashboard = `/${locale}/dashboards/seller/content`
    } else if (dashboards.warehouse) {
      defaultDashboard = `/${locale}/dashboards/warehouse`
    } else if (dashboards.admin) {
      defaultDashboard = `/${locale}/dashboards/admin`
    }

    // Log the impersonation attempt for audit
    console.log(
      `[IMPERSONATION] Admin ${session.user.email} (${session.user.id}) generated impersonation token for user ${targetUser.email} (${targetUser.id})`
    )

    return NextResponse.json({
      token,
      returnToken,
      expiresIn: TOKEN_EXPIRY_SECONDS,
      defaultDashboard,
      dashboards,
      targetUser: {
        id: targetUser.id,
        email: targetUser.email,
        name: `${targetUser.firstName} ${targetUser.lastName}`,
      },
    })
  } catch (error) {
    console.error("[IMPERSONATION] Error generating token:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

// GET: Validate an impersonation token (can be called multiple times)
export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const token = url.searchParams.get("token")
    const locale = url.searchParams.get("locale") || "en"

    if (!token) {
      return NextResponse.json({ error: "Token is required" }, { status: 400 })
    }

    // Verify the JWT token
    const tokenData = await verifyImpersonationToken(token)

    if (!tokenData) {
      return NextResponse.json(
        { error: "Invalid or expired token" },
        { status: 401 }
      )
    }

    // Get user data
    const user = await db.user.findUnique({
      where: { id: tokenData.userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        image: true,
      },
    })

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    // Get user's dashboard permissions
    const userPermissions = await getUserPermissions(user.id)
    const dashboards = {
      admin: userPermissions.has("dashboard:admin:access"),
      seller: userPermissions.has("dashboard:seller:access"),
      warehouse: userPermissions.has("dashboard:warehouse:access"),
      delivery: userPermissions.has("dashboard:delivery:access"),
    }

    // Determine the default dashboard for this user
    let defaultDashboard = `/${locale}/dashboards`
    if (dashboards.delivery) {
      defaultDashboard = `/${locale}/delivery`
    } else if (dashboards.seller) {
      defaultDashboard = `/${locale}/dashboards/seller/content`
    } else if (dashboards.warehouse) {
      defaultDashboard = `/${locale}/dashboards/warehouse`
    } else if (dashboards.admin) {
      defaultDashboard = `/${locale}/dashboards/admin`
    }

    // Generate a return token so admin can restore their session later
    const returnToken = await generateReturnToken({
      adminId: tokenData.adminId,
      adminEmail: tokenData.adminEmail,
    })

    // Log the impersonation validation
    console.log(
      `[IMPERSONATION] Token validated for user ${user.email} (${user.id}) by admin ${tokenData.adminEmail}`
    )

    return NextResponse.json({
      valid: true,
      token, // Return the token so it can be stored
      returnToken, // Return token for restoring admin session
      defaultDashboard,
      dashboards,
      user: {
        id: user.id,
        email: user.email,
        name: `${user.firstName} ${user.lastName}`,
        avatar: user.image || "/images/avatars/male-01.svg",
      },
      impersonatedBy: {
        id: tokenData.adminId,
        email: tokenData.adminEmail,
      },
    })
  } catch (error) {
    console.error("[IMPERSONATION] Error validating token:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
