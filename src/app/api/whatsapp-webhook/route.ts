import { NextResponse } from "next/server"

import type {
  ColorSizeMatrix,
  ProductStockDetail,
  ProductStockSummary,
} from "@/lib/products/stock-summary"
import type { SellerVisibilityContext } from "@/lib/seller-visibility"
import type { NextRequest } from "next/server"

import { db } from "@/lib/prisma"
import {
  getProductStockDetail,
  getProductStockSummariesForSeller,
} from "@/lib/products/stock-summary"
import { loadSellerVisibilityContext } from "@/lib/seller-visibility"
import { sendWhatsAppTextMessage } from "@/lib/whatsapp/messages"

const VERIFY_TOKEN = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN

interface WhatsAppWebhookMessage {
  from: string
  id?: string
  textBody: string
}

type SellerCommandContext = {
  visibility: SellerVisibilityContext
}

function extractTextMessages(payload: unknown): WhatsAppWebhookMessage[] {
  if (!payload || typeof payload !== "object") {
    return []
  }

  const root = payload as Record<string, unknown>
  const entries = Array.isArray(root.entry) ? root.entry : []

  const messages: WhatsAppWebhookMessage[] = []

  for (const entry of entries) {
    if (!entry || typeof entry !== "object") {
      continue
    }

    const entryRecord = entry as Record<string, unknown>
    const changes = Array.isArray(entryRecord.changes)
      ? entryRecord.changes
      : []

    for (const change of changes) {
      if (!change || typeof change !== "object") {
        continue
      }

      const changeRecord = change as Record<string, unknown>
      const value = changeRecord.value

      if (!value || typeof value !== "object") {
        continue
      }

      const valueRecord = value as Record<string, unknown>
      const changeMessages = Array.isArray(valueRecord.messages)
        ? valueRecord.messages
        : []

      for (const rawMessage of changeMessages) {
        if (!rawMessage || typeof rawMessage !== "object") {
          continue
        }

        const messageRecord = rawMessage as Record<string, unknown>

        if (messageRecord.type !== "text") {
          continue
        }

        const text = messageRecord.text

        if (!text || typeof text !== "object") {
          continue
        }

        const textRecord = text as Record<string, unknown>
        const body = typeof textRecord.body === "string" ? textRecord.body : ""
        const from =
          typeof messageRecord.from === "string" ? messageRecord.from : ""

        if (!from || !body.trim()) {
          continue
        }

        messages.push({
          from,
          id:
            typeof messageRecord.id === "string" ? messageRecord.id : undefined,
          textBody: body,
        })
      }
    }
  }

  return messages
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url)
  const mode = url.searchParams.get("hub.mode")
  const token = url.searchParams.get("hub.verify_token")
  const challenge = url.searchParams.get("hub.challenge")

  if (mode === "subscribe" && token && token === VERIFY_TOKEN) {
    return new Response(challenge ?? "", { status: 200 })
  }

  return new Response("Forbidden", { status: 403 })
}

export async function POST(request: NextRequest) {
  const payload = await request.json().catch(() => null)

  if (!payload) {
    console.error({ whatsappWebhookError: "Invalid JSON payload" })
    return NextResponse.json({ ok: false })
  }

  const messages = extractTextMessages(payload)

  if (messages.length === 0) {
    return NextResponse.json({ ok: true })
  }

  const accessToken = process.env.WHATSAPP_API_TOKEN
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID
  const apiVersion = process.env.WHATSAPP_API_VERSION

  if (!accessToken || !phoneNumberId) {
    console.error({ whatsappWebhookError: "Missing WhatsApp credentials" })
    return NextResponse.json({ ok: false })
  }

  const senderCache = new Map<string, SellerCommandContext | null>()

  for (const message of messages) {
    const normalised = message.textBody.trim().toLowerCase()

    let senderContext = senderCache.get(message.from)

    if (senderContext === undefined) {
      const resolved = await resolveSellerContext(message.from)
      senderCache.set(message.from, resolved)
      senderContext = resolved
    }

    if (!senderContext) {
      await respondWithText({
        accessToken,
        phoneNumberId,
        apiVersion,
        to: message.from,
        body: "We couldn't find a seller account linked to this number. Please reach out to support to get access.",
        messageId: message.id,
      })
      continue
    }

    const { visibility } = senderContext

    if (normalised === "stock") {
      const summaries = await getProductStockSummariesForSeller(visibility)
      const body = summaries.length
        ? buildStockListResponse(summaries)
        : "No stock data is available right now."

      await respondWithText({
        accessToken,
        phoneNumberId,
        apiVersion,
        to: message.from,
        body,
        messageId: message.id,
      })

      continue
    }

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

      await respondWithText({
        accessToken,
        phoneNumberId,
        apiVersion,
        to: message.from,
        body,
        messageId: message.id,
      })

      continue
    }

    await respondWithText({
      accessToken,
      phoneNumberId,
      apiVersion,
      to: message.from,
      body: "Send 'stock' to see available products.",
      messageId: message.id,
    })
  }

  return NextResponse.json({ ok: true })
}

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
    select: { id: true },
  })

  if (!user) {
    return null
  }

  try {
    const visibility = await loadSellerVisibilityContext(user.id)
    return { visibility }
  } catch (error) {
    console.error({
      whatsappSellerContextError:
        error instanceof Error ? error.message : error,
      userId: user.id,
    })
    return null
  }
}

type RespondWithTextInput = {
  accessToken: string
  phoneNumberId: string
  apiVersion?: string
  to: string
  body: string
  messageId?: string
}

async function respondWithText(input: RespondWithTextInput) {
  const result = await sendWhatsAppTextMessage(input)

  if (!result.ok) {
    console.error({
      whatsappReplyError: result.error,
      messageId: input.messageId,
      recipient: input.to,
    })
  }

  return result
}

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

function buildStockListResponse(summaries: ProductStockSummary[]) {
  const header = "Available products:\n"
  const lines = summaries.map((summary, index) => {
    const lineNumber = index + 1
    return `${lineNumber}. ${summary.name} — ${summary.availableStock} available`
  })

  return `${header}${lines.join("\n")}\n\nReply with the product number to get detailed stock.`
}

function buildStockDetailResponse(detail: ProductStockDetail) {
  const lines = [`${detail.name} (${detail.availableStock})`]

  if (detail.variantType === "COLOR_SIZE" && detail.colorSizeMatrix) {
    const matrixLines = formatColorSizeMatrix(detail.colorSizeMatrix)

    if (matrixLines.length > 0) {
      lines.push("```", ...matrixLines, "```")
    } else {
      lines.push("No detailed stock available for color / size variants.")
    }
  } else if (detail.variants.length > 0) {
    const variantLines = detail.variants
      .filter((variant) => variant.availableStock > 0)
      .map((variant) => `- ${variant.label}: ${variant.availableStock}`)

    if (variantLines.length > 0) {
      lines.push(...variantLines)
    } else {
      lines.push("All tracked variants are currently out of stock.")
    }
  } else {
    lines.push("No detailed stock available.")
  }

  lines.push("", "Reply with another number or send 'stock' to refresh.")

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
