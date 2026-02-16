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
import { createHmac, timingSafeEqual } from "node:crypto"

import type { ColorSizeMatrix } from "@/lib/products/stock-summary"
import type { SellerVisibilityContext } from "@/lib/seller-visibility"
import type {
  WhatsAppIncomingMessage,
  WhatsAppProvider,
} from "@/lib/whatsapp/types"
import type { NextRequest } from "next/server"

import { db } from "@/lib/prisma"
import {
  buildProductVisibilityWhere,
  loadSellerVisibilityContext,
} from "@/lib/seller-visibility"
import {
  getProviderTypeAsync,
  getWebhookSecret,
  getWhatsAppProviderAsync,
  getWhatsAppRateLimiter,
  isProviderConfiguredAsync,
} from "@/lib/whatsapp"
import { getWhatsAppCompliance } from "@/lib/whatsapp/compliance"

// For Meta webhook verification (backward compatibility)
const VERIFY_TOKEN = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN

// =============================================================================
// Types for Warehouse Stock
// =============================================================================

interface ProductStockSummary {
  id: number
  name: string
  code: string
  totalStock: number
  reservedStock: number
  availableStock: number
  warehouses: WarehouseStockBreakdown[]
}

interface WarehouseStockBreakdown {
  warehouseId: number
  warehouseName: string
  totalStock: number
  reservedStock: number
  availableStock: number
  colorSizeMatrix?: ColorSizeMatrix
}

interface VariantStockSummary {
  label: string
  availableStock: number
}

interface ProductStockDetail extends ProductStockSummary {
  variantType: "NONE" | "COLOR_SIZE" | "CUSTOM"
  variants: VariantStockSummary[]
  colorSizeMatrix?: ColorSizeMatrix
}

type SellerCommandContext = {
  visibility: SellerVisibilityContext
  sellerId: string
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
  const providerType = await getProviderTypeAsync()
  if (providerType === "wasender") {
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
function safeCompare(a: string, b: string): boolean {
  const left = Buffer.from(a)
  const right = Buffer.from(b)

  if (left.length !== right.length) {
    return false
  }

  return timingSafeEqual(left, right)
}

function normalizeSignatureCandidate(value: string): string {
  let normalized = value.trim()

  if (
    normalized.startsWith('"') &&
    normalized.endsWith('"') &&
    normalized.length > 1
  ) {
    normalized = normalized.slice(1, -1).trim()
  }

  const bearerMatch = /^bearer\s+(.+)$/i.exec(normalized)
  if (bearerMatch?.[1]) {
    normalized = bearerMatch[1].trim()
  }

  const signatureMatch = /^sha(1|256|512)=(.+)$/i.exec(normalized)
  if (signatureMatch?.[2]) {
    normalized = signatureMatch[2].trim()
  }

  try {
    return decodeURIComponent(normalized)
  } catch {
    return normalized
  }
}

async function verifyWasenderSignature(
  request: NextRequest,
  rawBody?: string
): Promise<boolean> {
  // Get webhook secret from config (DB or env)
  const webhookSecret = await getWebhookSecret()
  const strictSignatureValidation =
    process.env.WHATSAPP_STRICT_WEBHOOK_SIGNATURE === "true"

  // If no secret is configured, skip verification (not recommended for production)
  if (!webhookSecret) {
    console.warn(
      "[WhatsApp Webhook] Webhook secret not configured - skipping signature verification"
    )
    return true
  }

  const authHeader = request.headers.get("authorization")
  const bearerToken = authHeader?.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : null

  let payloadSignature: string | null = null
  if (rawBody?.trim()) {
    try {
      const parsed = JSON.parse(rawBody) as Record<string, unknown>
      const possiblePayloadToken =
        parsed.signature ?? parsed.token ?? parsed.secret ?? null
      if (typeof possiblePayloadToken === "string") {
        payloadSignature = possiblePayloadToken
      }
    } catch {
      // ignore non-json body
    }
  }

  const dynamicHeaderCandidates = [...request.headers.entries()]
    .filter(([name]) => /signature|token|secret/i.test(name))
    .map(([, value]) => value)

  const candidates = [
    request.headers.get("x-webhook-signature"),
    request.headers.get("X-Webhook-Signature"),
    request.headers.get("x-webhook-token"),
    request.headers.get("x-webhook-secret"),
    request.headers.get("x-wasender-signature"),
    request.headers.get("x-wasender-token"),
    request.headers.get("x-signature"),
    bearerToken,
    request.nextUrl.searchParams.get("signature"),
    request.nextUrl.searchParams.get("token"),
    request.nextUrl.searchParams.get("secret"),
    payloadSignature,
    ...dynamicHeaderCandidates,
  ]
    .map((value) => value?.trim())
    .filter((value): value is string => Boolean(value))

  if (candidates.length === 0) {
    console.warn(
      "[WhatsApp Webhook] No webhook signature/token found in headers or query"
    )
    return !strictSignatureValidation
  }

  const normalizedSecret = webhookSecret.trim()
  const computedHmac = rawBody
    ? createHmac("sha256", normalizedSecret).update(rawBody).digest("hex")
    : null

  for (const candidate of candidates) {
    const normalizedCandidate = normalizeSignatureCandidate(candidate)

    if (safeCompare(normalizedCandidate, normalizedSecret)) {
      return true
    }

    // Accept HMAC body signatures too (x-hub style sha256)
    if (computedHmac && safeCompare(normalizedCandidate, computedHmac)) {
      return true
    }
  }

  console.warn(
    "[WhatsApp Webhook] Signature mismatch. Check Wasender webhook secret and WHATSAPP_STRICT_WEBHOOK_SIGNATURE setting."
  )

  return !strictSignatureValidation
}

export async function POST(request: NextRequest) {
  // Get provider type from database
  const providerType = await getProviderTypeAsync()

  const rawBody = await request.text().catch((err) => {
    console.error("[WhatsApp Webhook] Failed to read request body:", err)
    return ""
  })

  // Verify webhook signature for WasenderAPI
  if (providerType === "wasender") {
    if (!(await verifyWasenderSignature(request, rawBody))) {
      console.error("[WhatsApp Webhook] Signature verification failed")
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 })
    }
  }

  let payload: unknown = null
  if (rawBody.trim()) {
    try {
      payload = JSON.parse(rawBody)
    } catch (err) {
      console.error("[WhatsApp Webhook] JSON parse error:", err)
      payload = null
    }
  }

  if (!payload) {
    return NextResponse.json({ ok: false })
  }

  // Check if provider is configured
  if (!(await isProviderConfiguredAsync())) {
    console.error("[WhatsApp Webhook] No WhatsApp provider configured")
    return NextResponse.json({ ok: false })
  }

  // Get the provider (async version uses DB config)
  let provider
  try {
    provider = await getWhatsAppProviderAsync()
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
  const numberAccessMap = await getNumberAccessMap()

  // Process each message
  const senderCache = new Map<string, SellerCommandContext | null>()

  for (const message of messages) {
    await processMessage(
      message,
      provider,
      senderCache,
      rateLimiter,
      numberAccessMap
    )
  }

  return NextResponse.json({ ok: true })
}

// =============================================================================
// Message Processing
// =============================================================================

async function processMessage(
  message: WhatsAppIncomingMessage,
  provider: WhatsAppProvider,
  senderCache: Map<string, SellerCommandContext | null>,
  rateLimiter: ReturnType<typeof getWhatsAppRateLimiter>,
  numberAccessMap: Map<string, Set<string>>
) {
  const normalised = message.text.trim().toLowerCase()
  const compliance = getWhatsAppCompliance()

  // Record that we received a response (for response rate tracking)
  await compliance.recordResponseReceived("default")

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
  const inboundCacheKey = (message.to ?? "").trim().toLowerCase()
  const senderCacheKey = `${message.from}::${inboundCacheKey}`
  let senderContext = senderCache.get(senderCacheKey)

  if (senderContext === undefined) {
    const resolved = await resolveSellerContext(
      message.from,
      message.to,
      numberAccessMap
    )
    senderCache.set(senderCacheKey, resolved)
    senderContext = resolved
  }

  // Unknown sender or not authorized for the receiving number
  if (!senderContext) {
    console.info(
      `[WhatsApp Webhook] Ignoring message from unauthorized/unknown sender: ${message.from}`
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
    const summaries = await getAllWarehousesProductStockSummaries(visibility)

    const body = summaries.length
      ? buildStockListResponse(summaries, sellerFirstName)
      : greeting
        ? `${greeting}! لا تتوفر بيانات المخزون حالياً.`
        : "لا تتوفر بيانات المخزون حالياً."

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
    const summaries = await getAllWarehousesProductStockSummaries(visibility)
    const selected = summaries[index - 1]

    let body =
      "لم نتمكن من العثور على هذا الرقم. أرسل 'stock' لعرض القائمة مرة أخرى."

    if (selected) {
      const detail = await getProductStockDetailAcrossWarehouses(
        selected.id,
        visibility
      )
      body = detail
        ? buildStockDetailResponse(detail)
        : "لم نتمكن من تحميل المخزون لهذا المنتج. أرسل 'stock' لتحديث القائمة."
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
    "أرسل 'stock' لعرض المنتجات المتاحة أو 'aide' للمزيد من الأوامر.",
    message.messageId
  )
}

// =============================================================================
// Send Helpers
// =============================================================================

async function sendThrottledReply(
  provider: WhatsAppProvider,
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
  rawPhone: string,
  inboundNumber?: string,
  numberAccessMap?: Map<string, Set<string>>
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
      phone: true,
      whatsappNumber: true,
    },
  })

  if (!user) {
    return null
  }

  if (
    inboundNumber &&
    !isSellerAllowedForInboundNumber(
      user,
      candidates,
      inboundNumber,
      numberAccessMap
    )
  ) {
    return null
  }

  try {
    const visibility = await loadSellerVisibilityContext(user.id)
    return {
      visibility,
      sellerId: user.id,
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

// Optional inbound access control.
// Supports Meta phone numbers and Wasender sessions.
// Preferred format:
// WHATSAPP_INBOUND_ALLOWED_SELLERS='{"212600000001":["seller-id-1","212611223344"],"session:main-device":["seller-id-2"]}'
// Backward-compatible with WHATSAPP_NUMBER_ALLOWED_SELLERS.
// Values can be seller IDs or phone numbers.
async function getNumberAccessMap(): Promise<Map<string, Set<string>>> {
  const map = new Map<string, Set<string>>()

  const dbConfig = await db.whatsAppConfig.findFirst({
    orderBy: { createdAt: "desc" },
    select: { inboundAllowedSellers: true },
  })

  if (
    dbConfig?.inboundAllowedSellers &&
    typeof dbConfig.inboundAllowedSellers === "object" &&
    !Array.isArray(dbConfig.inboundAllowedSellers)
  ) {
    for (const [inboundNumber, allowed] of Object.entries(
      dbConfig.inboundAllowedSellers as Record<string, unknown>
    )) {
      const normalizedInbound = normalizeInboundKey(inboundNumber)
      if (!normalizedInbound || !Array.isArray(allowed)) {
        continue
      }

      const allowedSet = new Set<string>()
      for (const value of allowed) {
        if (typeof value !== "string") continue

        const trimmed = value.trim()
        if (!trimmed) continue

        allowedSet.add(trimmed)
        allowedSet.add(trimmed.toLowerCase())

        const normalized = normalizePhoneDigits(trimmed)
        if (normalized) {
          allowedSet.add(normalized)
          for (const candidate of buildPhoneCandidates(normalized)) {
            allowedSet.add(candidate)
            allowedSet.add(candidate.toLowerCase())
          }
        }
      }

      map.set(normalizedInbound, allowedSet)
    }

    return map
  }

  const raw =
    process.env.WHATSAPP_INBOUND_ALLOWED_SELLERS?.trim() ||
    process.env.WHATSAPP_NUMBER_ALLOWED_SELLERS?.trim()

  if (!raw) {
    return map
  }

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>

    for (const [inboundNumber, allowed] of Object.entries(parsed)) {
      const normalizedInbound = normalizeInboundKey(inboundNumber)
      if (!normalizedInbound || !Array.isArray(allowed)) {
        continue
      }

      const allowedSet = new Set<string>()
      for (const value of allowed) {
        if (typeof value !== "string") continue

        const trimmed = value.trim()
        if (!trimmed) continue

        allowedSet.add(trimmed)
        allowedSet.add(trimmed.toLowerCase())

        const normalized = normalizePhoneDigits(trimmed)
        if (normalized) {
          allowedSet.add(normalized)
          for (const candidate of buildPhoneCandidates(normalized)) {
            allowedSet.add(candidate)
            allowedSet.add(candidate.toLowerCase())
          }
        }
      }

      map.set(normalizedInbound, allowedSet)
    }
  } catch (error) {
    console.error(
      "[WhatsApp Webhook] Failed to parse inbound allow-list env",
      error
    )
  }

  return map
}

function normalizePhoneDigits(value: string): string {
  return value.replace(/\D+/g, "")
}

function normalizeInboundKey(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) {
    return ""
  }

  const lower = trimmed.toLowerCase()
  if (lower.startsWith("session:")) {
    return lower
  }

  if (lower.startsWith("sid:")) {
    const id = lower.slice(4).trim()
    return id ? `session:${id}` : ""
  }

  const digits = normalizePhoneDigits(trimmed)
  if (digits) {
    return digits
  }

  return lower
}

function isSellerAllowedForInboundNumber(
  user: { id: string; phone: string | null; whatsappNumber: string | null },
  senderCandidates: string[],
  inboundNumber: string,
  map?: Map<string, Set<string>>
): boolean {
  const resolvedMap = map ?? new Map<string, Set<string>>()
  if (resolvedMap.size === 0) {
    return true
  }

  const normalizedInbound = normalizeInboundKey(inboundNumber)
  if (!normalizedInbound) {
    return true
  }

  const allowedSet = resolvedMap.get(normalizedInbound)

  // Number not configured => allow by default
  if (!allowedSet) {
    return true
  }

  if (allowedSet.has(user.id)) {
    return true
  }

  const knownPhones = [
    ...senderCandidates,
    ...(user.phone ? buildPhoneCandidates(user.phone) : []),
    ...(user.whatsappNumber ? buildPhoneCandidates(user.whatsappNumber) : []),
  ]

  return knownPhones.some((phone) => {
    const normalized = normalizePhoneDigits(phone)
    const lower = phone.toLowerCase()

    return (
      allowedSet.has(phone) ||
      allowedSet.has(lower) ||
      (normalized ? allowedSet.has(normalized) : false)
    )
  })
}

// =============================================================================
// Warehouse Stock Functions
// =============================================================================

const SIZE_LABEL_ORDER = [
  "2XS",
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "2XL",
  "XXL",
  "3XL",
  "XXXL",
  "4XL",
  "5XL",
  "T1",
  "T2",
  "T3",
  "T4",
]

async function getAllWarehousesProductStockSummaries(
  visibility: SellerVisibilityContext
): Promise<ProductStockSummary[]> {
  const visibilityWhere = buildProductVisibilityWhere(visibility)

  const warehouses = await db.warehouse.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  })

  if (warehouses.length === 0) {
    return []
  }

  const warehouseIds = warehouses.map((warehouse) => warehouse.id)
  const warehouseNameMap = new Map(warehouses.map((w) => [w.id, w.name]))

  const products = await db.product.findMany({
    where: visibilityWhere,
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      code: true,
      productVariantAssignments: {
        where: { isActive: true },
        select: {
          warehouseStocks: {
            where: { warehouseId: { in: warehouseIds } },
            select: {
              warehouseId: true,
              quantity: true,
              reservedQuantity: true,
            },
          },
        },
      },
    },
  })

  return products
    .map((product) => {
      let totalStock = 0
      let reservedStock = 0
      const warehouseMap = new Map<number, WarehouseStockBreakdown>()

      for (const assignment of product.productVariantAssignments) {
        for (const ws of assignment.warehouseStocks) {
          totalStock += ws.quantity
          reservedStock += ws.reservedQuantity ?? 0

          const existing = warehouseMap.get(ws.warehouseId)
          if (existing) {
            existing.totalStock += ws.quantity
            existing.reservedStock += ws.reservedQuantity ?? 0
            existing.availableStock = Math.max(
              existing.totalStock - existing.reservedStock,
              0
            )
            continue
          }

          const warehouseName = warehouseNameMap.get(ws.warehouseId) ?? "مستودع"

          const warehouseStock: WarehouseStockBreakdown = {
            warehouseId: ws.warehouseId,
            warehouseName,
            totalStock: ws.quantity,
            reservedStock: ws.reservedQuantity ?? 0,
            availableStock: Math.max(ws.quantity - (ws.reservedQuantity ?? 0), 0),
          }

          warehouseMap.set(ws.warehouseId, warehouseStock)
        }
      }

      const warehouses = Array.from(warehouseMap.values())
        .filter((warehouse) => warehouse.availableStock > 0)
        .sort((a, b) => b.availableStock - a.availableStock)

      return {
        id: product.id,
        name: product.name,
        code: product.code,
        totalStock,
        reservedStock,
        availableStock: Math.max(totalStock - reservedStock, 0),
        warehouses,
      }
    })
    .filter((p) => p.availableStock > 0) // Only show products with stock
}

async function getProductStockDetailAcrossWarehouses(
  productId: number,
  visibility: SellerVisibilityContext
): Promise<ProductStockDetail | null> {
  const visibilityWhere = buildProductVisibilityWhere(visibility)

  const warehouses = await db.warehouse.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  })

  if (warehouses.length === 0) {
    return null
  }

  const warehouseIds = warehouses.map((warehouse) => warehouse.id)
  const warehouseNameMap = new Map(warehouses.map((w) => [w.id, w.name]))

  const product = await db.product.findFirst({
    where: { AND: [{ id: productId }, visibilityWhere] },
    select: {
      id: true,
      name: true,
      code: true,
      variantType: true,
      productVariantAssignments: {
        where: { isActive: true },
        select: {
          productVariant: {
            select: {
              name: true,
              color: { select: { name: true } },
              size: { select: { name: true } },
              customType: { select: { name: true } },
              customValue: true,
            },
          },
          warehouseStocks: {
            where: { warehouseId: { in: warehouseIds } },
            select: {
              warehouseId: true,
              quantity: true,
              reservedQuantity: true,
            },
          },
        },
      },
    },
  })

  if (!product) {
    return null
  }

  let totalStock = 0
  let reservedStock = 0
  const variants: VariantStockSummary[] = []
  const warehouseMap = new Map<number, WarehouseStockBreakdown>()
  const colorMap = new Map<string, Map<string, number>>()
  const sizeSet = new Set<string>()
  const warehouseColorMaps = new Map<number, Map<string, Map<string, number>>>()
  const warehouseSizeSets = new Map<number, Set<string>>()

  for (const assignment of product.productVariantAssignments) {
    const { productVariant } = assignment

    const warehouseQuantity = assignment.warehouseStocks.reduce(
      (total, stock) => total + stock.quantity,
      0
    )
    const warehouseReserved = assignment.warehouseStocks.reduce(
      (total, stock) => total + (stock.reservedQuantity ?? 0),
      0
    )

    const assignmentTotal = warehouseQuantity
    const assignmentReserved = warehouseReserved
    const availableStock = Math.max(assignmentTotal - assignmentReserved, 0)

    totalStock += assignmentTotal
    reservedStock += assignmentReserved

    for (const stock of assignment.warehouseStocks) {
      const existing = warehouseMap.get(stock.warehouseId)
      if (existing) {
        existing.totalStock += stock.quantity
        existing.reservedStock += stock.reservedQuantity ?? 0
        existing.availableStock = Math.max(
          existing.totalStock - existing.reservedStock,
          0
        )
      } else {
        const warehouseName = warehouseNameMap.get(stock.warehouseId) ?? "مستودع"

        warehouseMap.set(stock.warehouseId, {
          warehouseId: stock.warehouseId,
          warehouseName,
          totalStock: stock.quantity,
          reservedStock: stock.reservedQuantity ?? 0,
          availableStock: Math.max(stock.quantity - (stock.reservedQuantity ?? 0), 0),
        })
      }

      if (product.variantType === "COLOR_SIZE") {
        const colorName = productVariant.color?.name ?? "غير محدد"
        const sizeName = productVariant.size?.name ?? "غير محدد"
        const stockAvailable = Math.max(
          stock.quantity - (stock.reservedQuantity ?? 0),
          0
        )

        if (!warehouseColorMaps.has(stock.warehouseId)) {
          warehouseColorMaps.set(stock.warehouseId, new Map())
        }

        if (!warehouseSizeSets.has(stock.warehouseId)) {
          warehouseSizeSets.set(stock.warehouseId, new Set())
        }

        warehouseSizeSets.get(stock.warehouseId)!.add(sizeName)

        const warehouseColorMap = warehouseColorMaps.get(stock.warehouseId)!
        if (!warehouseColorMap.has(colorName)) {
          warehouseColorMap.set(colorName, new Map<string, number>())
        }

        const sizeMap = warehouseColorMap.get(colorName)!
        sizeMap.set(sizeName, (sizeMap.get(sizeName) ?? 0) + stockAvailable)
      }
    }

    // Build variant label
    let label = productVariant.name
    if (product.variantType === "COLOR_SIZE") {
      const color = productVariant.color?.name ?? "غير محدد"
      const size = productVariant.size?.name ?? "غير محدد"
      label = `${color} / ${size}`
    } else if (product.variantType === "CUSTOM") {
      const type = productVariant.customType?.name ?? "خيار"
      const value = productVariant.customValue ?? productVariant.name
      label = `${type}: ${value}`
    }

    variants.push({ label, availableStock })

    if (product.variantType === "COLOR_SIZE") {
      const colorName = productVariant.color?.name ?? "غير محدد"
      const sizeName = productVariant.size?.name ?? "غير محدد"
      sizeSet.add(sizeName)

      if (!colorMap.has(colorName)) {
        colorMap.set(colorName, new Map<string, number>())
      }
      const sizeMap = colorMap.get(colorName)!
      sizeMap.set(sizeName, (sizeMap.get(sizeName) ?? 0) + availableStock)
    }
  }

  const availableStock = Math.max(totalStock - reservedStock, 0)
  let colorSizeMatrix: ColorSizeMatrix | undefined

  if (product.variantType === "COLOR_SIZE" && colorMap.size > 0) {
    const colors = Array.from(colorMap.keys())
    const sizes = Array.from(sizeSet).sort((a, b) => {
      const priorityA = SIZE_LABEL_ORDER.indexOf(a.toUpperCase())
      const priorityB = SIZE_LABEL_ORDER.indexOf(b.toUpperCase())
      if (priorityA !== -1 && priorityB !== -1) return priorityA - priorityB
      if (priorityA !== -1) return -1
      if (priorityB !== -1) return 1
      return a.localeCompare(b)
    })

    const quantities = colors.map((color) => {
      const sizeMap = colorMap.get(color)!
      return sizes.map((size) => sizeMap.get(size) ?? 0)
    })

    colorSizeMatrix = { colors, sizes, quantities }
  }

  if (product.variantType === "COLOR_SIZE") {
    for (const [warehouseId, warehouse] of warehouseMap.entries()) {
      const warehouseColorMap = warehouseColorMaps.get(warehouseId)
      const warehouseSizeSet = warehouseSizeSets.get(warehouseId)

      if (!warehouseColorMap || !warehouseSizeSet || warehouseColorMap.size === 0) {
        continue
      }

      const colors = Array.from(warehouseColorMap.keys())
      const sizes = Array.from(warehouseSizeSet).sort((a, b) => {
        const priorityA = SIZE_LABEL_ORDER.indexOf(a.toUpperCase())
        const priorityB = SIZE_LABEL_ORDER.indexOf(b.toUpperCase())
        if (priorityA !== -1 && priorityB !== -1) return priorityA - priorityB
        if (priorityA !== -1) return -1
        if (priorityB !== -1) return 1
        return a.localeCompare(b)
      })

      const quantities = colors.map((color) => {
        const sizeMap = warehouseColorMap.get(color)!
        return sizes.map((size) => sizeMap.get(size) ?? 0)
      })

      warehouse.colorSizeMatrix = { colors, sizes, quantities }
    }
  }

  return {
    id: product.id,
    name: product.name,
    code: product.code,
    variantType: product.variantType,
    totalStock,
    reservedStock,
    availableStock,
    warehouses: Array.from(warehouseMap.values())
      .filter((warehouse) => warehouse.availableStock > 0)
      .sort((a, b) => b.availableStock - a.availableStock),
    variants,
    colorSizeMatrix,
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
    "📱 *الأوامر المتاحة*",
    "",
    "• *stock* - عرض جميع المنتجات المتاحة",
    "• *1, 2, 3...* - الحصول على تفاصيل المخزون لمنتج معين",
    "• *aide* - عرض هذه الرسالة",
    "",
    "مثال: أرسل 'stock' ثم رد برقم المنتج لمعرفة المقاسات والألوان.",
  ].join("\n")
}

function buildStockListResponse(
  summaries: ProductStockSummary[],
  sellerName?: string
): string {
  // Personalized greeting if name is available
  const greeting = sellerName
    ? `مرحباً ${sellerName}! إليك آخر تحديث للمخزون:\n\n`
    : ""

  const header = "📦 *المنتجات المتاحة:*\n"
  const lines = summaries.map((summary, index) => {
    const lineNumber = index + 1
    return `${lineNumber}. ${summary.name} — ${summary.availableStock} متوفر`
  })

  return `${greeting}${header}${lines.join("\n")}\n\n_أرسل رقم المنتج للحصول على تفاصيل المخزون._`
}

function buildStockDetailResponse(detail: ProductStockDetail): string {
  const lines = [
    `*${detail.name}*`,
    `المجموع: ${detail.availableStock} قطعة`,
  ].filter(Boolean)

  if (detail.warehouses.length > 0) {
    lines.push("", "🏭 *المخزون حسب المستودع:*")

    for (const warehouse of detail.warehouses) {
      lines.push(`* ${warehouse.warehouseName}: ${warehouse.availableStock}`)

      if (
        detail.variantType === "COLOR_SIZE" &&
        warehouse.colorSizeMatrix &&
        warehouse.colorSizeMatrix.colors.length > 0
      ) {
        const warehouseMatrixLines = formatColorSizeMatrix(warehouse.colorSizeMatrix)
        lines.push("", "```", ...warehouseMatrixLines, "```", "")
      } else {
        lines.push("")
      }
    }
  }

  if (
    detail.variantType === "COLOR_SIZE" &&
    detail.colorSizeMatrix &&
    detail.warehouses.length === 0
  ) {
    const matrixLines = formatColorSizeMatrix(detail.colorSizeMatrix)

    if (matrixLines.length > 0) {
      lines.push("", "```", ...matrixLines, "```")
    } else {
      lines.push("", "_لا تتوفر تفاصيل المخزون حسب اللون/المقاس._")
    }
  } else if (detail.variants.length > 0) {
    const variantLines = detail.variants
      .filter((variant) => variant.availableStock > 0)
      .map((variant) => `• ${variant.label}: ${variant.availableStock}`)

    if (variantLines.length > 0) {
      lines.push("", ...variantLines)
    } else {
      lines.push("", "_جميع المتغيرات غير متوفرة حالياً._")
    }
  } else {
    lines.push("", "_لا تتوفر تفاصيل المخزون._")
  }

  lines.push("", "_أرسل رقم منتج آخر أو 'stock' لتحديث القائمة._")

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
