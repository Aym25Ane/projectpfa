import { NextResponse } from "next/server"
import { jwtVerify } from "jose"

import { db } from "@/lib/prisma"

// Secret key for signing impersonation tokens
const IMPERSONATION_SECRET = new TextEncoder().encode(
  process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "impersonation-secret-key"
)

// GET: Validate a return token and get admin info for restoring session
export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const token = url.searchParams.get("token")

    if (!token) {
      return NextResponse.json({ error: "Token is required" }, { status: 400 })
    }

    // Verify the JWT token
    let payload
    try {
      const result = await jwtVerify(token, IMPERSONATION_SECRET)
      payload = result.payload
    } catch {
      return NextResponse.json(
        { error: "Invalid or expired return token" },
        { status: 401 }
      )
    }

    if (payload.type !== "return") {
      return NextResponse.json({ error: "Invalid token type" }, { status: 401 })
    }

    const adminId = payload.adminId as string

    // Get admin user data
    const admin = await db.user.findUnique({
      where: { id: adminId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        image: true,
      },
    })

    if (!admin) {
      return NextResponse.json({ error: "Admin not found" }, { status: 404 })
    }

    console.log(
      `[IMPERSONATION] Return token validated for admin ${admin.email} (${admin.id})`
    )

    return NextResponse.json({
      valid: true,
      admin: {
        id: admin.id,
        email: admin.email,
        name: `${admin.firstName} ${admin.lastName}`,
        avatar: admin.image || "/images/avatars/male-01.svg",
      },
    })
  } catch (error) {
    console.error("[IMPERSONATION] Error validating return token:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
