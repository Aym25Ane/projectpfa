/**
 * WhatsApp Configuration Service
 *
 * Fetches and caches WhatsApp configuration from the database.
 * Falls back to environment variables if no database config exists.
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
        console.log("[WhatsApp Config] No config found in database")
        return null
      }

      console.log(
        `[WhatsApp Config] Found DB config - isActive: ${config.isActive}, provider: ${config.provider}, webhookSecret: ${config.wasenderWebhookSecret?.substring(0, 8)}...`
      )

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
 * Get the effective WhatsApp configuration.
 * Prefers database config, falls back to environment variables.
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
  source: "database" | "environment"
}> {
  const dbConfig = await getWhatsAppConfig()

  // If database config exists and is active, use it
  if (dbConfig && dbConfig.isActive) {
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

  // Fall back to environment variables
  const envProvider = (process.env.WHATSAPP_PROVIDER?.toLowerCase() ||
    "meta") as "wasender" | "meta"

  return {
    provider: envProvider,
    isActive: true,
    config: {
      // WasenderAPI from env
      wasenderApiKey: process.env.WASENDER_API_KEY,
      wasenderDefaultDevice: process.env.WASENDER_DEFAULT_DEVICE,
      wasenderWebhookSecret: process.env.WASENDER_WEBHOOK_SECRET,
      wasenderApiBaseUrl:
        process.env.WASENDER_API_BASE_URL ||
        "https://api.wasenderapi.com/api/v1",
      // Meta from env
      metaApiToken: process.env.WHATSAPP_API_TOKEN,
      metaPhoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID,
      metaBusinessAccountId: process.env.WHATSAPP_BUSINESS_ACCOUNT_ID,
      metaAppSecret: process.env.WHATSAPP_APP_SECRET,
      metaVerifyToken: process.env.WHATSAPP_VERIFY_TOKEN,
    },
    rateLimit: {
      minDelayMs: parseInt(process.env.WHATSAPP_MIN_DELAY_MS || "5000", 10),
      maxDelayMs: parseInt(process.env.WHATSAPP_MAX_DELAY_MS || "10000", 10),
      rateLimitPerMinute: parseInt(
        process.env.WHATSAPP_RATE_LIMIT_PER_MINUTE || "12",
        10
      ),
    },
    compliance: {
      maxMessagesPerDay: parseInt(
        process.env.WHATSAPP_MAX_MESSAGES_PER_DAY || "1000",
        10
      ),
      maxHoursPerDay: parseInt(
        process.env.WHATSAPP_MAX_HOURS_PER_DAY || "6",
        10
      ),
      maxConsecutiveDays: parseInt(
        process.env.WHATSAPP_MAX_CONSECUTIVE_DAYS || "3",
        10
      ),
      targetResponseRate: parseInt(
        process.env.WHATSAPP_TARGET_RESPONSE_RATE || "30",
        10
      ),
    },
    source: "environment",
  }
}

/**
 * Get the webhook secret from config (DB or ENV)
 */
export async function getWebhookSecret(): Promise<string | undefined> {
  const config = await getEffectiveWhatsAppConfig()

  console.log(
    `[WhatsApp Config] getWebhookSecret() - source: ${config.source}, provider: ${config.provider}, isActive: ${config.isActive}`
  )

  if (config.provider === "wasender") {
    console.log(
      `[WhatsApp Config] Webhook secret from ${config.source}: ${config.config.wasenderWebhookSecret?.substring(0, 8)}...`
    )
    return config.config.wasenderWebhookSecret
  }

  return config.config.metaAppSecret
}
