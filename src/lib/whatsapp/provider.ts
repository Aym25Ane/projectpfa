/**
 * WhatsApp Provider Factory
 *
 * Creates and manages the WhatsApp provider instance based on configuration.
 * Supports both Meta Cloud API (official) and WasenderAPI (unofficial).
 */

import type { WhatsAppProvider } from "./types"

import { createMetaProvider, createWasenderProvider } from "./providers"

export type WhatsAppProviderType = "meta" | "wasender"

let cachedProvider: WhatsAppProvider | null = null

/**
 * Get the configured WhatsApp provider type from environment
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
 * Check if a provider is properly configured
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
 * Get the WhatsApp provider instance (singleton pattern)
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
