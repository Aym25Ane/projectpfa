/**
 * WhatsApp Provider Factory
 *
 * Creates and manages the WhatsApp provider instance based on configuration.
 * Supports both Meta Cloud API (official) and WasenderAPI (unofficial).
 *
 * Configuration priority:
 * 1. Database config (from admin panel)
 * 2. Environment variables (fallback)
 */

import type { WhatsAppProvider } from "./types"

import { getEffectiveWhatsAppConfig } from "./config-service"
import { createMetaProvider, createWasenderProvider } from "./providers"

export type WhatsAppProviderType = "meta" | "wasender"

let cachedProvider: WhatsAppProvider | null = null

/**
 * Get the configured WhatsApp provider type
 * Now checks database config first, then falls back to env
 */
export async function getProviderTypeAsync(): Promise<WhatsAppProviderType> {
  const config = await getEffectiveWhatsAppConfig()
  return config.provider
}

/**
 * Get the configured WhatsApp provider type from environment (sync version)
 * @deprecated Use getProviderTypeAsync for database config support
 */
export function getProviderType(): WhatsAppProviderType {
  const providerEnv = process.env.WHATSAPP_PROVIDER?.toLowerCase()

  if (providerEnv === "wasender") {
    return "wasender"
  }

  // Default to meta for backward compatibility
  return "meta"
}

/**
 * Check if a provider is properly configured (async version)
 */
export async function isProviderConfiguredAsync(
  type?: WhatsAppProviderType
): Promise<boolean> {
  const config = await getEffectiveWhatsAppConfig()
  const providerType = type ?? config.provider

  if (!config.isActive) {
    return false
  }

  if (providerType === "wasender") {
    return Boolean(config.config.wasenderApiKey)
  }

  // Meta provider
  return Boolean(config.config.metaApiToken && config.config.metaPhoneNumberId)
}

/**
 * Check if a provider is properly configured (sync version - env only)
 * @deprecated Use isProviderConfiguredAsync for database config support
 */
export function isProviderConfigured(type?: WhatsAppProviderType): boolean {
  const providerType = type ?? getProviderType()

  if (providerType === "wasender") {
    return Boolean(process.env.WASENDER_API_KEY)
  }

  // Meta provider
  return Boolean(
    process.env.WHATSAPP_API_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
  )
}

/**
 * Get the WhatsApp provider instance (async - uses DB config)
 */
export async function getWhatsAppProviderAsync(): Promise<WhatsAppProvider> {
  // In development, don't cache to allow config changes
  if (process.env.NODE_ENV === "development") {
    cachedProvider = null
  }

  if (cachedProvider) {
    return cachedProvider
  }

  const config = await getEffectiveWhatsAppConfig()

  console.log("[WhatsApp] Creating provider:", config.provider)
  console.log("[WhatsApp] Config source:", config.source)

  if (!config.isActive) {
    throw new Error("WhatsApp integration is disabled in configuration")
  }

  const isConfigured = await isProviderConfiguredAsync(config.provider)
  if (!isConfigured) {
    throw new Error(
      `WhatsApp provider '${config.provider}' is not configured. ` +
        `Please configure it in the admin panel or set environment variables.`
    )
  }

  try {
    if (config.provider === "wasender") {
      cachedProvider = createWasenderProvider({
        apiKey: config.config.wasenderApiKey!,
        sessionId: config.config.wasenderDefaultDevice ?? undefined,
        baseUrl: config.config.wasenderApiBaseUrl ?? undefined,
        webhookSecret: config.config.wasenderWebhookSecret ?? undefined,
      })
    } else {
      cachedProvider = createMetaProvider({
        accessToken: config.config.metaApiToken!,
        phoneNumberId: config.config.metaPhoneNumberId!,
        webhookVerifyToken: config.config.metaVerifyToken ?? undefined,
      })
    }

    console.info(
      `[WhatsApp] Initialized provider: ${config.provider} (source: ${config.source})`
    )
  } catch (error) {
    console.error(`[WhatsApp] Failed to create provider:`, error)
    throw error
  }

  return cachedProvider
}

/**
 * Get the WhatsApp provider instance (singleton pattern)
 * Uses environment variables only (sync version)
 *
 * @throws Error if provider is not configured
 */
export function getWhatsAppProvider(): WhatsAppProvider {
  // In development, don't cache to allow env changes
  if (process.env.NODE_ENV === "development") {
    cachedProvider = null
  }

  if (cachedProvider) {
    return cachedProvider
  }

  const providerType = getProviderType()

  console.log("[WhatsApp] Creating provider:", providerType)
  console.log(
    "[WhatsApp] WASENDER_API_KEY exists:",
    Boolean(process.env.WASENDER_API_KEY)
  )

  if (!isProviderConfigured(providerType)) {
    throw new Error(
      `WhatsApp provider '${providerType}' is not configured. ` +
        `Please set the required environment variables.`
    )
  }

  try {
    if (providerType === "wasender") {
      cachedProvider = createWasenderProvider()
    } else {
      cachedProvider = createMetaProvider()
    }

    console.info(`[WhatsApp] Initialized provider: ${providerType}`)
  } catch (error) {
    console.error(`[WhatsApp] Failed to create provider:`, error)
    throw error
  }

  return cachedProvider
}

/**
 * Get the WhatsApp provider if configured, otherwise return null
 */
export function getWhatsAppProviderSafe(): WhatsAppProvider | null {
  try {
    return getWhatsAppProvider()
  } catch {
    return null
  }
}

/**
 * Create a fresh provider instance (bypasses cache)
 * Useful for testing or when credentials change
 */
export function createWhatsAppProvider(
  type?: WhatsAppProviderType
): WhatsAppProvider {
  const providerType = type ?? getProviderType()

  if (providerType === "wasender") {
    return createWasenderProvider()
  }

  return createMetaProvider()
}

/**
 * Clear the cached provider instance
 * Useful for testing or when configuration changes
 */
export function clearProviderCache(): void {
  cachedProvider = null
}

/**
 * Get provider info for debugging/logging
 */
export function getProviderInfo(): {
  type: WhatsAppProviderType
  configured: boolean
  name: string
} {
  const type = getProviderType()
  const configured = isProviderConfigured(type)

  return {
    type,
    configured,
    name: type === "wasender" ? "WasenderAPI" : "Meta Cloud API",
  }
}
