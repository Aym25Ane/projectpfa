/**
 * Meta Cloud API Provider Implementation
 *
 * Official WhatsApp Business API provider using Meta's Graph API.
 * Documentation: https://developers.facebook.com/docs/whatsapp/cloud-api
 */

import type {
  MetaProviderConfig,
  WhatsAppHealthStatus,
  WhatsAppIncomingMessage,
  WhatsAppOutgoingDocumentMessage,
  WhatsAppOutgoingImageMessage,
  WhatsAppOutgoingTextMessage,
  WhatsAppProvider,
  WhatsAppSendResult,
} from "../types"

const DEFAULT_API_VERSION = "v22.0"
const GRAPH_API_BASE = "https://graph.facebook.com"

export class MetaProvider implements WhatsAppProvider {
  readonly name = "meta" as const

  private readonly accessToken: string
  private readonly phoneNumberId: string
  private readonly apiVersion: string
  private readonly webhookVerifyToken?: string

  constructor(config: MetaProviderConfig) {
    if (!config.accessToken) {
      throw new Error("MetaProvider: accessToken is required")
    }
    if (!config.phoneNumberId) {
      throw new Error("MetaProvider: phoneNumberId is required")
    }

    this.accessToken = config.accessToken
    this.phoneNumberId = config.phoneNumberId
    this.apiVersion = config.apiVersion ?? DEFAULT_API_VERSION
    this.webhookVerifyToken = config.webhookVerifyToken
  }

  // ===========================================================================
  // Sending Messages
  // ===========================================================================

  async sendText(
    message: WhatsAppOutgoingTextMessage
  ): Promise<WhatsAppSendResult> {
    const payload: Record<string, unknown> = {
      messaging_product: "whatsapp",
      to: message.to,
      type: "text",
      text: { body: message.text },
    }

    if (message.replyToMessageId) {
      payload.context = { message_id: message.replyToMessageId }
    }

    return this.sendRequest(payload)
  }

  async sendImage(
    message: WhatsAppOutgoingImageMessage
  ): Promise<WhatsAppSendResult> {
    const imagePayload: Record<string, unknown> = {
      link: message.imageUrl,
    }

    if (message.caption) {
      imagePayload.caption = message.caption
    }

    const payload: Record<string, unknown> = {
      messaging_product: "whatsapp",
      to: message.to,
      type: "image",
      image: imagePayload,
    }

    if (message.replyToMessageId) {
      payload.context = { message_id: message.replyToMessageId }
    }

    return this.sendRequest(payload)
  }

  async sendDocument(
    message: WhatsAppOutgoingDocumentMessage
  ): Promise<WhatsAppSendResult> {
    const documentPayload: Record<string, unknown> = {
      link: message.documentUrl,
      filename: message.filename,
    }

    if (message.caption) {
      documentPayload.caption = message.caption
    }

    const payload: Record<string, unknown> = {
      messaging_product: "whatsapp",
      to: message.to,
      type: "document",
      document: documentPayload,
    }

    return this.sendRequest(payload)
  }

  private async sendRequest(
    payload: Record<string, unknown>
  ): Promise<WhatsAppSendResult> {
    const url = `${GRAPH_API_BASE}/${this.apiVersion}/${this.phoneNumberId}/messages`

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        // Parse Meta API error format
        const errorData = data as Record<string, unknown>
        const error = errorData.error as Record<string, unknown> | undefined
        const errorMessage =
          error?.message || errorData.message || `HTTP ${response.status}`
        const errorCode = error?.code || response.status

        return {
          ok: false,
          error: String(errorMessage),
          errorCode: String(errorCode),
          retryable: response.status >= 500 || response.status === 429,
        }
      }

      // Extract message ID from response
      const responseData = data as Record<string, unknown>
      const messages = responseData.messages as
        | Array<{ id: string }>
        | undefined
      const messageId = messages?.[0]?.id

      return {
        ok: true,
        messageId,
      }
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : "Unknown error",
        retryable: true,
      }
    }
  }

  // ===========================================================================
  // Webhook Parsing
  // ===========================================================================

  /**
   * Parse Meta Cloud API webhook payload into standardized messages.
   *
   * Meta webhook format:
   * {
   *   "object": "whatsapp_business_account",
   *   "entry": [{
   *     "id": "...",
   *     "changes": [{
   *       "value": {
   *         "messaging_product": "whatsapp",
   *         "metadata": { "phone_number_id": "...", "display_phone_number": "..." },
   *         "messages": [{
   *           "from": "212XXXXXXXXX",
   *           "id": "wamid.XXX",
   *           "timestamp": "1234567890",
   *           "type": "text",
   *           "text": { "body": "stock" }
   *         }]
   *       }
   *     }]
   *   }]
   * }
   */
  parseWebhookPayload(payload: unknown): WhatsAppIncomingMessage[] {
    if (!payload || typeof payload !== "object") {
      return []
    }

    const root = payload as Record<string, unknown>
    const entries = Array.isArray(root.entry) ? root.entry : []
    const messages: WhatsAppIncomingMessage[] = []

    for (const entry of entries) {
      if (!entry || typeof entry !== "object") continue

      const entryRecord = entry as Record<string, unknown>
      const changes = Array.isArray(entryRecord.changes)
        ? entryRecord.changes
        : []

      for (const change of changes) {
        if (!change || typeof change !== "object") continue

        const changeRecord = change as Record<string, unknown>
        const value = changeRecord.value as Record<string, unknown> | undefined

        if (!value) continue

        const metadata = value.metadata as Record<string, unknown> | undefined
        const recipientPhoneNumber =
          (metadata?.display_phone_number as string | undefined) ??
          (metadata?.phone_number_id as string | undefined)

        const rawMessages = Array.isArray(value.messages) ? value.messages : []

        for (const rawMessage of rawMessages) {
          if (!rawMessage || typeof rawMessage !== "object") continue

          const messageRecord = rawMessage as Record<string, unknown>

          // Only process text messages
          if (messageRecord.type !== "text") continue

          const textObject = messageRecord.text as
            | Record<string, unknown>
            | undefined
          const body = textObject?.body as string | undefined
          const from = messageRecord.from as string | undefined

          if (!from || !body?.trim()) continue

          // Parse timestamp
          let timestamp = new Date()
          if (typeof messageRecord.timestamp === "string") {
            const ts = parseInt(messageRecord.timestamp, 10)
            if (!isNaN(ts)) {
              timestamp = new Date(ts * 1000)
            }
          } else if (typeof messageRecord.timestamp === "number") {
            timestamp = new Date(messageRecord.timestamp * 1000)
          }

          messages.push({
            from,
            to: recipientPhoneNumber,
            messageId: (messageRecord.id as string) || crypto.randomUUID(),
            text: body.trim(),
            timestamp,
            rawPayload: payload,
          })
        }
      }
    }

    return messages
  }

  // ===========================================================================
  // Webhook Verification
  // ===========================================================================

  /**
   * Verify Meta webhook subscription request
   * Meta sends GET requests with hub.mode, hub.verify_token, hub.challenge
   */
  async verifyWebhook(request: Request): Promise<boolean> {
    if (!this.webhookVerifyToken) {
      return true
    }

    const url = new URL(request.url)
    const mode = url.searchParams.get("hub.mode")
    const token = url.searchParams.get("hub.verify_token")

    return mode === "subscribe" && token === this.webhookVerifyToken
  }

  /**
   * Get the webhook challenge response for Meta verification
   */
  getWebhookChallenge(request: Request): string | null {
    const url = new URL(request.url)
    return url.searchParams.get("hub.challenge")
  }

  // ===========================================================================
  // Health Check
  // ===========================================================================

  async checkHealth(): Promise<WhatsAppHealthStatus> {
    const url = `${GRAPH_API_BASE}/${this.apiVersion}/${this.phoneNumberId}`

    try {
      const response = await fetch(url, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
        },
      })

      if (!response.ok) {
        return {
          healthy: false,
          provider: this.name,
          lastChecked: new Date(),
          error: `HTTP ${response.status}`,
        }
      }

      const data = (await response.json()) as Record<string, unknown>

      return {
        healthy: true,
        provider: this.name,
        phoneNumber: data.display_phone_number as string | undefined,
        lastChecked: new Date(),
      }
    } catch (error) {
      return {
        healthy: false,
        provider: this.name,
        lastChecked: new Date(),
        error: error instanceof Error ? error.message : "Health check failed",
      }
    }
  }
}

// =============================================================================
// Factory function
// =============================================================================

export function createMetaProvider(
  config?: Partial<MetaProviderConfig>
): MetaProvider {
  const accessToken = config?.accessToken ?? process.env.WHATSAPP_API_TOKEN
  const phoneNumberId =
    config?.phoneNumberId ?? process.env.WHATSAPP_PHONE_NUMBER_ID

  if (!accessToken) {
    throw new Error(
      "MetaProvider: WHATSAPP_API_TOKEN environment variable is required"
    )
  }

  if (!phoneNumberId) {
    throw new Error(
      "MetaProvider: WHATSAPP_PHONE_NUMBER_ID environment variable is required"
    )
  }

  return new MetaProvider({
    accessToken,
    phoneNumberId,
    apiVersion: config?.apiVersion ?? process.env.WHATSAPP_API_VERSION,
    webhookVerifyToken:
      config?.webhookVerifyToken ?? process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN,
  })
}
