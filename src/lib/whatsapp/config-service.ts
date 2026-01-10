/**
 * WhatsApp Configuration Service
 *
 * Fetches and caches WhatsApp configuration from the database.
 * All configuration must be stored in the database - no environment variable fallback.
 */

import { cache } from "react"

import { db } from "@/lib/prisma"

// =============================================================================
// Types
// =============================================================================

export interface WhatsAppDatabaseConfig {
  provider: "wasender" | "meta"
  isActive: boolean

  // WasenderAPI
  wasenderApiKey: string | null
  wasenderDefaultDevice: string | null
  wasenderWebhookSecret: string | null
  wasenderApiBaseUrl: string | null

  // Meta Cloud API
  metaApiToken: string | null
  metaPhoneNumberId: string | null
  metaBusinessAccountId: string | null
  metaAppSecret: string | null
  metaVerifyToken: string | null

  // Rate limiting
  minDelayMs: number
  maxDelayMs: number
  rateLimitPerMinute: number

  // Compliance
  maxMessagesPerDay: number
  maxHoursPerDay: number
  maxConsecutiveDays: number
  targetResponseRate: number
}

// In-memory cache for non-React contexts
let configCache: WhatsAppDatabaseConfig | null = null
let configCacheTime: number = 0
const CACHE_TTL_MS = 60000 // 1 minute

// =============================================================================
// Database Fetch
// =============================================================================

/**
 * Fetch config from database (React cache for Server Components)
 */
export const getWhatsAppConfigFromDB = cache(
  async (): Promise<WhatsAppDatabaseConfig | null> => {
    try {
      const config = await db.whatsAppConfig.findFirst({
        orderBy: { createdAt: "desc" },
      })

      if (!config) {
        return null
      }

      return {
        provider: config.provider as "wasender" | "meta",
        isActive: config.isActive,

        wasenderApiKey: config.wasenderApiKey,
        wasenderDefaultDevice: config.wasenderDefaultDevice,
        wasenderWebhookSecret: config.wasenderWebhookSecret,
        wasenderApiBaseUrl: config.wasenderApiBaseUrl,

        metaApiToken: config.metaApiToken,
        metaPhoneNumberId: config.metaPhoneNumberId,
        metaBusinessAccountId: config.metaBusinessAccountId,
        metaAppSecret: config.metaAppSecret,
        metaVerifyToken: config.metaVerifyToken,

        minDelayMs: config.minDelayMs,
        maxDelayMs: config.maxDelayMs,
        rateLimitPerMinute: config.rateLimitPerMinute,

        maxMessagesPerDay: config.maxMessagesPerDay,
        maxHoursPerDay: config.maxHoursPerDay,
        maxConsecutiveDays: config.maxConsecutiveDays,
        targetResponseRate: config.targetResponseRate,
      }
    } catch (error) {
      console.error("[WhatsApp Config] Failed to fetch from database:", error)
      return null
    }
  }
)

/**
 * Fetch config with in-memory caching (for non-React contexts like API routes)
 */
export async function getWhatsAppConfig(): Promise<WhatsAppDatabaseConfig | null> {
  const now = Date.now()

  // Return cached config if still valid
  if (configCache && now - configCacheTime < CACHE_TTL_MS) {
    return configCache
  }

  // Fetch fresh config
  configCache = await getWhatsAppConfigFromDB()
  configCacheTime = now

  return configCache
}

/**
 * Clear the in-memory config cache
 */
export function clearWhatsAppConfigCache(): void {
  configCache = null
  configCacheTime = 0
}

// =============================================================================
// Configuration Resolution (DB + ENV fallback)
// =============================================================================

/**
 * Get the effective WhatsApp configuration from the database.
 * Throws an error if no database config exists or is inactive.
 */
export async function getEffectiveWhatsAppConfig(): Promise<{
  provider: "wasender" | "meta"
  isActive: boolean
  config: {
    // WasenderAPI
    wasenderApiKey?: string
    wasenderDefaultDevice?: string
    wasenderWebhookSecret?: string
    wasenderApiBaseUrl?: string
    // Meta
    metaApiToken?: string
    metaPhoneNumberId?: string
    metaBusinessAccountId?: string
    metaAppSecret?: string
    metaVerifyToken?: string
  }
  rateLimit: {
    minDelayMs: number
    maxDelayMs: number
    rateLimitPerMinute: number
  }
  compliance: {
    maxMessagesPerDay: number
    maxHoursPerDay: number
    maxConsecutiveDays: number
    targetResponseRate: number
  }
  source: "database"
}> {
  const dbConfig = await getWhatsAppConfig()

  // Database config is required - no env fallback
  if (!dbConfig) {
    throw new Error(
      "WhatsApp configuration not found in database. Please configure WhatsApp in admin settings."
    )
  }

  if (!dbConfig.isActive) {
    throw new Error("WhatsApp configuration is disabled in database.")
  }

  return {
    provider: dbConfig.provider,
    isActive: true,
    config: {
      wasenderApiKey: dbConfig.wasenderApiKey ?? undefined,
      wasenderDefaultDevice: dbConfig.wasenderDefaultDevice ?? undefined,
      wasenderWebhookSecret: dbConfig.wasenderWebhookSecret ?? undefined,
      wasenderApiBaseUrl: dbConfig.wasenderApiBaseUrl ?? undefined,
      metaApiToken: dbConfig.metaApiToken ?? undefined,
      metaPhoneNumberId: dbConfig.metaPhoneNumberId ?? undefined,
      metaBusinessAccountId: dbConfig.metaBusinessAccountId ?? undefined,
      metaAppSecret: dbConfig.metaAppSecret ?? undefined,
      metaVerifyToken: dbConfig.metaVerifyToken ?? undefined,
    },
    rateLimit: {
      minDelayMs: dbConfig.minDelayMs,
      maxDelayMs: dbConfig.maxDelayMs,
      rateLimitPerMinute: dbConfig.rateLimitPerMinute,
    },
    compliance: {
      maxMessagesPerDay: dbConfig.maxMessagesPerDay,
      maxHoursPerDay: dbConfig.maxHoursPerDay,
      maxConsecutiveDays: dbConfig.maxConsecutiveDays,
      targetResponseRate: dbConfig.targetResponseRate,
    },
    source: "database",
  }
}

/**
 * Get the webhook secret from config (DB or ENV)
 */
export async function getWebhookSecret(): Promise<string | undefined> {
  const config = await getEffectiveWhatsAppConfig()

  if (config.provider === "wasender") {
    return config.config.wasenderWebhookSecret
  }

  return config.config.metaAppSecret
}
