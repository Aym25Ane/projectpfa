/**
 * Delivery Company Webhook Endpoint
 *
 * POST /api/webhooks/delivery/[companyCode]
 *
 * Receives status updates from delivery companies (Ozone, Amana, DHL, etc.)
 * and synchronizes them with our internal delivery tracking system.
 *
 * Features:
 * - Signature validation for security
 * - Company-specific payload parsing
 * - Automatic status mapping (external → internal)
 * - Full audit logging
 * - Idempotent processing (duplicate detection)
 */

import { NextResponse } from "next/server"

import type { NextRequest } from "next/server"

import {
  extractSignature,
  getWebhookConfig,
  logWebhook,
  markWebhookProcessed,
  parseWebhookPayload,
  processWebhookStatusUpdate,
  verifyWebhookSignature,
} from "@/lib/delivery-webhook"
import { db } from "@/lib/prisma"

// ============================================================================
// Route Params
// ============================================================================

interface RouteParams {
  params: Promise<{
    companyCode: string
  }>
}

// ============================================================================
// POST - Receive Webhook
// ============================================================================

export async function POST(request: NextRequest, { params }: RouteParams) {
  const resolvedParams = await params
  const companyCode = resolvedParams.companyCode.toUpperCase()
  const endpoint = `/api/webhooks/delivery/${companyCode}`

  // 1. Find delivery company by code
  const company = await db.deliveryCompany.findUnique({
    where: { code: companyCode },
    select: {
      id: true,
      code: true,
      name: true,
      webhookSecret: true,
      isActive: true,
    },
  })

  if (!company) {
    console.warn(`[Webhook] Unknown company code: ${companyCode}`)
    return NextResponse.json(
      { error: "Unknown delivery company" },
      { status: 404 }
    )
  }

  if (!company.isActive) {
    console.warn(`[Webhook] Company ${companyCode} is inactive`)
    return NextResponse.json(
      { error: "Delivery company is inactive" },
      { status: 403 }
    )
  }

  // 2. Read request body
  let rawBody: string
  let payload: unknown

  try {
    rawBody = await request.text()
    payload = JSON.parse(rawBody)
  } catch (error) {
    console.error(`[Webhook] Failed to parse JSON body:`, error)
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 })
  }

  // 3. Extract headers for logging
  const headers: Record<string, string> = {}
  request.headers.forEach((value, key) => {
    // Skip sensitive headers
    if (!["cookie", "authorization"].includes(key.toLowerCase())) {
      headers[key] = value
    }
  })

  // 4. Log the incoming webhook (before processing)
  let webhookLogId: string | null = null
  try {
    webhookLogId = await logWebhook({
      companyId: company.id,
      endpoint,
      method: "POST",
      headers,
      payload,
    })
  } catch (error) {
    console.error(`[Webhook] Failed to log webhook:`, error)
    // Continue processing even if logging fails
  }

  // 5. Verify signature (if webhook secret is configured)
  const config = getWebhookConfig(companyCode)

  if (company.webhookSecret) {
    const signature = extractSignature(request.headers, config)

    if (!signature) {
      console.warn(
        `[Webhook] Missing signature for ${companyCode} (expected header: ${config.signatureHeader})`
      )

      // Log the failure
      if (webhookLogId) {
        await markWebhookProcessed(webhookLogId, {
          success: false,
          error: "Missing webhook signature",
          errorCode: "INVALID_SIGNATURE",
        })
      }

      return NextResponse.json(
        { error: "Missing webhook signature" },
        { status: 401 }
      )
    }

    const isValid = verifyWebhookSignature(
      rawBody,
      signature,
      company.webhookSecret,
      config
    )

    if (!isValid) {
      console.warn(`[Webhook] Invalid signature for ${companyCode}`)

      // Log the failure
      if (webhookLogId) {
        await markWebhookProcessed(webhookLogId, {
          success: false,
          error: "Invalid webhook signature",
          errorCode: "INVALID_SIGNATURE",
        })
      }

      return NextResponse.json(
        { error: "Invalid webhook signature" },
        { status: 401 }
      )
    }
  } else {
    // No secret configured - log warning but continue
    console.warn(
      `[Webhook] No webhook secret configured for ${companyCode} - skipping signature validation`
    )
  }

  // 6. Parse the payload into our standard format
  const statusUpdate = parseWebhookPayload(payload, companyCode)

  if (!statusUpdate) {
    console.error(`[Webhook] Failed to parse payload for ${companyCode}`)

    if (webhookLogId) {
      await markWebhookProcessed(webhookLogId, {
        success: false,
        error: "Failed to parse webhook payload",
        errorCode: "INVALID_PAYLOAD",
      })
    }

    return NextResponse.json(
      { error: "Invalid payload format" },
      { status: 400 }
    )
  }

  // 7. Process the status update
  const result = await processWebhookStatusUpdate(company.id, statusUpdate)

  // 8. Update webhook log with result
  if (webhookLogId) {
    await markWebhookProcessed(webhookLogId, result)
  }

  // 9. Return appropriate response
  if (result.success) {
    console.info(
      `[Webhook] ${companyCode}: Updated order ${result.deliveryOrderId} from ${result.previousStatus} → ${result.newStatus}`
    )

    return NextResponse.json({
      success: true,
      message: "Status updated successfully",
      deliveryOrderId: result.deliveryOrderId,
      status: result.newStatus,
    })
  }

  // Handle specific error cases
  switch (result.errorCode) {
    case "ORDER_NOT_FOUND":
      console.warn(
        `[Webhook] ${companyCode}: Order not found - tracking: ${statusUpdate.trackingNumber}, ref: ${statusUpdate.externalOrderId}`
      )
      // Return 200 to prevent retries for genuinely unknown orders
      return NextResponse.json({
        success: false,
        error: result.error,
        message: "Order not found - may not be in our system",
      })

    case "STATUS_NOT_FOUND":
    case "MAPPING_NOT_FOUND":
      console.warn(
        `[Webhook] ${companyCode}: Status mapping issue - ${result.error}`
      )
      // Return 200 to prevent retries - admin needs to configure mapping
      return NextResponse.json({
        success: false,
        error: result.error,
        message: "Status not configured - admin action required",
      })

    case "DUPLICATE_UPDATE":
      // This is not really an error - just a no-op
      return NextResponse.json({
        success: true,
        message: "Status already up to date",
        deliveryOrderId: result.deliveryOrderId,
      })

    default:
      console.error(
        `[Webhook] ${companyCode}: Processing error - ${result.error}`
      )
      return NextResponse.json(
        {
          success: false,
          error: result.error ?? "Processing error",
        },
        { status: 500 }
      )
  }
}

// ============================================================================
// GET - Webhook Verification
// ============================================================================

/**
 * Some delivery companies (like Meta's webhooks) require GET verification
 * during initial setup. We support a simple challenge-response.
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  const resolvedParams = await params
  const companyCode = resolvedParams.companyCode.toUpperCase()
  const url = new URL(request.url)

  // Find company
  const company = await db.deliveryCompany.findUnique({
    where: { code: companyCode },
    select: { id: true, isActive: true },
  })

  if (!company || !company.isActive) {
    return NextResponse.json(
      { error: "Unknown or inactive delivery company" },
      { status: 404 }
    )
  }

  // Check for verification challenge
  const challenge = url.searchParams.get("challenge")
  const verifyToken = url.searchParams.get("verify_token")

  if (challenge) {
    // Return challenge for webhook verification
    console.info(`[Webhook] Verification request for ${companyCode}`)
    return new Response(challenge, { status: 200 })
  }

  if (verifyToken) {
    // Some providers use verify_token parameter
    console.info(`[Webhook] Token verification for ${companyCode}`)
    return NextResponse.json({ status: "verified" })
  }

  // Health check
  return NextResponse.json({
    status: "active",
    company: companyCode,
    endpoint: `/api/webhooks/delivery/${companyCode}`,
    timestamp: new Date().toISOString(),
  })
}

// ============================================================================
// OPTIONS - CORS Preflight
// ============================================================================

export async function OPTIONS(req: Request) {
  const configuredOrigins = [
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.NEXTAUTH_URL,
    ...(process.env.WEBHOOK_ALLOWED_ORIGINS
      ? process.env.WEBHOOK_ALLOWED_ORIGINS.split(",")
      : []),
  ]
    .map((origin) => origin?.trim())
    .filter((origin): origin is string => Boolean(origin))

  const origin = req.headers.get("origin")
  const allowedOrigin =
    origin && configuredOrigins.includes(origin) ? origin : configuredOrigins[0]

  return new NextResponse(null, {
    status: 204,
    headers: {
      ...(allowedOrigin
        ? { "Access-Control-Allow-Origin": allowedOrigin }
        : {}),
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers":
        "Content-Type, Authorization, X-Signature, X-Webhook-Signature, Special-Token",
      "Access-Control-Max-Age": "86400",
      Vary: "Origin",
    },
  })
}
