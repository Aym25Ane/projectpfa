"use server"

import { createHmac } from "crypto"

// Configuration from environment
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

// Get current timestamp in RFC3339 format
function getTimestamp(): string {
  return new Date().toISOString()
}

// Notification types - matches Go service SendNotificationRequest
export interface NotificationPayload {
  /** Array of user IDs to send notifications to */
  user_ids: string[]
  /** Notification type (e.g., "ORDER.NEW", "STOCK.LOW", "SYSTEM.TEST") */
  type: string
  /** Notification title */
  title?: string
  /** Notification message body */
  body?: string
  /** Optional URL for click action */
  url?: string
  /** Optional icon URL */
  icon?: string
  /** Optional locale (e.g., "en", "fr", "ar") */
  locale?: string
  /** Optional additional data as object */
  data?: Record<string, unknown>
  /** Optional dedupe key to prevent duplicate notifications */
  dedupe_key?: string
  /** Priority: "low", "normal", "high", "urgent" */
  priority?: "low" | "normal" | "high" | "urgent"
  /** TTL in seconds (default: 86400 = 24 hours) */
  ttl_seconds?: number
  /** Idempotency key to prevent duplicate notifications */
  idempotency_key?: string
}

export interface NotificationResult {
  success: boolean
  notification_id?: string
  message?: string
  error?: string
}

/**
 * Send a notification to the notification service
 *
 * @param payload - The notification payload
 * @returns The result of the notification send operation
 */
export async function sendNotification(
  payload: NotificationPayload
): Promise<NotificationResult> {
  try {
    if (!NOTIFICATION_SERVICE_SECRET) {
      console.warn(
        "[Notifications] Service not configured - NOTIFICATION_SERVICE_HMAC_SECRET is missing"
      )
      return {
        success: false,
        error: "Notification service not configured",
      }
    }

    // Validate required fields
    if (!payload.user_ids || payload.user_ids.length === 0) {
      return {
        success: false,
        error: "No user IDs provided",
      }
    }

    const path = "/v1/notifications"
    const body = JSON.stringify(payload)
    const timestamp = getTimestamp()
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
        `[Notifications] Failed to send notification: ${response.status} - ${errorText}`
      )
      return {
        success: false,
        error: `HTTP ${response.status}: ${errorText}`,
      }
    }

    const result = await response.json()

    return {
      success: true,
      notification_id: result.notification_id,
      message: result.message,
    }
  } catch (error) {
    console.error("[Notifications] Error sending notification:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    }
  }
}

/**
 * Send multiple notifications in parallel
 *
 * @param payloads - Array of notification payloads
 * @returns Array of results for each notification
 */
export async function sendNotifications(
  payloads: NotificationPayload[]
): Promise<NotificationResult[]> {
  return Promise.all(payloads.map((payload) => sendNotification(payload)))
}

/**
 * Check if the notification service is healthy
 *
 * @returns true if the service is healthy, false otherwise
 */
export async function isNotificationServiceHealthy(): Promise<boolean> {
  try {
    const response = await fetch(`${NOTIFICATION_SERVICE_URL}/healthz`, {
      method: "GET",
    })
    return response.ok
  } catch {
    return false
  }
}
