import { NextResponse } from "next/server"

const NOTIFICATION_SERVICE_URL =
  process.env.NOTIFICATION_SERVICE_URL || "http://localhost:8080"

/**
 * GET /api/notifications/vapid-key
 *
 * Returns the VAPID public key for Web Push subscription
 */
export async function GET() {
  try {
    const response = await fetch(
      `${NOTIFICATION_SERVICE_URL}/v1/push/public-key`,
      {
        method: "GET",
        cache: "force-cache",
      }
    )

    if (!response.ok) {
      return NextResponse.json(
        { error: "Failed to get VAPID key" },
        { status: 500 }
      )
    }

    const data = await response.json()

    return NextResponse.json({
      publicKey: data.public_key,
    })
  } catch (error) {
    console.error("[API] Error getting VAPID key:", error)
    return NextResponse.json(
      { error: "Notification service unavailable" },
      { status: 503 }
    )
  }
}
