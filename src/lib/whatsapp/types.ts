/**
 * WhatsApp Provider Abstraction Types
 *
 * This module defines interfaces for a provider-agnostic WhatsApp integration.
 * Supports both official Meta Cloud API and unofficial providers like WasenderAPI.
 */

// =============================================================================
// Message Types
// =============================================================================

export interface WhatsAppIncomingMessage {
  /** Sender's phone number (E.164 format or raw) */
  from: string
  /** Recipient phone number (our business number) */
  to?: string
  /** Unique message ID from the provider */
  messageId: string
  /** Message text content */
  text: string
  /** When the message was sent/received */
  timestamp: Date
  /** Original raw payload for debugging */
  rawPayload?: unknown
}

export interface WhatsAppOutgoingTextMessage {
  /** Recipient phone number */
  to: string
  /** Message body text */
  text: string
  /** Optional: reply to a specific message */
  replyToMessageId?: string
}

export interface WhatsAppOutgoingImageMessage {
  /** Recipient phone number */
  to: string
  /** Public URL of the image */
  imageUrl: string
  /** Optional caption for the image */
  caption?: string
  /** Optional: reply to a specific message */
  replyToMessageId?: string
}

export interface WhatsAppOutgoingDocumentMessage {
  /** Recipient phone number */
  to: string
  /** Public URL of the document */
  documentUrl: string
  /** Filename to display */
  filename: string
  /** Optional caption */
  caption?: string
}

// =============================================================================
// Response Types
// =============================================================================

export interface WhatsAppSendSuccess {
  ok: true
  messageId?: string
  /** Rate limit info from response headers */
  rateLimit?: {
    remaining: number
    reset: number
    retryAfter?: number
  }
}

export interface WhatsAppSendFailure {
  ok: false
  error: string
  errorCode?: string
  retryable?: boolean
  /** Retry after this many seconds (from WasenderAPI rate limit response) */
  retryAfter?: number
}

export type WhatsAppSendResult = WhatsAppSendSuccess | WhatsAppSendFailure

export interface WhatsAppHealthStatus {
  healthy: boolean
  provider: string
  sessionId?: string
  phoneNumber?: string
  lastChecked: Date
  error?: string
}

// =============================================================================
// Provider Interface
// =============================================================================

export interface WhatsAppProvider {
  /** Provider name identifier */
  readonly name: "meta" | "wasender"

  /**
   * Send a text message
   */
  sendText(message: WhatsAppOutgoingTextMessage): Promise<WhatsAppSendResult>

  /**
   * Send an image message
   */
  sendImage(message: WhatsAppOutgoingImageMessage): Promise<WhatsAppSendResult>

  /**
   * Send a document message
   */
  sendDocument(
    message: WhatsAppOutgoingDocumentMessage
  ): Promise<WhatsAppSendResult>

  /**
   * Parse incoming webhook payload into standardized messages
   */
  parseWebhookPayload(payload: unknown): WhatsAppIncomingMessage[]

  /**
   * Verify webhook signature/authenticity (if supported)
   */
  verifyWebhook?(request: Request): Promise<boolean>

  /**
   * Check provider health/session status
   */
  checkHealth(): Promise<WhatsAppHealthStatus>

  /**
   * Attempt to reconnect/restore session (for unofficial APIs)
   */
  reconnect?(): Promise<boolean>
}

// =============================================================================
// Configuration Types
// =============================================================================

export interface MetaProviderConfig {
  accessToken: string
  phoneNumberId: string
  apiVersion?: string
  webhookVerifyToken?: string
}

export interface WasenderProviderConfig {
  apiKey: string
  sessionId?: string
  baseUrl?: string
  webhookSecret?: string
}

export type WhatsAppProviderConfig =
  | { provider: "meta"; config: MetaProviderConfig }
  | { provider: "wasender"; config: WasenderProviderConfig }

// =============================================================================
// Webhook Event Types (for future extensibility)
// =============================================================================

export type WhatsAppWebhookEventType =
  | "message.received"
  | "message.sent"
  | "message.delivered"
  | "message.read"
  | "message.failed"
  | "session.connected"
  | "session.disconnected"

export interface WhatsAppWebhookEvent {
  type: WhatsAppWebhookEventType
  timestamp: Date
  data: unknown
}
