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
 * POST /api/notifications/test
 *
 * Sends a test notification to the current user
 */
export async function POST() {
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
        {
          error:
            "Notification service not configured. Set NOTIFICATION_SERVICE_HMAC_SECRET in .env",
        },
        { status: 503 }
      )
    }

    const payload = {
      user_ids: [session.user.id],
      type: "SYSTEM.TEST",
      title: "🧪 Test Notification",
      body: `Hello ${session.user.name || "User"}! This is a test notification from the notification service. Time: ${new Date().toLocaleTimeString()}`,
      url: "/dashboards/admin",
      priority: "normal",
      idempotency_key: `test-${session.user.id}-${Date.now()}`,
      data: {
        test: true,
        userId: session.user.id,
        timestamp: new Date().toISOString(),
      },
    }

    const body = JSON.stringify(payload)
    const path = "/v1/notifications"
    const timestamp = new Date().toISOString()
    const signature = generateHmacSignature("POST", path, body, timestamp)

    const response = await fetch(`${NOTIFICATION_SERVICE_URL}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Timestamp": timestamp,
        "X-Signature": signature,
      },
      body,
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error(
        "[API] Failed to send test notification:",
        response.status,
        errorText
      )
      return NextResponse.json(
        { error: `Notification service error: ${errorText}` },
        { status: response.status }
      )
    }

    const result = await response.json()

    return NextResponse.json({
      success: true,
      notification_id: result.notification_id,
      message: "Test notification sent successfully",
    })
  } catch (error) {
    console.error("[API] Error sending test notification:", error)
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to send test notification",
      },
      { status: 500 }
    )
  }
}
