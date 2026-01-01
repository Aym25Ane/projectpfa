/**
 * WhatsApp Integration Module
 *
 * Provides a unified interface for WhatsApp messaging with support for
 * multiple providers (Meta Cloud API, WasenderAPI).
 *
 * Usage:
 * ```typescript
 * import { getWhatsAppProvider } from "@/lib/whatsapp"
 *
 * const provider = getWhatsAppProvider()
 * await provider.sendText({ to: "212612345678", text: "Hello!" })
 * ```
 */

// Types
export type {
  WhatsAppIncomingMessage,
  WhatsAppOutgoingTextMessage,
  WhatsAppOutgoingImageMessage,
  WhatsAppOutgoingDocumentMessage,
  WhatsAppSendResult,
  WhatsAppSendSuccess,
  WhatsAppSendFailure,
  WhatsAppHealthStatus,
  WhatsAppProvider,
  MetaProviderConfig,
  WasenderProviderConfig,
  WhatsAppProviderConfig,
  WhatsAppWebhookEventType,
  WhatsAppWebhookEvent,
} from "./types"

// Provider factory
export {
  getWhatsAppProvider,
  getWhatsAppProviderSafe,
  createWhatsAppProvider,
  clearProviderCache,
  getProviderType,
  getProviderInfo,
  isProviderConfigured,
} from "./provider"
export type { WhatsAppProviderType } from "./provider"

// Individual providers (for direct instantiation if needed)
export {
  MetaProvider,
  createMetaProvider,
  WasenderProvider,
  createWasenderProvider,
} from "./providers"

// Rate limiter
export {
  WhatsAppRateLimiter,
  getWhatsAppRateLimiter,
  resetWhatsAppRateLimiter,
} from "./rate-limiter"

// Legacy exports (for backward compatibility)
export { sendWhatsAppTextMessage, sendWhatsAppImageMessage } from "./messages"
export type { WhatsAppSendResult as LegacyWhatsAppSendResult } from "./messages"
