import { NextResponse } from "next/server"

import type {
  ColorSizeMatrix,
  ProductStockDetail,
  ProductStockSummary,
} from "@/lib/products/stock-summary"
import type { NextRequest } from "next/server"

import {
  getProductStockDetail,
  getTopProductStockSummaries,
} from "@/lib/products/stock-summary"
import { sendWhatsAppTextMessage } from "@/lib/whatsapp/messages"

const VERIFY_TOKEN = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN

interface WhatsAppWebhookMessage {
  from: string
  id?: string
  textBody: string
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

  for (const message of messages) {
    const normalised = message.textBody.trim().toLowerCase()

    if (normalised === "stock") {
      const summaries = await getTopProductStockSummaries(5)
      const body = summaries.length
        ? buildStockListResponse(summaries)
        : "No stock data is available right now."

      const result = await sendWhatsAppTextMessage({
        accessToken,
        phoneNumberId,
        apiVersion,
        to: message.from,
        body,
      })

      if (!result.ok) {
        console.error({
          whatsappReplyError: result.error,
          messageId: message.id,
          recipient: message.from,
        })
      }

      continue
    }

    if (/^\d+$/.test(normalised)) {
      const index = Number.parseInt(normalised, 10)
      const summaries = await getTopProductStockSummaries(5)
      const selected = summaries[index - 1]

      let body =
        "I could not match that number. Send 'stock' to see the list again."

      if (selected) {
        const detail = await getProductStockDetail(selected.id)
        body = detail
          ? buildStockDetailResponse(detail)
          : "We could not load stock for that product. Send 'stock' to refresh the list."
      }

      const result = await sendWhatsAppTextMessage({
        accessToken,
        phoneNumberId,
        apiVersion,
        to: message.from,
        body,
      })

      if (!result.ok) {
        console.error({
          whatsappReplyError: result.error,
          messageId: message.id,
          recipient: message.from,
        })
      }

      continue
    }

    const defaultResult = await sendWhatsAppTextMessage({
      accessToken,
      phoneNumberId,
      apiVersion,
      to: message.from,
      body: "Send 'stock' to see available products.",
    })

    if (!defaultResult.ok) {
      console.error({
        whatsappReplyError: defaultResult.error,
        messageId: message.id,
        recipient: message.from,
      })
    }
  }

  return NextResponse.json({ ok: true })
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
