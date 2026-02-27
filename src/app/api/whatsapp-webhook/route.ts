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

interface WarehouseInfo {
  id: number
  name: string
}

interface ProductStockSummary {
  id: number
  name: string
  code: string
  totalStock: number
  reservedStock: number
  availableStock: number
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
  sellerName?: string
  sellerFirstName?: string
  warehouse?: WarehouseInfo
}

type SellerContextResolution =
  | {
      status: "ok"
      context: SellerCommandContext
    }
  | {
      status: "not_found"
    }
  | {
      status: "forbidden"
      reason: "inbound_not_configured" | "not_assigned"
      sellerId?: string
      inboundKey?: string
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
  return signature === webhookSecret
}

export async function POST(request: NextRequest) {
  // Get provider type from database
  const providerType = await getProviderTypeAsync()

  // Verify webhook signature for WasenderAPI
  if (providerType === "wasender") {
    if (!(await verifyWasenderSignature(request))) {
      console.error("[WhatsApp Webhook] Signature verification failed")
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 })
    }
  }

  const payload = await request.json().catch((err) => {
    console.error("[WhatsApp Webhook] JSON parse error:", err)
    return null
  })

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

  // Process each message
  const senderCache = new Map<string, SellerContextResolution>()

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
  provider: WhatsAppProvider,
  senderCache: Map<string, SellerContextResolution>,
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
        "مرحباً بك مجدداً! ستتلقى الرسائل منا الآن. أرسل 'stock' لعرض المنتجات المتاحة أو 'aide' للمزيد من الأوامر.",
        message.messageId
      )
      console.log(`[WhatsApp Webhook] User ${message.from} opted back in`)
    } catch {
      // User wasn't opted out
      await sendThrottledReply(
        provider,
        rateLimiter,
        message.from,
        "أنت مشترك بالفعل. أرسل 'stock' لعرض المنتجات المتاحة أو 'aide' للمزيد من الأوامر.",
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
  const senderCacheKey = buildSenderCacheKey(message)
  let senderResolution = senderCache.get(senderCacheKey)

  if (senderResolution === undefined) {
    const resolved = await resolveSellerContext(message.from, message.to)
    senderCache.set(senderCacheKey, resolved)
    senderResolution = resolved
  }

  if (senderResolution.status === "forbidden") {
    console.info("[WhatsApp Webhook] Ignoring unauthorized inbound message", {
      from: message.from,
      inboundKey: senderResolution.inboundKey,
      sellerId: senderResolution.sellerId,
      reason: senderResolution.reason,
    })
    return
  }

  // Unknown/unresolved sender -> ignore completely (no reply)
  if (senderResolution.status === "not_found") {
    console.info("[WhatsApp Webhook] Ignoring unknown sender message", {
      from: message.from,
      to: message.to,
    })
    return
  }

  const senderContext = senderResolution.context

  const { visibility, sellerFirstName, warehouse } = senderContext

  // Get personalized greeting
  const greeting = sellerFirstName
    ? compliance.getTimeBasedGreeting(sellerFirstName)
    : ""

  // Handle "stock" command
  if (normalised === "stock") {
    // Use warehouse-specific stock if available
    const summaries = warehouse
      ? await getWarehouseProductStockSummaries(warehouse.id, visibility)
      : []

    const body = summaries.length
      ? buildStockListResponse(summaries, sellerFirstName, warehouse?.name)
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
    const summaries = warehouse
      ? await getWarehouseProductStockSummaries(warehouse.id, visibility)
      : []
    const selected = summaries[index - 1]

    let body =
      "لم نتمكن من العثور على هذا الرقم. أرسل 'stock' لعرض القائمة مرة أخرى."

    if (selected && warehouse) {
      const detail = await getWarehouseProductStockDetail(
        selected.id,
        warehouse.id,
        visibility
      )
      body = detail
        ? buildStockDetailResponse(detail, warehouse.name)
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
    "أرسل 'stock' لعرض المنتجات المتاحة أو 'aide' للمزيد من الأوامر.\n\nأرسل 'STOP' لإلغاء الاشتراك.",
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
  inboundTo?: string
): Promise<SellerContextResolution> {
  const candidates = buildPhoneCandidates(rawPhone)

  if (candidates.length === 0) {
    return { status: "not_found" }
  }

  const whereConditions = candidates.flatMap((value) => [
    { phone: value },
    { whatsappNumber: value },
  ])

  if (whereConditions.length === 0) {
    return { status: "not_found" }
  }

  const user = await db.user.findFirst({
    where: {
      OR: whereConditions,
      userRoles: {
        some: {
          role: {
            name: "seller",
          },
        },
      },
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
    },
  })

  if (!user) {
    return { status: "not_found" }
  }

  const accessControl = await getInboundAccessControl()

  if (accessControl.hasRules) {
    const inboundKey = findInboundAccessKey(
      Object.keys(accessControl.map),
      inboundTo
    )

    if (!inboundKey) {
      return {
        status: "forbidden",
        reason: "inbound_not_configured",
        sellerId: user.id,
      }
    }

    const allowedSellerIds = accessControl.map[inboundKey] ?? []

    if (!allowedSellerIds.includes(user.id)) {
      return {
        status: "forbidden",
        reason: "not_assigned",
        sellerId: user.id,
        inboundKey,
      }
    }
  }

  // Get the first active warehouse (for now we use just one)
  const warehouse = await db.warehouse.findFirst({
    where: { isActive: true },
    select: { id: true, name: true },
    orderBy: { id: "asc" },
  })

  try {
    const visibility = await loadSellerVisibilityContext(user.id)
    return {
      status: "ok",
      context: {
        visibility,
        sellerName:
          user.firstName && user.lastName
            ? `${user.firstName} ${user.lastName}`
            : user.firstName || undefined,
        sellerFirstName: user.firstName || undefined,
        warehouse: warehouse ?? undefined,
      },
    }
  } catch (error) {
    console.error({
      whatsappSellerContextError:
        error instanceof Error ? error.message : error,
      userId: user.id,
    })
    return { status: "not_found" }
  }
}

async function getInboundAccessControl() {
  const config = await db.whatsAppConfig.findFirst({
    orderBy: { createdAt: "desc" },
    select: { inboundAllowedSellers: true },
  })

  const rawMap = config?.inboundAllowedSellers

  if (!rawMap || typeof rawMap !== "object" || Array.isArray(rawMap)) {
    return {
      hasRules: false,
      map: {} as Record<string, string[]>,
    }
  }

  const normalizedMap = Object.entries(rawMap as Record<string, unknown>).reduce(
    (acc, [rawKey, rawSellerIds]) => {
      const key = normalizeInboundKey(rawKey)

      if (!key || !Array.isArray(rawSellerIds)) {
        return acc
      }

      const sellerIds = rawSellerIds
        .filter((value): value is string => typeof value === "string")
        .map((value) => value.trim())
        .filter(Boolean)

      if (sellerIds.length > 0) {
        acc[key] = Array.from(new Set(sellerIds))
      }

      return acc
    },
    {} as Record<string, string[]>
  )

  return {
    hasRules: Object.keys(normalizedMap).length > 0,
    map: normalizedMap,
  }
}

function buildSenderCacheKey(message: WhatsAppIncomingMessage): string {
  const from = normalizeInboundKey(message.from)
  const to = normalizeInboundKey(message.to)

  return `${from ?? message.from}::${to ?? ""}`
}

function findInboundAccessKey(
  inboundKeys: string[],
  inboundTo?: string
): string | null {
  const normalizedInbound = normalizeInboundKey(inboundTo)

  if (!normalizedInbound) {
    return null
  }

  return inboundKeys.find((key) => normalizeInboundKey(key) === normalizedInbound) ?? null
}

function normalizeInboundKey(value?: string): string | null {
  if (!value) return null

  const trimmed = value.trim()
  if (!trimmed) return null

  const normalized = trimmed.toLowerCase()
  if (normalized.startsWith("session:")) {
    const sessionValue = normalized.slice("session:".length).trim()
    return sessionValue ? `session:${sessionValue}` : null
  }

  const digitsOnly = trimmed.replace(/\D+/g, "")
  if (digitsOnly) {
    return digitsOnly
  }

  return normalized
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

async function getWarehouseProductStockSummaries(
  warehouseId: number,
  visibility: SellerVisibilityContext
): Promise<ProductStockSummary[]> {
  const visibilityWhere = buildProductVisibilityWhere(visibility)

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
            where: { warehouseId },
            select: {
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

      for (const assignment of product.productVariantAssignments) {
        for (const ws of assignment.warehouseStocks) {
          totalStock += ws.quantity
          reservedStock += ws.reservedQuantity ?? 0
        }
      }

      return {
        id: product.id,
        name: product.name,
        code: product.code,
        totalStock,
        reservedStock,
        availableStock: Math.max(totalStock - reservedStock, 0),
      }
    })
    .filter((p) => p.availableStock > 0) // Only show products with stock
}

async function getWarehouseProductStockDetail(
  productId: number,
  warehouseId: number,
  visibility: SellerVisibilityContext
): Promise<ProductStockDetail | null> {
  const visibilityWhere = buildProductVisibilityWhere(visibility)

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
            where: { warehouseId },
            select: {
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
  const colorMap = new Map<string, Map<string, number>>()
  const sizeSet = new Set<string>()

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

  return {
    id: product.id,
    name: product.name,
    code: product.code,
    variantType: product.variantType,
    totalStock,
    reservedStock,
    availableStock,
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
    "",
    "───────────────",
    "أرسل *STOP* لإلغاء الاشتراك.",
    "أرسل *START* للاشتراك مرة أخرى.",
  ].join("\n")
}

function buildStockListResponse(
  summaries: ProductStockSummary[],
  sellerName?: string,
  warehouseName?: string
): string {
  // Personalized greeting if name is available
  const greeting = sellerName
    ? `مرحباً ${sellerName}! إليك آخر تحديث للمخزون:\n\n`
    : ""

  // Include warehouse name if available
  const warehouseHeader = warehouseName
    ? `🏭 *المستودع: ${warehouseName}*\n\n`
    : ""

  const header = "📦 *المنتجات المتاحة:*\n"
  const lines = summaries.map((summary, index) => {
    const lineNumber = index + 1
    return `${lineNumber}. ${summary.name} — ${summary.availableStock} متوفر`
  })

  return `${greeting}${warehouseHeader}${header}${lines.join("\n")}\n\n_أرسل رقم المنتج للحصول على تفاصيل المخزون._`
}

function buildStockDetailResponse(
  detail: ProductStockDetail,
  warehouseName?: string
): string {
  const lines = [
    `📦 *${detail.name}*`,
    warehouseName ? `🏭 المستودع: ${warehouseName}` : "",
    `المجموع: ${detail.availableStock} قطعة`,
  ].filter(Boolean)

  if (detail.variantType === "COLOR_SIZE" && detail.colorSizeMatrix) {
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
