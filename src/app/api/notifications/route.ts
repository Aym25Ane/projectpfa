import { createHmac } from "crypto"

import { NextResponse } from "next/server"
import { auth } from "@/auth"

import { hasPermission } from "@/lib/rbac"

const NOTIFICATION_SERVICE_URL =
  process.env.NOTIFICATION_SERVICE_URL || "http://localhost:8080"
const NOTIFICATION_SERVICE_SECRET = process.env.NOTIFICATION_SERVICE_HMAC_SECRET

/**
 * Generate HMAC signature matching Go service expectations:
 * Base64 encoded HMAC-SHA256 of: method + path + body + timestamp
 */
function generateHmacSignature(
  method: string,
  path: string,
  body: string,
  timestamp: string
): string {
  if (!NOTIFICATION_SERVICE_SECRET) {
    throw new Error("NOTIFICATION_SERVICE_HMAC_SECRET is not configured")
  }
  const message = method + path + body + timestamp
  return createHmac("sha256", NOTIFICATION_SERVICE_SECRET)
    .update(message)
    .digest("base64")
}

/**
 * GET /api/notifications
 *
 * Fetches notifications for the current user from the notification service
 */
export async function GET(request: Request) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const allowed = await hasPermission(session.user.id, "notifications:view")
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    if (!NOTIFICATION_SERVICE_SECRET) {
      return NextResponse.json(
        { error: "Notification service not configured" },
        { status: 503 }
      )
    }

    // Parse query params
    const url = new URL(request.url)
    const limit = url.searchParams.get("limit") || "20"
    const offset = url.searchParams.get("offset") || "0"

    // Path for signature (without query params - Go uses r.URL.Path)
    const pathForSignature = `/v1/users/${session.user.id}/notifications`
    const fullPath = `${pathForSignature}?limit=${limit}&offset=${offset}`
    const timestamp = new Date().toISOString()
    const signature = generateHmacSignature(
      "GET",
      pathForSignature,
      "",
      timestamp
    )

    const response = await fetch(`${NOTIFICATION_SERVICE_URL}${fullPath}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "X-Timestamp": timestamp,
        "X-Signature": signature,
      },
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error(
        "[API] Failed to fetch notifications:",
        response.status,
        errorText
      )
      return NextResponse.json(
        { error: "Failed to fetch notifications" },
        { status: response.status }
      )
    }

    const result = await response.json()

    return NextResponse.json(result)
  } catch (error) {
    console.error("[API] Error fetching notifications:", error)
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch notifications",
      },
      { status: 500 }
    )
  }
}
