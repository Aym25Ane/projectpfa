/**
 * WhatsApp Compliance Module
 *
 * Implements best practices to avoid account flagging/blocking based on
 * WasenderAPI compliance guidelines:
 *
 * 1. Warm-Up Your Number - N/A (manual process)
 * 2. Get Explicit User Opt-In - Users message first (our system is reactive)
 * 3. Respect Opt-Out Requests - Handle STOP/UNSUBSCRIBE keywords
 * 4. Avoid Spam and Mass Messaging - Max 2 msg/min, 6 hrs/day, 3 days/row
 * 5. Maintain High Response Rate - Track and warn at <30%
 * 6. Personalize Your Messages - Add name variables to templates
 * 7. Be Careful with Links - Validate HTTPS, warn about first-message links
 * 8. Use a Complete Profile - N/A (manual setup)
 * 9. Mimic Human Behavior - Randomize delays between messages
 */

import { db } from "@/lib/prisma"

// =============================================================================
// Types
// =============================================================================

export interface ComplianceConfig {
  /** Minimum delay between messages (ms) */
  minDelayMs: number
  /** Maximum delay between messages (ms) - for randomization */
  maxDelayMs: number
  /** Maximum messages per minute (recommendation: 2) */
  maxPerMinute: number
  /** Maximum hours per day to send messages (recommendation: 6) */
  maxHoursPerDay: number
  /** Maximum consecutive days to send (recommendation: 3) */
  maxConsecutiveDays: number
  /** Target response rate (recommendation: 30%) */
  targetResponseRate: number
  /** Opt-out keywords */
  optOutKeywords: string[]
  /** Whether to allow links in first message */
  allowLinksInFirstMessage: boolean
}

export interface MessageMetrics {
  /** Total messages sent today */
  sentToday: number
  /** Total messages sent this hour */
  sentThisHour: number
  /** Response rate (0-100) */
  responseRate: number
  /** Hours active today */
  hoursActiveToday: number
  /** Consecutive days sending */
  consecutiveDaysSending: number
  /** Can send more messages */
  canSend: boolean
  /** Reason if cannot send */
  blockReason?: string
}

export interface ComplianceCheck {
  allowed: boolean
  reason?: string
  warnings: string[]
  suggestedDelay?: number
}

// =============================================================================
// Default Configuration (Conservative)
// =============================================================================

const DEFAULT_COMPLIANCE_CONFIG: ComplianceConfig = {
  minDelayMs: 5000, // 5 seconds minimum
  maxDelayMs: 15000, // Up to 15 seconds (random human-like delay)
  maxPerMinute: 2, // WasenderAPI recommendation
  maxHoursPerDay: 6, // WasenderAPI recommendation
  maxConsecutiveDays: 3, // WasenderAPI recommendation
  targetResponseRate: 30, // 30% response rate target
  optOutKeywords: ["stop", "unsubscribe", "cancel", "إلغاء", "توقف", "arrêter"],
  allowLinksInFirstMessage: false,
}

// =============================================================================
// In-Memory Tracking (for session-level metrics)
// =============================================================================

interface SessionMetrics {
  /** Hourly message counts: { hour: count } */
  hourlyMessages: Map<number, number>
  /** Daily active hours set */
  activeHours: Set<number>
  /** Last activity date (YYYY-MM-DD) */
  lastActivityDate: string
  /** Consecutive active days */
  consecutiveDays: number
  /** Messages sent (for response rate tracking) */
  messagesSent: number
  /** Responses received */
  responsesReceived: number
}

let sessionMetrics: SessionMetrics = {
  hourlyMessages: new Map(),
  activeHours: new Set(),
  lastActivityDate: "",
  consecutiveDays: 0,
  messagesSent: 0,
  responsesReceived: 0,
}

// =============================================================================
// Compliance Class
// =============================================================================

export class WhatsAppCompliance {
  private config: ComplianceConfig

  constructor(config?: Partial<ComplianceConfig>) {
    this.config = {
      ...DEFAULT_COMPLIANCE_CONFIG,
      ...config,
      minDelayMs:
        config?.minDelayMs ??
        parseInt(process.env.WHATSAPP_MIN_DELAY_MS ?? "5000", 10),
      maxDelayMs:
        config?.maxDelayMs ??
        parseInt(process.env.WHATSAPP_MAX_DELAY_MS ?? "15000", 10),
      maxPerMinute:
        config?.maxPerMinute ??
        parseInt(process.env.WHATSAPP_MAX_PER_MINUTE ?? "2", 10),
    }
  }

  // ===========================================================================
  // Point 9: Mimic Human Behavior - Random Delays
  // ===========================================================================

  /**
   * Get a randomized delay between min and max to mimic human behavior
   */
  getRandomizedDelay(): number {
    const min = this.config.minDelayMs
    const max = this.config.maxDelayMs
    // Add some randomization with a slight bias towards shorter delays
    const random = Math.random()
    // Use weighted random: 60% chance of shorter delay, 40% longer
    const weighted = random < 0.6 ? random * 0.7 : 0.4 + random * 0.6
    return Math.floor(min + weighted * (max - min))
  }

  /**
   * Add random "typing" simulation delay (1-3 seconds)
   */
  getTypingDelay(messageLength: number): number {
    // Simulate typing speed: ~200-400ms per character, capped
    const baseTyping = Math.min(messageLength * 50, 3000)
    const randomFactor = 0.8 + Math.random() * 0.4 // 80-120%
    return Math.floor(baseTyping * randomFactor)
  }

  // ===========================================================================
  // Point 3: Respect Opt-Out Requests
  // ===========================================================================

  /**
   * Check if message is an opt-out request
   */
  isOptOutRequest(message: string): boolean {
    const normalized = message.trim().toLowerCase()
    return this.config.optOutKeywords.some(
      (keyword) =>
        normalized === keyword || normalized.startsWith(keyword + " ")
    )
  }

  /**
   * Handle opt-out request - mark user as opted out
   */
  async handleOptOut(phoneNumber: string): Promise<void> {
    // Store opt-out in database
    try {
      await db.whatsAppOptOut.upsert({
        where: { phoneNumber },
        create: {
          phoneNumber,
          optedOutAt: new Date(),
          reason: "USER_REQUEST",
        },
        update: {
          optedOutAt: new Date(),
          reason: "USER_REQUEST",
        },
      })
      console.log(`[Compliance] User ${phoneNumber} opted out`)
    } catch (error) {
      // Table might not exist yet - log and continue
      console.warn("[Compliance] Could not save opt-out:", error)
    }
  }

  /**
   * Check if user has opted out
   */
  async hasOptedOut(phoneNumber: string): Promise<boolean> {
    try {
      const optOut = await db.whatsAppOptOut.findUnique({
        where: { phoneNumber },
      })
      return optOut !== null
    } catch {
      // Table might not exist yet
      return false
    }
  }

  // ===========================================================================
  // Point 4: Avoid Spam and Mass Messaging
  // ===========================================================================

  /**
   * Update session metrics when sending a message
   * Also persists to database for admin dashboard stats
   */
  async recordMessageSent(
    phoneNumber: string = "default",
    recipientPhone?: string
  ): Promise<void> {
    const now = new Date()
    const hour = now.getHours()
    const dateStr = now.toISOString().split("T")[0]
    const dateOnly = new Date(dateStr) // Date at midnight for DB storage

    // Update hourly count
    const currentHourCount = sessionMetrics.hourlyMessages.get(hour) ?? 0
    sessionMetrics.hourlyMessages.set(hour, currentHourCount + 1)

    // Track active hours
    sessionMetrics.activeHours.add(hour)

    // Track consecutive days
    if (sessionMetrics.lastActivityDate !== dateStr) {
      const yesterday = new Date(now)
      yesterday.setDate(yesterday.getDate() - 1)
      const yesterdayStr = yesterday.toISOString().split("T")[0]

      if (sessionMetrics.lastActivityDate === yesterdayStr) {
        sessionMetrics.consecutiveDays++
      } else if (sessionMetrics.lastActivityDate !== dateStr) {
        sessionMetrics.consecutiveDays = 1
      }
      sessionMetrics.lastActivityDate = dateStr
      // Reset hourly tracking for new day
      sessionMetrics.hourlyMessages.clear()
      sessionMetrics.activeHours.clear()
    }

    sessionMetrics.messagesSent++

    // Persist to database for admin dashboard stats
    try {
      await db.whatsAppMessageMetric.upsert({
        where: {
          date_phoneNumber: {
            date: dateOnly,
            phoneNumber,
          },
        },
        create: {
          date: dateOnly,
          phoneNumber,
          messagesSent: 1,
          messagesReceived: 0,
          hoursActive: sessionMetrics.activeHours.size,
          uniqueRecipients: recipientPhone ? 1 : 0,
        },
        update: {
          messagesSent: { increment: 1 },
          hoursActive: sessionMetrics.activeHours.size,
          // Note: uniqueRecipients tracking would need a separate table for accuracy
        },
      })
    } catch (error) {
      // Log error but don't fail the message send
      console.warn("[Compliance] Could not persist message metric:", error)
    }
  }

  /**
   * Record when we receive a response (for response rate tracking)
   * Also persists to database for admin dashboard stats
   */
  async recordResponseReceived(phoneNumber: string = "default"): Promise<void> {
    sessionMetrics.responsesReceived++

    const now = new Date()
    const dateStr = now.toISOString().split("T")[0]
    const dateOnly = new Date(dateStr)

    // Calculate current response rate
    const responseRate =
      sessionMetrics.messagesSent > 0
        ? (sessionMetrics.responsesReceived / sessionMetrics.messagesSent) * 100
        : 100

    // Persist to database for admin dashboard stats
    try {
      await db.whatsAppMessageMetric.upsert({
        where: {
          date_phoneNumber: {
            date: dateOnly,
            phoneNumber,
          },
        },
        create: {
          date: dateOnly,
          phoneNumber,
          messagesSent: 0,
          messagesReceived: 1,
          hoursActive: 0,
          uniqueRecipients: 0,
          responseRate,
        },
        update: {
          messagesReceived: { increment: 1 },
          responseRate,
        },
      })
    } catch (error) {
      // Log error but don't fail
      console.warn("[Compliance] Could not persist response metric:", error)
    }
  }

  /**
   * Get current messaging metrics
   */
  getMetrics(): MessageMetrics {
    const now = new Date()
    const currentHour = now.getHours()
    const sentThisHour = sessionMetrics.hourlyMessages.get(currentHour) ?? 0
    const sentToday = Array.from(sessionMetrics.hourlyMessages.values()).reduce(
      (a, b) => a + b,
      0
    )
    const hoursActiveToday = sessionMetrics.activeHours.size
    const responseRate =
      sessionMetrics.messagesSent > 0
        ? (sessionMetrics.responsesReceived / sessionMetrics.messagesSent) * 100
        : 100

    // Calculate if we can send
    let canSend = true
    let blockReason: string | undefined

    // Check hourly limit (max 2 per minute = ~120 per hour)
    if (sentThisHour >= this.config.maxPerMinute * 60) {
      canSend = false
      blockReason = "Hourly message limit reached"
    }

    // Check daily hours limit
    if (hoursActiveToday >= this.config.maxHoursPerDay) {
      canSend = false
      blockReason = `Daily active hours limit (${this.config.maxHoursPerDay}h) reached`
    }

    // Check consecutive days
    if (sessionMetrics.consecutiveDays > this.config.maxConsecutiveDays) {
      canSend = false
      blockReason = `Consecutive days limit (${this.config.maxConsecutiveDays}) reached - take a break`
    }

    return {
      sentToday,
      sentThisHour,
      responseRate,
      hoursActiveToday,
      consecutiveDaysSending: sessionMetrics.consecutiveDays,
      canSend,
      blockReason,
    }
  }

  // ===========================================================================
  // Point 5: Maintain High-Quality Rating and Response Rate
  // ===========================================================================

  /**
   * Check response rate and warn if below target
   */
  checkResponseRate(): { healthy: boolean; rate: number; warning?: string } {
    const rate =
      sessionMetrics.messagesSent > 10
        ? (sessionMetrics.responsesReceived / sessionMetrics.messagesSent) * 100
        : 100

    if (rate < this.config.targetResponseRate) {
      return {
        healthy: false,
        rate,
        warning: `Low response rate (${rate.toFixed(1)}%) - risk of being flagged. Target: ${this.config.targetResponseRate}%`,
      }
    }

    return { healthy: true, rate }
  }

  // ===========================================================================
  // Point 7: Be Careful with Links
  // ===========================================================================

  /**
   * Check if message contains links and validate them
   */
  checkLinks(
    message: string,
    isFirstMessage: boolean
  ): { safe: boolean; warnings: string[] } {
    const warnings: string[] = []
    const urlRegex = /(https?:\/\/[^\s]+)/gi
    const urls = message.match(urlRegex) || []

    if (urls.length === 0) {
      return { safe: true, warnings }
    }

    // Check first message restriction
    if (isFirstMessage && !this.config.allowLinksInFirstMessage) {
      warnings.push(
        "Avoid sending links in first message - increases spam risk"
      )
    }

    // Check for non-HTTPS links
    for (const url of urls) {
      if (url.startsWith("http://") && !url.startsWith("https://")) {
        warnings.push(`Non-HTTPS link detected: ${url} - use HTTPS for safety`)
      }
    }

    return {
      safe: warnings.length === 0,
      warnings,
    }
  }

  // ===========================================================================
  // Main Compliance Check
  // ===========================================================================

  /**
   * Perform full compliance check before sending a message
   */
  async checkCompliance(
    toPhoneNumber: string,
    message: string,
    isFirstMessage: boolean = false
  ): Promise<ComplianceCheck> {
    const warnings: string[] = []

    // 1. Check opt-out status
    if (await this.hasOptedOut(toPhoneNumber)) {
      return {
        allowed: false,
        reason: "User has opted out of messages",
        warnings: [],
      }
    }

    // 2. Check messaging limits
    const metrics = this.getMetrics()
    if (!metrics.canSend) {
      return {
        allowed: false,
        reason: metrics.blockReason,
        warnings: [],
      }
    }

    // 3. Check response rate
    const responseCheck = this.checkResponseRate()
    if (!responseCheck.healthy && responseCheck.warning) {
      warnings.push(responseCheck.warning)
    }

    // 4. Check links
    const linkCheck = this.checkLinks(message, isFirstMessage)
    warnings.push(...linkCheck.warnings)

    // 5. Get suggested delay
    const suggestedDelay = this.getRandomizedDelay()

    return {
      allowed: true,
      warnings,
      suggestedDelay,
    }
  }

  // ===========================================================================
  // Point 6: Personalize Your Messages
  // ===========================================================================

  /**
   * Personalize a message template with user data
   * Replaces placeholders like {name}, {firstName}, etc.
   */
  personalizeMessage(
    template: string,
    data: {
      name?: string
      firstName?: string
      lastName?: string
      phone?: string
      [key: string]: string | undefined
    }
  ): string {
    let message = template

    // Replace all placeholders with provided data
    for (const [key, value] of Object.entries(data)) {
      if (value) {
        const placeholder = new RegExp(`\\{${key}\\}`, "gi")
        message = message.replace(placeholder, value)
      }
    }

    // Remove any remaining unreplaced placeholders
    message = message.replace(/\{[^}]+\}/g, "")

    // Clean up extra whitespace from removed placeholders
    message = message.replace(/\s{2,}/g, " ").trim()

    return message
  }

  /**
   * Check if a message is personalized (not generic)
   * Returns warnings if message appears too generic
   */
  checkPersonalization(message: string): {
    isPersonalized: boolean
    warnings: string[]
  } {
    const warnings: string[] = []

    // Check for common generic phrases
    const genericPatterns = [
      /^(hi|hello|hey|dear)\s+(customer|user|sir|madam|friend)/i,
      /^(dear|hi)\s+(all|everyone)/i,
    ]

    for (const pattern of genericPatterns) {
      if (pattern.test(message)) {
        warnings.push(
          "Message appears generic - consider personalizing with recipient name"
        )
        break
      }
    }

    // Check if message has any personalization markers
    const hasPersonalization =
      /\b(hi|hello|hey|dear|مرحبا|سلام|bonjour|salut)\s+[A-Z][a-z]+/i.test(
        message
      )

    if (!hasPersonalization && message.length > 50) {
      warnings.push("Consider adding recipient name for better engagement")
    }

    return {
      isPersonalized: warnings.length === 0,
      warnings,
    }
  }

  /**
   * Get a personalized greeting based on time of day
   */
  getTimeBasedGreeting(
    name?: string,
    locale: "en" | "ar" | "fr" = "en"
  ): string {
    const hour = new Date().getHours()

    const greetings = {
      en: {
        morning: "Good morning",
        afternoon: "Good afternoon",
        evening: "Good evening",
      },
      ar: {
        morning: "صباح الخير",
        afternoon: "مساء الخير",
        evening: "مساء الخير",
      },
      fr: {
        morning: "Bonjour",
        afternoon: "Bon après-midi",
        evening: "Bonsoir",
      },
    }

    const period = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"
    const greeting = greetings[locale][period]

    return name ? `${greeting} ${name}` : greeting
  }

  /**
   * Get opt-out response message
   */
  getOptOutConfirmation(): string {
    return (
      "You have been unsubscribed from our messages. " +
      "Reply 'START' if you wish to receive messages again."
    )
  }

  /**
   * Reset session metrics (for testing or new session)
   */
  resetMetrics(): void {
    sessionMetrics = {
      hourlyMessages: new Map(),
      activeHours: new Set(),
      lastActivityDate: "",
      consecutiveDays: 0,
      messagesSent: 0,
      responsesReceived: 0,
    }
  }
}

// =============================================================================
// Singleton Instance
// =============================================================================

let complianceInstance: WhatsAppCompliance | null = null

export function getWhatsAppCompliance(): WhatsAppCompliance {
  if (!complianceInstance) {
    complianceInstance = new WhatsAppCompliance()
  }
  return complianceInstance
}

export function resetWhatsAppCompliance(): void {
  complianceInstance?.resetMetrics()
  complianceInstance = null
}
