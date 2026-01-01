/**
 * WasenderAPI Provider Implementation
 *
 * Unofficial WhatsApp API provider using WasenderAPI service.
 * Documentation: https://wasenderapi.com/api-docs
 */

import type {
  WasenderProviderConfig,
  WhatsAppHealthStatus,
  WhatsAppIncomingMessage,
  WhatsAppOutgoingDocumentMessage,
  WhatsAppOutgoingImageMessage,
  WhatsAppOutgoingTextMessage,
  WhatsAppProvider,
  WhatsAppSendResult,
} from "../types"

const DEFAULT_BASE_URL = "https://www.wasenderapi.com"

export class WasenderProvider implements WhatsAppProvider {
  readonly name = "wasender" as const

  private readonly apiKey: string
  private readonly sessionId?: string
  private readonly baseUrl: string
  private readonly webhookSecret?: string

  constructor(config: WasenderProviderConfig) {
    if (!config.apiKey) {
      throw new Error("WasenderProvider: apiKey is required")
    }

    this.apiKey = config.apiKey
    this.sessionId = config.sessionId
    this.baseUrl = config.baseUrl?.replace(/\/$/, "") ?? DEFAULT_BASE_URL
    this.webhookSecret = config.webhookSecret
  }

  // ===========================================================================
  // Sending Messages
  // ===========================================================================

  async sendText(
    message: WhatsAppOutgoingTextMessage
  ): Promise<WhatsAppSendResult> {
    const payload: Record<string, unknown> = {
      to: this.normalizePhoneNumber(message.to),
      text: message.text,
    }

    if (message.replyToMessageId) {
      payload.quotedMessageId = message.replyToMessageId
    }

    return this.sendMessage(payload)
  }

  async sendImage(
    message: WhatsAppOutgoingImageMessage
  ): Promise<WhatsAppSendResult> {
    const payload: Record<string, unknown> = {
      to: this.normalizePhoneNumber(message.to),
      mediaUrl: message.imageUrl,
      mediaType: "image",
    }

    if (message.caption) {
      payload.caption = message.caption
    }

    if (message.replyToMessageId) {
      payload.quotedMessageId = message.replyToMessageId
    }

    return this.sendMessage(payload)
  }

  async sendDocument(
    message: WhatsAppOutgoingDocumentMessage
  ): Promise<WhatsAppSendResult> {
    const payload: Record<string, unknown> = {
      to: this.normalizePhoneNumber(message.to),
      mediaUrl: message.documentUrl,
      mediaType: "document",
      filename: message.filename,
    }

    if (message.caption) {
      payload.caption = message.caption
    }

    return this.sendMessage(payload)
  }

  private async sendMessage(
    payload: Record<string, unknown>
  ): Promise<WhatsAppSendResult> {
    try {
      const response = await fetch(`${this.baseUrl}/api/send-message`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        const errorMessage =
          typeof data === "object" && data !== null
            ? (data as Record<string, unknown>).message ||
              (data as Record<string, unknown>).error ||
              `HTTP ${response.status}`
            : `HTTP ${response.status}`

        return {
          ok: false,
          error: String(errorMessage),
          errorCode: String(response.status),
          retryable: response.status >= 500 || response.status === 429,
        }
      }

      // WasenderAPI returns { success: true, messageId: "..." }
      const messageId =
        typeof data === "object" && data !== null
          ? ((data as Record<string, unknown>).messageId as string | undefined)
          : undefined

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
   * Parse WasenderAPI webhook payload into standardized messages.
   *
   * WasenderAPI webhook format (messages.received event):
   * {
   *   "event": "messages.received",
   *   "timestamp": 1633456789,
   *   "data": {
   *     "messages": {
   *       "key": {
   *         "id": "3EB0X123456789",
   *         "fromMe": false,
   *         "remoteJid": "1234567890@s.whatsapp.net",
   *         "cleanedSenderPn": "1234567890"
   *       },
   *       "messageBody": "Hello, I have a question",
   *       "message": {
   *         "conversation": "Hello, I have a question"
   *       }
   *     }
   *   }
   * }
   */
  parseWebhookPayload(payload: unknown): WhatsAppIncomingMessage[] {
    if (!payload || typeof payload !== "object") {
      console.log("[WasenderProvider] Invalid payload: not an object")
      return []
    }

    const root = payload as Record<string, unknown>
    const messages: WhatsAppIncomingMessage[] = []

    console.log(
      "[WasenderProvider] Parsing webhook payload:",
      JSON.stringify(root, null, 2)
    )

    // Check if it's a message event
    const eventType = root.event as string | undefined

    console.log("[WasenderProvider] Event type:", eventType)

    // Handle messages.received event (WasenderAPI format)
    if (eventType === "messages.received" || eventType === "messages.upsert") {
      const data = root.data as Record<string, unknown> | undefined

      if (data) {
        // WasenderAPI puts message data in data.messages (singular object, not array)
        const messagesData = data.messages as
          | Record<string, unknown>
          | undefined

        if (messagesData) {
          const message = this.parseWasenderMessageData(messagesData, root)
          if (message) {
            messages.push(message)
          }
        }
      }
    }

    // Also handle direct data format (fallback)
    if (messages.length === 0 && root.data) {
      const data = root.data as Record<string, unknown>
      const message = this.parseWasenderMessageData(data, root)
      if (message) {
        messages.push(message)
      }
    }

    // Handle old format (direct message in root)
    if (messages.length === 0 && root.from && (root.messageBody || root.text)) {
      const message = this.parseLegacyMessageData(root, root)
      if (message) {
        messages.push(message)
      }
    }

    console.log("[WasenderProvider] Parsed messages:", messages.length)

    return messages
  }

  /**
   * Parse WasenderAPI message format
   */
  private parseWasenderMessageData(
    data: Record<string, unknown>,
    rawPayload: unknown
  ): WhatsAppIncomingMessage | null {
    // Extract key object
    const key = data.key as Record<string, unknown> | undefined

    if (!key) {
      console.log("[WasenderProvider] No key object found in message data")
      return null
    }

    // Skip messages from ourselves
    if (key.fromMe === true) {
      console.log("[WasenderProvider] Skipping fromMe message")
      return null
    }

    // Extract phone number from remoteJid or cleanedSenderPn
    let from = key.cleanedSenderPn as string | undefined
    if (!from) {
      const remoteJid = key.remoteJid as string | undefined
      from = remoteJid ? this.extractPhoneFromJid(remoteJid) : undefined
    }

    if (!from) {
      console.log("[WasenderProvider] No phone number found")
      return null
    }

    // Get message text - try multiple fields
    let text = data.messageBody as string | undefined

    if (!text) {
      const message = data.message as Record<string, unknown> | undefined
      text = message?.conversation as string | undefined

      if (!text && message?.extendedTextMessage) {
        const extendedText = message.extendedTextMessage as Record<
          string,
          unknown
        >
        text = extendedText.text as string | undefined
      }
    }

    if (!text?.trim()) {
      console.log("[WasenderProvider] No message text found")
      return null
    }

    // Get message ID
    const messageId = (key.id as string) || crypto.randomUUID()

    // Parse timestamp
    let timestamp = new Date()
    const rootPayload = rawPayload as Record<string, unknown>
    if (typeof rootPayload.timestamp === "number") {
      const ts = rootPayload.timestamp
      timestamp = new Date(ts > 1e12 ? ts : ts * 1000)
    }

    console.log("[WasenderProvider] Parsed message:", { from, text, messageId })

    return {
      from,
      messageId,
      text: text.trim(),
      timestamp,
      rawPayload,
    }
  }

  /**
   * Parse legacy/fallback message format
   */
  private parseLegacyMessageData(
    data: Record<string, unknown>,
    rawPayload: unknown
  ): WhatsAppIncomingMessage | null {
    const fromRaw = data.from as string | undefined
    const from = fromRaw ? this.extractPhoneFromJid(fromRaw) : undefined

    const text =
      (data.messageBody as string) ||
      (data.body as string) ||
      (data.text as string) ||
      ""

    const messageId =
      (data.messageId as string) || (data.id as string) || crypto.randomUUID()

    if (!from || !text.trim()) {
      return null
    }

    let timestamp = new Date()
    if (typeof data.timestamp === "number") {
      const ts = data.timestamp
      timestamp = new Date(ts > 1e12 ? ts : ts * 1000)
    }

    return {
      from,
      messageId,
      text: text.trim(),
      timestamp,
      rawPayload,
    }
  }

  /**
   * Extract phone number from WhatsApp JID format
   * e.g., "212612345678@s.whatsapp.net" -> "212612345678"
   */
  private extractPhoneFromJid(jid: string): string {
    if (!jid) return ""

    // Remove @s.whatsapp.net or @c.us suffix
    const phone = jid.split("@")[0]

    // Remove any non-digit characters except leading +
    return phone.replace(/[^\d+]/g, "")
  }

  /**
   * Normalize phone number for sending
   * WasenderAPI expects numbers without + prefix
   */
  private normalizePhoneNumber(phone: string): string {
    // Remove all non-digits
    let normalized = phone.replace(/\D+/g, "")

    // Remove leading zeros for international format
    if (normalized.startsWith("00")) {
      normalized = normalized.slice(2)
    }

    return normalized
  }

  // ===========================================================================
  // Health & Session Management
  // ===========================================================================

  async checkHealth(): Promise<WhatsAppHealthStatus> {
    try {
      const response = await fetch(`${this.baseUrl}/api/status`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
        },
      })

      if (!response.ok) {
        return {
          healthy: false,
          provider: this.name,
          sessionId: this.sessionId,
          lastChecked: new Date(),
          error: `HTTP ${response.status}`,
        }
      }

      const data = (await response.json()) as Record<string, unknown>

      // WasenderAPI returns session status
      const status = data.status as string | undefined
      const isConnected =
        status === "connected" || status === "open" || data.connected === true

      return {
        healthy: isConnected,
        provider: this.name,
        sessionId: this.sessionId || (data.sessionId as string | undefined),
        phoneNumber: data.phoneNumber as string | undefined,
        lastChecked: new Date(),
        error: isConnected
          ? undefined
          : `Session status: ${status || "unknown"}`,
      }
    } catch (error) {
      return {
        healthy: false,
        provider: this.name,
        sessionId: this.sessionId,
        lastChecked: new Date(),
        error: error instanceof Error ? error.message : "Health check failed",
      }
    }
  }

  async reconnect(): Promise<boolean> {
    if (!this.sessionId) {
      console.warn("[WasenderProvider] Cannot reconnect without sessionId")
      return false
    }

    try {
      const response = await fetch(
        `${this.baseUrl}/api/whatsapp-sessions/${this.sessionId}/restart`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
          },
        }
      )

      if (!response.ok) {
        console.error(
          `[WasenderProvider] Reconnect failed: HTTP ${response.status}`
        )
        return false
      }

      console.info("[WasenderProvider] Reconnect initiated successfully")
      return true
    } catch (error) {
      console.error("[WasenderProvider] Reconnect error:", error)
      return false
    }
  }

  // ===========================================================================
  // Webhook Verification
  // ===========================================================================

  async verifyWebhook(_request: Request): Promise<boolean> {
    // WasenderAPI webhook verification can be done via secret header
    // For now, we trust all incoming webhooks if no secret is configured
    if (!this.webhookSecret) {
      return true
    }

    // TODO: Implement signature verification when WasenderAPI provides it
    // const signature = request.headers.get('x-wasender-signature')
    // return verifySignature(signature, this.webhookSecret, body)

    return true
  }
}

// =============================================================================
// Factory function
// =============================================================================

export function createWasenderProvider(
  config?: Partial<WasenderProviderConfig>
): WasenderProvider {
  const apiKey = config?.apiKey ?? process.env.WASENDER_API_KEY

  if (!apiKey) {
    throw new Error(
      "WasenderProvider: WASENDER_API_KEY environment variable is required"
    )
  }

  return new WasenderProvider({
    apiKey,
    sessionId: config?.sessionId ?? process.env.WASENDER_SESSION_ID,
    baseUrl: config?.baseUrl ?? process.env.WASENDER_BASE_URL,
    webhookSecret: config?.webhookSecret ?? process.env.WASENDER_WEBHOOK_SECRET,
  })
}
