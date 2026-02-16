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

  /**
   * Extract error message from API response
   */
  private parseErrorMessage(data: unknown, fallback: string): string {
    if (data && typeof data === "object") {
      const obj = data as Record<string, unknown>
      if (typeof obj.message === "string") return obj.message
      if (typeof obj.error === "string") return obj.error
    }
    return fallback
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

      // Parse rate limit headers from WasenderAPI
      const rateLimitRemaining = parseInt(
        response.headers.get("x-ratelimit-remaining") ?? "-1",
        10
      )
      const rateLimitReset = parseInt(
        response.headers.get("x-ratelimit-reset") ?? "0",
        10
      )

      if (!response.ok) {
        const errorMessage =
          typeof data === "object" && data !== null
            ? (data as Record<string, unknown>).message ||
              (data as Record<string, unknown>).error ||
              `HTTP ${response.status}`
            : `HTTP ${response.status}`

        // Extract retry_after from response body (WasenderAPI rate limit response)
        const retryAfter =
          typeof data === "object" && data !== null
            ? ((data as Record<string, unknown>).retry_after as
                | number
                | undefined)
            : undefined

        console.warn("[WasenderProvider] Send failed:", {
          status: response.status,
          error: errorMessage,
          retryAfter,
          rateLimitRemaining,
          rateLimitReset,
        })

        return {
          ok: false,
          error: String(errorMessage),
          errorCode: String(response.status),
          retryable: response.status >= 500 || response.status === 429,
          retryAfter,
        }
      }

      // WasenderAPI returns { success: true, messageId: "..." }
      const messageId =
        typeof data === "object" && data !== null
          ? ((data as Record<string, unknown>).messageId as string | undefined)
          : undefined

      // Log rate limit info for monitoring
      if (rateLimitRemaining >= 0 && rateLimitRemaining < 10) {
        console.warn(
          `[WasenderProvider] Low rate limit remaining: ${rateLimitRemaining}`
        )
      }

      return {
        ok: true,
        messageId,
        rateLimit:
          rateLimitRemaining >= 0
            ? {
                remaining: rateLimitRemaining,
                reset: rateLimitReset,
              }
            : undefined,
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

    const to = this.extractInboundNumber(rawPayload, data)

    return {
      from,
      to,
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

    const to = this.extractInboundNumber(rawPayload, data)

    let timestamp = new Date()
    if (typeof data.timestamp === "number") {
      const ts = data.timestamp
      timestamp = new Date(ts > 1e12 ? ts : ts * 1000)
    }

    return {
      from,
      to,
      messageId,
      text: text.trim(),
      timestamp,
      rawPayload,
    }
  }

  private extractInboundNumber(
    rawPayload: unknown,
    messageData?: Record<string, unknown>
  ): string | undefined {
    const root =
      rawPayload && typeof rawPayload === "object"
        ? (rawPayload as Record<string, unknown>)
        : undefined

    const data = root?.data as Record<string, unknown> | undefined
    const key = messageData?.key as Record<string, unknown> | undefined

    const sessionCandidates = [
      data?.whatsappSession,
      root?.whatsappSession,
      data?.whatsappSessionId,
      root?.whatsappSessionId,
      data?.sessionName,
      root?.sessionName,
      data?.session_id,
      root?.session_id,
      data?.sessionId,
      root?.sessionId,
      data?.session,
      root?.session,
      data?.instance,
      root?.instance,
      data?.deviceId,
      root?.deviceId,
      data?.instanceId,
      root?.instanceId,
      data?.source,
      root?.source,
    ]

    for (const candidate of sessionCandidates) {
      if (typeof candidate !== "string" || !candidate.trim()) {
        continue
      }

      return `session:${candidate.trim().toLowerCase()}`
    }

    const candidates = [
      key?.recipientJid,
      key?.to,
      key?.toPn,
      key?.recipientPn,
      key?.cleanedRecipientPn,
      data?.to,
      data?.toPn,
      data?.recipientPn,
      data?.cleanedRecipientPn,
      data?.recipient,
      data?.receiver,
      data?.owner,
      root?.to,
      root?.recipient,
      root?.receiver,
      root?.recipientPn,
      root?.cleanedRecipientPn,
      root?.owner,
      root?.phoneNumber,
      root?.display_phone_number,
      root?.phone_number_id,
    ]

    for (const candidate of candidates) {
      if (typeof candidate !== "string" || !candidate.trim()) {
        continue
      }

      return this.extractPhoneFromJid(candidate)
    }

    return undefined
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

  // ===========================================================================
  // Group Management
  // ===========================================================================

  /**
   * Create a new WhatsApp group
   * @param name - Group display name
   * @param participants - Array of phone numbers to add
   * @returns Group info with groupJid
   */
  async createGroup(
    name: string,
    participants: string[] = []
  ): Promise<WasenderGroupCreateResult> {
    try {
      // Normalize participant phone numbers to JID format
      const participantJids = participants.map((p) => {
        const normalized = this.normalizePhoneNumber(p)
        return `${normalized}@s.whatsapp.net`
      })

      const response = await fetch(`${this.baseUrl}/api/groups`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name,
          participants: participantJids,
        }),
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        return {
          ok: false,
          error: this.parseErrorMessage(data, `HTTP ${response.status}`),
        }
      }

      // WasenderAPI response format:
      // {
      //   success: true,
      //   data: {
      //     id: "123456789-987654321@g.us",
      //     owner: "1122334455@s.whatsapp.net",
      //     subject: "My New Group",
      //     creation: 1678886400,
      //     participants: [...]
      //   }
      // }
      const groupData = (data as Record<string, unknown>).data as Record<
        string,
        unknown
      >

      return {
        ok: true,
        groupJid: groupData.id as string,
        name: groupData.subject as string,
        owner: groupData.owner as string,
        createdAt: groupData.creation
          ? new Date((groupData.creation as number) * 1000)
          : new Date(),
        participants: (
          groupData.participants as Array<{ id: string; admin?: string }>
        )?.map((p) => ({
          jid: p.id,
          isAdmin: p.admin === "superadmin" || p.admin === "admin",
        })),
      }
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : "Unknown error",
      }
    }
  }

  /**
   * Get all WhatsApp groups for this session
   */
  async getGroups(): Promise<WasenderGroupsListResult> {
    try {
      const response = await fetch(`${this.baseUrl}/api/groups`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
        },
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        return {
          ok: false,
          error: this.parseErrorMessage(data, `HTTP ${response.status}`),
          groups: [],
        }
      }

      // Parse groups array
      const groupsData =
        (data as Record<string, unknown>).data ??
        (data as Record<string, unknown>).groups ??
        []

      const groups = (groupsData as Array<Record<string, unknown>>).map(
        (g) => ({
          groupJid: (g.id ?? g.jid ?? g.groupJid) as string,
          name: (g.subject ?? g.name) as string,
          participantCount: (g.participants as Array<unknown>)?.length ?? 0,
          isAdmin:
            (g.participants as Array<{ id: string; admin?: string }>)?.some(
              (p) =>
                (p.admin === "superadmin" || p.admin === "admin") &&
                p.id.includes(this.sessionId ?? "")
            ) ?? false,
        })
      )

      return {
        ok: true,
        groups,
      }
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : "Unknown error",
        groups: [],
      }
    }
  }

  /**
   * Get group metadata/details
   */
  async getGroupMetadata(
    groupJid: string
  ): Promise<WasenderGroupMetadataResult> {
    try {
      const response = await fetch(
        `${this.baseUrl}/api/groups/${encodeURIComponent(groupJid)}/metadata`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
          },
        }
      )

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        return {
          ok: false,
          error: this.parseErrorMessage(data, `HTTP ${response.status}`),
        }
      }

      const groupData =
        ((data as Record<string, unknown>).data as Record<string, unknown>) ??
        data

      return {
        ok: true,
        groupJid: (groupData.id ?? groupJid) as string,
        name: groupData.subject as string,
        description: groupData.desc as string | undefined,
        owner: groupData.owner as string | undefined,
        createdAt: groupData.creation
          ? new Date((groupData.creation as number) * 1000)
          : undefined,
        participants: (
          groupData.participants as Array<{ id: string; admin?: string }>
        )?.map((p) => ({
          jid: p.id,
          phoneNumber: this.extractPhoneFromJid(p.id),
          isAdmin: p.admin === "superadmin" || p.admin === "admin",
        })),
      }
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : "Unknown error",
      }
    }
  }

  /**
   * Get group participants
   */
  async getGroupParticipants(
    groupJid: string
  ): Promise<WasenderParticipantsResult> {
    try {
      const response = await fetch(
        `${this.baseUrl}/api/groups/${encodeURIComponent(groupJid)}/participants`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
          },
        }
      )

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        return {
          ok: false,
          error: this.parseErrorMessage(data, `HTTP ${response.status}`),
          participants: [],
        }
      }

      const participantsData =
        ((data as Record<string, unknown>).data as Array<{
          id: string
          admin?: string
        }>) ?? []

      return {
        ok: true,
        participants: participantsData.map((p) => ({
          jid: p.id,
          phoneNumber: this.extractPhoneFromJid(p.id),
          isAdmin: p.admin === "superadmin" || p.admin === "admin",
        })),
      }
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : "Unknown error",
        participants: [],
      }
    }
  }

  /**
   * Add participants to a group
   */
  async addGroupParticipants(
    groupJid: string,
    phoneNumbers: string[]
  ): Promise<WasenderAddParticipantsResult> {
    try {
      // Normalize phone numbers (WasenderAPI expects E.164 format without @s.whatsapp.net)
      const participants = phoneNumbers.map((p) => this.normalizePhoneNumber(p))

      const response = await fetch(
        `${this.baseUrl}/api/groups/${encodeURIComponent(groupJid)}/participants/add`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ participants }),
        }
      )

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        return {
          ok: false,
          error: this.parseErrorMessage(data, `HTTP ${response.status}`),
          results: [],
        }
      }

      // WasenderAPI response format:
      // {
      //   success: true,
      //   data: [
      //     { status: 200, jid: "123456789", message: "added" },
      //     { status: 403, jid: "participant2", message: "not-authorized" }
      //   ]
      // }
      const results =
        ((data as Record<string, unknown>).data as Array<{
          status: number
          jid: string
          message: string
        }>) ?? []

      return {
        ok: true,
        results: results.map((r) => ({
          phoneNumber: r.jid,
          status: r.status === 200 ? "added" : "failed",
          message: r.message,
        })),
      }
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : "Unknown error",
        results: [],
      }
    }
  }

  /**
   * Remove participants from a group
   */
  async removeGroupParticipants(
    groupJid: string,
    phoneNumbers: string[]
  ): Promise<WasenderRemoveParticipantsResult> {
    try {
      const participants = phoneNumbers.map((p) => this.normalizePhoneNumber(p))

      const response = await fetch(
        `${this.baseUrl}/api/groups/${encodeURIComponent(groupJid)}/participants/remove`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ participants }),
        }
      )

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        return {
          ok: false,
          error: this.parseErrorMessage(data, `HTTP ${response.status}`),
          results: [],
        }
      }

      const results =
        ((data as Record<string, unknown>).data as Array<{
          status: number
          jid: string
          message: string
        }>) ?? []

      return {
        ok: true,
        results: results.map((r) => ({
          phoneNumber: r.jid,
          status: r.status === 200 ? "removed" : "failed",
          message: r.message,
        })),
      }
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : "Unknown error",
        results: [],
      }
    }
  }

  /**
   * Send a text message to a group
   */
  async sendGroupMessage(
    groupJid: string,
    text: string
  ): Promise<WhatsAppSendResult> {
    return this.sendMessage({
      to: groupJid, // Group JID like "123456789-987654321@g.us"
      text,
    })
  }

  /**
   * Send an image with caption to a group
   */
  async sendGroupImage(
    groupJid: string,
    imageUrl: string,
    caption?: string
  ): Promise<WhatsAppSendResult> {
    const payload: Record<string, unknown> = {
      to: groupJid,
      imageUrl: imageUrl,
    }

    if (caption) {
      payload.text = caption
    }

    return this.sendMessage(payload)
  }

  /**
   * Leave a group
   */
  async leaveGroup(groupJid: string): Promise<{ ok: boolean; error?: string }> {
    try {
      const response = await fetch(
        `${this.baseUrl}/api/groups/${encodeURIComponent(groupJid)}/leave`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
          },
        }
      )

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        return {
          ok: false,
          error: this.parseErrorMessage(data, `HTTP ${response.status}`),
        }
      }

      return { ok: true }
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : "Unknown error",
      }
    }
  }
}

// =============================================================================
// Group Management Types
// =============================================================================

export interface WasenderGroupCreateResult {
  ok: boolean
  error?: string
  groupJid?: string
  name?: string
  owner?: string
  createdAt?: Date
  participants?: Array<{ jid: string; isAdmin: boolean }>
}

export interface WasenderGroupsListResult {
  ok: boolean
  error?: string
  groups: Array<{
    groupJid: string
    name: string
    participantCount: number
    isAdmin: boolean
  }>
}

export interface WasenderGroupMetadataResult {
  ok: boolean
  error?: string
  groupJid?: string
  name?: string
  description?: string
  owner?: string
  createdAt?: Date
  participants?: Array<{
    jid: string
    phoneNumber: string
    isAdmin: boolean
  }>
}

export interface WasenderParticipantsResult {
  ok: boolean
  error?: string
  participants: Array<{
    jid: string
    phoneNumber: string
    isAdmin: boolean
  }>
}

export interface WasenderAddParticipantsResult {
  ok: boolean
  error?: string
  results: Array<{
    phoneNumber: string
    status: "added" | "failed"
    message: string
  }>
}

export interface WasenderRemoveParticipantsResult {
  ok: boolean
  error?: string
  results: Array<{
    phoneNumber: string
    status: "removed" | "failed"
    message: string
  }>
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
