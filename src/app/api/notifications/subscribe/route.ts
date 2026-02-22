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
 * POST /api/notifications/subscribe
 *
 * Registers a Web Push subscription for the current user
 */
export async function POST(request: Request) {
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

    const { subscription } = await request.json()

    if (!subscription || !subscription.endpoint) {
      return NextResponse.json(
        { error: "Invalid subscription data" },
        { status: 400 }
      )
    }

    // Extract keys from the subscription
    const p256dh = subscription.keys?.p256dh
    const authKey = subscription.keys?.auth

    if (!p256dh || !authKey) {
      return NextResponse.json(
        { error: "Missing subscription keys" },
        { status: 400 }
      )
    }

    const path = "/v1/subscriptions"
    const body = JSON.stringify({
      user_id: session.user.id,
      endpoint: subscription.endpoint,
      keys: {
        p256dh,
        auth: authKey,
      },
      user_agent: request.headers.get("user-agent") || undefined,
      locale: "en",
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    })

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
        "[API] Failed to register subscription:",
        response.status,
        errorText
      )
      return NextResponse.json(
        { error: "Failed to register subscription" },
        { status: response.status }
      )
    }

    const result = await response.json()

    return NextResponse.json({
      success: true,
      subscriptionId: result.id,
    })
  } catch (error) {
    console.error("[API] Error registering subscription:", error)
    return NextResponse.json(
      { error: "Failed to register subscription" },
      { status: 500 }
    )
  }
}
