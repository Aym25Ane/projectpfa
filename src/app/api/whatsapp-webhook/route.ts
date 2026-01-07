/**
 * WhatsApp Webhook Route
 *
 * Handles incoming WhatsApp messages from sellers and responds with stock information.
 * Supports multiple providers (Meta Cloud API, WasenderAPI) via the provider abstraction.
 *
 * Implements compliance best practices:
 * - Opt-out handling (STOP/UNSUBSCRIBE)
 * - Human-like response delays
 * - Response rate tracking
 */

import { NextResponse } from "next/server"

import type {
  ColorSizeMatrix,
  ProductStockDetail,
  ProductStockSummary,
} from "@/lib/products/stock-summary"
import type { SellerVisibilityContext } from "@/lib/seller-visibility"
import type { WhatsAppIncomingMessage } from "@/lib/whatsapp/types"
import type { NextRequest } from "next/server"

import { db } from "@/lib/prisma"
import {
  getProductStockDetail,
  getProductStockSummariesForSeller,
} from "@/lib/products/stock-summary"
import { loadSellerVisibilityContext } from "@/lib/seller-visibility"
import {
  getProviderType,
  getWebhookSecret,
  getWhatsAppProvider,
  getWhatsAppRateLimiter,
  isProviderConfiguredAsync,
} from "@/lib/whatsapp"
import { getWhatsAppCompliance } from "@/lib/whatsapp/compliance"

// For Meta webhook verification (backward compatibility)
const VERIFY_TOKEN = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN

type SellerCommandContext = {
  visibility: SellerVisibilityContext
  sellerName?: string
  sellerFirstName?: string
}

// =============================================================================
// GET - Webhook Verification (Meta Cloud API)
// =============================================================================

export async function GET(request: NextRequest) {
  const url = new URL(request.url)
  const mode = url.searchParams.get("hub.mode")
  const token = url.searchParams.get("hub.verify_token")
  const challenge = url.searchParams.get("hub.challenge")

  // Meta webhook verification
  if (mode === "subscribe" && token && token === VERIFY_TOKEN) {
    console.info("[WhatsApp Webhook] Verification successful")
    return new Response(challenge ?? "", { status: 200 })
  }

  // WasenderAPI may send different verification
  // For now, just return 200 for any GET if provider is wasender
  if (getProviderType() === "wasender") {
    return new Response("OK", { status: 200 })
  }

  return new Response("Forbidden", { status: 403 })
}

// =============================================================================
// POST - Handle Incoming Messages
// =============================================================================

/**
 * Verify WasenderAPI webhook signature
 * WasenderAPI sends the secret in X-Webhook-Signature header
 * Now fetches secret from database config or falls back to env
 */
async function verifyWasenderSignature(request: NextRequest): Promise<boolean> {
  // Get webhook secret from config (DB or env)
  const webhookSecret = await getWebhookSecret()

  // If no secret is configured, skip verification (not recommended for production)
  if (!webhookSecret) {
    console.warn(
      "[WhatsApp Webhook] Webhook secret not configured - skipping signature verification"
    )
    return true
  }

  const signature = request.headers.get("x-webhook-signature")

  if (!signature) {
    console.warn("[WhatsApp Webhook] No X-Webhook-Signature header found")
    return false
  }

  // WasenderAPI uses direct comparison of the secret
  const isValid = signature === webhookSecret

  if (!isValid) {
    console.warn("[WhatsApp Webhook] Invalid webhook signature")
  }

  return isValid
}

export async function POST(request: NextRequest) {
  console.log("[WhatsApp Webhook] Received POST request")
  console.log(
    "[WhatsApp Webhook] Headers:",
    Object.fromEntries(request.headers.entries())
  )

  // Verify webhook signature for WasenderAPI
  if (getProviderType() === "wasender") {
    if (!(await verifyWasenderSignature(request))) {
      console.error("[WhatsApp Webhook] Signature verification failed")
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 })
    }
    console.log("[WhatsApp Webhook] Signature verified successfully")
  }

  const payload = await request.json().catch((err) => {
    console.error("[WhatsApp Webhook] JSON parse error:", err)
    return null
  })

  if (!payload) {
    console.error("[WhatsApp Webhook] Invalid JSON payload")
    return NextResponse.json({ ok: false })
  }

  console.log(
    "[WhatsApp Webhook] Payload received:",
    JSON.stringify(payload, null, 2)
  )

  // Check if provider is configured
  if (!(await isProviderConfiguredAsync())) {
    console.error("[WhatsApp Webhook] No WhatsApp provider configured")
    return NextResponse.json({ ok: false })
  }

  console.log("[WhatsApp Webhook] Provider type:", getProviderType())

  // Get the provider
  let provider
  try {
    provider = getWhatsAppProvider()
  } catch (error) {
    console.error("[WhatsApp Webhook] Failed to get provider:", error)
    return NextResponse.json({ ok: false })
  }

  // Parse messages using the provider's parser
  const messages = provider.parseWebhookPayload(payload)

  if (messages.length === 0) {
    // No messages to process - this is normal for status updates, etc.
    return NextResponse.json({ ok: true })
  }

  console.info(
    `[WhatsApp Webhook] Processing ${messages.length} message(s) via ${provider.name}`
  )

  // Get rate limiter
  const rateLimiter = getWhatsAppRateLimiter()

  // Process each message
  const senderCache = new Map<string, SellerCommandContext | null>()

  for (const message of messages) {
    await processMessage(message, provider, senderCache, rateLimiter)
  }

  return NextResponse.json({ ok: true })
}

// =============================================================================
// Message Processing
// =============================================================================

async function processMessage(
  message: WhatsAppIncomingMessage,
  provider: ReturnType<typeof getWhatsAppProvider>,
  senderCache: Map<string, SellerCommandContext | null>,
  rateLimiter: ReturnType<typeof getWhatsAppRateLimiter>
) {
  const normalised = message.text.trim().toLowerCase()
  const compliance = getWhatsAppCompliance()

  // Record that we received a response (for response rate tracking)
  await compliance.recordResponseReceived("default")

  // ==========================================================================
  // Point 3: Respect Opt-Out Requests
  // ==========================================================================
  if (compliance.isOptOutRequest(normalised)) {
    await compliance.handleOptOut(message.from)
    await sendThrottledReply(
      provider,
      rateLimiter,
      message.from,
      compliance.getOptOutConfirmation(),
      message.messageId
    )
    console.log(`[WhatsApp Webhook] User ${message.from} opted out`)
    return
  }

  // Handle opt-in request (START)
  if (normalised === "start") {
    // Re-enable messaging for this user
    try {
      await db.whatsAppOptOut.delete({
        where: { phoneNumber: message.from },
      })
      await sendThrottledReply(
        provider,
        rateLimiter,
        message.from,
        "Welcome back! You will now receive messages from us. Send 'stock' to see available products or 'help' for more options.",
        message.messageId
      )
      console.log(`[WhatsApp Webhook] User ${message.from} opted back in`)
    } catch {
      // User wasn't opted out
      await sendThrottledReply(
        provider,
        rateLimiter,
        message.from,
        "You are already subscribed. Send 'stock' to see available products or 'help' for more options.",
        message.messageId
      )
    }
    return
  }

  // Check if user has opted out before processing
  if (await compliance.hasOptedOut(message.from)) {
    console.log(
      `[WhatsApp Webhook] Ignoring message from opted-out user: ${message.from}`
    )
    return // Don't respond to opted-out users
  }

  // ==========================================================================
  // Point 4: Check messaging limits
  // ==========================================================================
  const metrics = compliance.getMetrics()
  if (!metrics.canSend) {
    console.warn(
      `[WhatsApp Webhook] Messaging limit reached: ${metrics.blockReason}`
    )
    // Still process the message but don't respond immediately
    // The message will be queued and sent when limits reset
  }

  // Resolve seller context (with caching)
  let senderContext = senderCache.get(message.from)

  if (senderContext === undefined) {
    const resolved = await resolveSellerContext(message.from)
    senderCache.set(message.from, resolved)
    senderContext = resolved
  }

  // Unknown sender
  if (!senderContext) {
    await sendThrottledReply(
      provider,
      rateLimiter,
      message.from,
      "We couldn't find a seller account linked to this number. Please reach out to support to get access.\n\nReply 'STOP' to unsubscribe.",
      message.messageId
    )
    return
  }

  const { visibility, sellerFirstName } = senderContext

  // Get personalized greeting
  const greeting = sellerFirstName
    ? compliance.getTimeBasedGreeting(sellerFirstName)
    : ""

  // Handle "stock" command
  if (normalised === "stock") {
    const summaries = await getProductStockSummariesForSeller(visibility)
    const body = summaries.length
      ? buildStockListResponse(summaries, sellerFirstName)
      : greeting
        ? `${greeting}! No stock data is available right now.`
        : "No stock data is available right now."

    await sendThrottledReply(
      provider,
      rateLimiter,
      message.from,
      body,
      message.messageId
    )
    return
  }

  // Handle numeric input (product selection)
  if (/^\d+$/.test(normalised)) {
    const index = Number.parseInt(normalised, 10)
    const summaries = await getProductStockSummariesForSeller(visibility)
    const selected = summaries[index - 1]

    let body =
      "I could not match that number. Send 'stock' to see the list again."

    if (selected) {
      const detail = await getProductStockDetail(selected.id, {
        visibility,
      })
      body = detail
        ? buildStockDetailResponse(detail)
        : "We could not load stock for that product. Send 'stock' to refresh the list."
    }

    await sendThrottledReply(
      provider,
      rateLimiter,
      message.from,
      body,
      message.messageId
    )
    return
  }

  // Handle "help" command
  if (normalised === "help" || normalised === "aide") {
    const helpText = buildHelpResponse()
    await sendThrottledReply(
      provider,
      rateLimiter,
      message.from,
      helpText,
      message.messageId
    )
    return
  }

  // Default response
  await sendThrottledReply(
    provider,
    rateLimiter,
    message.from,
    "Send 'stock' to see available products or 'help' for more commands.\n\nReply 'STOP' to unsubscribe.",
    message.messageId
  )
}

// =============================================================================
// Send Helpers
// =============================================================================

async function sendThrottledReply(
  provider: ReturnType<typeof getWhatsAppProvider>,
  rateLimiter: ReturnType<typeof getWhatsAppRateLimiter>,
  to: string,
  text: string,
  replyToMessageId?: string
) {
  try {
    const result = await rateLimiter.throttle(() =>
      provider.sendText({
        to,
        text,
        replyToMessageId,
      })
    )

    if (result.ok) {
      // Track message sent for compliance and admin stats
      const compliance = getWhatsAppCompliance()
      await compliance.recordMessageSent("default", to)
    } else {
      console.error("[WhatsApp Webhook] Reply failed:", {
        error: result.error,
        to,
        replyToMessageId,
      })
    }

    return result
  } catch (error) {
    console.error("[WhatsApp Webhook] Reply error:", error)
    return { ok: false, error: "Failed to send reply" }
  }
}

// =============================================================================
// Seller Context Resolution
// =============================================================================

async function resolveSellerContext(
  rawPhone: string
): Promise<SellerCommandContext | null> {
  const candidates = buildPhoneCandidates(rawPhone)

  if (candidates.length === 0) {
    return null
  }

  const whereConditions = candidates.flatMap((value) => [
    { phone: value },
    { whatsappNumber: value },
  ])

  if (whereConditions.length === 0) {
    return null
  }

  const user = await db.user.findFirst({
    where: {
      OR: whereConditions,
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
    },
  })

  if (!user) {
    return null
  }

  try {
    const visibility = await loadSellerVisibilityContext(user.id)
    return {
      visibility,
      sellerName:
        user.firstName && user.lastName
          ? `${user.firstName} ${user.lastName}`
          : user.firstName || undefined,
      sellerFirstName: user.firstName || undefined,
    }
  } catch (error) {
    console.error({
      whatsappSellerContextError:
        error instanceof Error ? error.message : error,
      userId: user.id,
    })
    return null
  }
}

// =============================================================================
// Phone Number Utilities
// =============================================================================

function buildPhoneCandidates(rawPhone: string): string[] {
  const digitsOnly = rawPhone.replace(/\D+/g, "")

  if (!digitsOnly) {
    return []
  }

  const candidates = new Set<string>([digitsOnly])

  let trimmed = digitsOnly
  if (trimmed.startsWith("00")) {
    trimmed = trimmed.slice(2)
    if (trimmed) {
      candidates.add(trimmed)
    }
  }

  if (trimmed) {
    candidates.add(`+${trimmed}`)
  }

  if (trimmed.startsWith("212") && trimmed.length === 12) {
    const local = `0${trimmed.slice(3)}`
    candidates.add(local)
    candidates.add(trimmed.slice(3))
  } else if (trimmed.length === 10 && trimmed.startsWith("0")) {
    const international = `212${trimmed.slice(1)}`
    candidates.add(international)
    candidates.add(`+${international}`)
  }

  return Array.from(candidates)
}

// =============================================================================
// Response Builders
// =============================================================================

function buildHelpResponse(): string {
  return [
    "📱 *Available Commands*",
    "",
    "• *stock* - View all available products",
    "• *1, 2, 3...* - Get detailed stock for a product",
    "• *help* - Show this help message",
    "",
    "Example: Send 'stock' then reply with a number to see sizes/colors.",
    "",
    "───────────────",
    "Reply *STOP* to unsubscribe.",
    "Reply *START* to resubscribe.",
  ].join("\n")
}

function buildStockListResponse(
  summaries: ProductStockSummary[],
  sellerName?: string
): string {
  // Personalized greeting if name is available
  const greeting = sellerName
    ? `Hi ${sellerName}! Here's your stock update:\n\n`
    : ""

  const header = "📦 *Available Products:*\n"
  const lines = summaries.map((summary, index) => {
    const lineNumber = index + 1
    return `${lineNumber}. ${summary.name} — ${summary.availableStock} available`
  })

  return `${greeting}${header}${lines.join("\n")}\n\n_Reply with the product number to get detailed stock._`
}

function buildStockDetailResponse(detail: ProductStockDetail): string {
  const lines = [`📦 *${detail.name}*`, `Total: ${detail.availableStock} units`]

  if (detail.variantType === "COLOR_SIZE" && detail.colorSizeMatrix) {
    const matrixLines = formatColorSizeMatrix(detail.colorSizeMatrix)

    if (matrixLines.length > 0) {
      lines.push("", "```", ...matrixLines, "```")
    } else {
      lines.push("", "_No detailed stock available for color/size variants._")
    }
  } else if (detail.variants.length > 0) {
    const variantLines = detail.variants
      .filter((variant) => variant.availableStock > 0)
      .map((variant) => `• ${variant.label}: ${variant.availableStock}`)

    if (variantLines.length > 0) {
      lines.push("", ...variantLines)
    } else {
      lines.push("", "_All tracked variants are currently out of stock._")
    }
  } else {
    lines.push("", "_No detailed stock available._")
  }

  lines.push("", "_Reply with another number or send 'stock' to refresh._")

  return lines.join("\n")
}

function formatColorSizeMatrix(matrix: ColorSizeMatrix) {
  const headerLabel = "Variant"
  const firstWidth = Math.max(
    headerLabel.length,
    ...matrix.colors.map((value) => value.length)
  )

  const columnWidths = matrix.sizes.map((size, index) => {
    const valueLengths = matrix.quantities.map(
      (row) => String(row[index]).length
    )
    return Math.max(size.length, ...valueLengths)
  })

  const header = [
    padCell(headerLabel, firstWidth),
    ...matrix.sizes.map((size, index) => padCell(size, columnWidths[index])),
  ].join(" | ")

  const separator = [
    "-".repeat(firstWidth),
    ...columnWidths.map((width) => "-".repeat(width)),
  ].join("-+-")

  const rows = matrix.colors.map((color, colorIndex) => {
    const cells = matrix.quantities[colorIndex].map((value, index) =>
      padCell(String(value), columnWidths[index])
    )

    return [padCell(color, firstWidth), ...cells].join(" | ")
  })

  return [header, separator, ...rows]
}

function padCell(value: string, width: number) {
  return value.padEnd(width, " ")
}
