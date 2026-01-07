/**
 * WhatsApp Rate Limiter
 *
 * Implements rate limiting for WhatsApp message sending to comply with
 * WasenderAPI limits and avoid account bans.
 *
 * WasenderAPI Rate Limits (from docs):
 * - Account Protection Enabled: 1 request per 5 seconds (SAFEST - we use this)
 * - Paid Plans: 256 requests per minute
 * - Trial Plan: 1 request per minute
 *
 * To protect the WhatsApp account from being flagged/banned, we use
 * conservative limits by default:
 * - 1 message per 5 seconds (account protection mode)
 * - 12 messages per minute (well under the 256/min limit)
 */

import type { WhatsAppSendResult } from "./types"

interface RateLimiterConfig {
  /** Minimum delay between messages in ms (default: 5000ms = 1 per 5 seconds) */
  minDelayMs: number
  /** Maximum messages per minute */
  maxPerMinute: number
  /** Whether to queue messages that exceed limits */
  queueExcess: boolean
  /** Maximum queue size */
  maxQueueSize: number
  /** Maximum retries for failed messages */
  maxRetries: number
  /** Base delay for exponential backoff (ms) */
  retryBaseDelayMs: number
}

interface QueuedAction {
  action: () => Promise<WhatsAppSendResult>
  resolve: (value: WhatsAppSendResult) => void
  reject: (error: Error) => void
  timestamp: number
  retries: number
}

// Conservative defaults to protect WhatsApp account
const DEFAULT_CONFIG: RateLimiterConfig = {
  minDelayMs: 5000, // 1 message per 5 seconds (Account Protection mode)
  maxPerMinute: 12, // Very conservative: 12/min (vs 256/min allowed)
  queueExcess: true,
  maxQueueSize: 200,
  maxRetries: 3,
  retryBaseDelayMs: 5000,
}

export class WhatsAppRateLimiter {
  private config: RateLimiterConfig
  private timestamps: number[] = []
  private queue: QueuedAction[] = []
  private processing = false
  private lastSendTime = 0
  /** Track rate limit reset time from API response */
  private rateLimitResetTime = 0

  constructor(config?: Partial<RateLimiterConfig>) {
    this.config = {
      ...DEFAULT_CONFIG,
      ...config,
      minDelayMs:
        config?.minDelayMs ??
        parseInt(process.env.WHATSAPP_MIN_DELAY_MS ?? "5000", 10),
      maxPerMinute:
        config?.maxPerMinute ??
        parseInt(process.env.WHATSAPP_RATE_LIMIT_PER_MINUTE ?? "12", 10),
    }

    console.log("[RateLimiter] Initialized with config:", {
      minDelayMs: this.config.minDelayMs,
      maxPerMinute: this.config.maxPerMinute,
      maxRetries: this.config.maxRetries,
    })
  }

  /**
   * Check if we can send a message right now
   */
  canSend(): boolean {
    const now = Date.now()

    // Check if we need to wait for rate limit reset from API
    if (this.rateLimitResetTime > now) {
      return false
    }

    // Check minimum delay between messages
    if (now - this.lastSendTime < this.config.minDelayMs) {
      return false
    }

    // Check per-minute limit
    this.pruneOldTimestamps()
    const oneMinuteAgo = now - 60000
    const messagesLastMinute = this.timestamps.filter(
      (t) => t > oneMinuteAgo
    ).length

    return messagesLastMinute < this.config.maxPerMinute
  }

  /**
   * Record a message being sent
   */
  recordSend(): void {
    const now = Date.now()
    this.timestamps.push(now)
    this.lastSendTime = now
  }

  /**
   * Update rate limit info from API response
   */
  updateFromResponse(result: WhatsAppSendResult): void {
    if (!result.ok && result.retryAfter) {
      // API told us to wait - respect it
      this.rateLimitResetTime = Date.now() + result.retryAfter * 1000
      console.warn(
        `[RateLimiter] Rate limited by API, waiting ${result.retryAfter}s`
      )
    } else if (result.ok && result.rateLimit) {
      // Update reset time if provided
      if (result.rateLimit.reset > 0) {
        this.rateLimitResetTime = result.rateLimit.reset * 1000
      }
      // If remaining is very low, slow down
      if (result.rateLimit.remaining < 5) {
        console.warn(
          `[RateLimiter] Low API rate limit remaining: ${result.rateLimit.remaining}`
        )
      }
    }
  }

  /**
   * Get the delay needed before next send (in ms)
   * Returns 0 if we can send immediately
   */
  getDelayMs(): number {
    const now = Date.now()

    // Check rate limit reset from API
    if (this.rateLimitResetTime > now) {
      return this.rateLimitResetTime - now + 100 // Add 100ms buffer
    }

    // Check minimum delay between messages
    const timeSinceLastSend = now - this.lastSendTime
    if (timeSinceLastSend < this.config.minDelayMs) {
      return this.config.minDelayMs - timeSinceLastSend + 50
    }

    // Check per-minute limit
    this.pruneOldTimestamps()
    const oneMinuteAgo = now - 60000
    const messagesLastMinute = this.timestamps.filter(
      (t) => t > oneMinuteAgo
    ).length

    if (messagesLastMinute >= this.config.maxPerMinute) {
      const oldestInMinute = this.timestamps.find((t) => t > oneMinuteAgo)
      if (oldestInMinute) {
        return oldestInMinute + 60000 - now + 100
      }
    }

    return 0
  }

  /**
   * Get a randomized delay to mimic human behavior
   * This helps avoid detection as automated messaging
   */
  getRandomizedDelay(): number {
    const baseDelay = this.getDelayMs()
    if (baseDelay > 0) {
      return baseDelay // Use calculated delay if rate limited
    }

    // Add random variation to mimic human behavior (5-15 seconds)
    const minDelay = this.config.minDelayMs
    const maxDelay = minDelay * 3 // Up to 3x the minimum
    const random = Math.random()
    // Weighted towards shorter delays (more natural)
    const weighted = random < 0.6 ? random * 0.7 : 0.4 + random * 0.6
    return Math.floor(minDelay + weighted * (maxDelay - minDelay))
  }

  /**
   * Wait for rate limit if needed, then execute the action with retry logic
   */
  async throttle(
    action: () => Promise<WhatsAppSendResult>
  ): Promise<WhatsAppSendResult> {
    return this.executeWithRetry(action, 0)
  }

  /**
   * Execute action with exponential backoff retry
   */
  private async executeWithRetry(
    action: () => Promise<WhatsAppSendResult>,
    attempt: number
  ): Promise<WhatsAppSendResult> {
    // Use randomized delay to mimic human behavior
    const delay = this.getRandomizedDelay()
    if (delay > 0) {
      console.log(
        `[RateLimiter] Waiting ${delay}ms before sending (human-like delay)`
      )
      await this.sleep(delay)
    }

    this.recordSend()
    const result = await action()

    // Update rate limit tracking from response
    this.updateFromResponse(result)

    // Handle retries for rate limit errors
    if (!result.ok && result.retryable && attempt < this.config.maxRetries) {
      const retryDelay = result.retryAfter
        ? result.retryAfter * 1000
        : this.config.retryBaseDelayMs * Math.pow(2, attempt)

      console.log(
        `[RateLimiter] Retry ${attempt + 1}/${this.config.maxRetries} after ${retryDelay}ms`
      )

      await this.sleep(retryDelay)
      return this.executeWithRetry(action, attempt + 1)
    }

    return result
  }

  /**
   * Queue an action to be executed when rate limit allows.
   * This ensures all messages are eventually delivered.
   */
  async enqueue(
    action: () => Promise<WhatsAppSendResult>
  ): Promise<WhatsAppSendResult> {
    return new Promise<WhatsAppSendResult>((resolve, reject) => {
      if (this.queue.length >= this.config.maxQueueSize) {
        reject(new Error("Rate limit queue is full - please try again later"))
        return
      }

      this.queue.push({
        action,
        resolve,
        reject,
        timestamp: Date.now(),
        retries: 0,
      })

      console.log(
        `[RateLimiter] Queued message, queue size: ${this.queue.length}`
      )

      // Start processing if not already running
      this.processQueue()
    })
  }

  /**
   * Get current queue size
   */
  getQueueSize(): number {
    return this.queue.length
  }

  /**
   * Get rate limit stats
   */
  getStats(): {
    messagesLastMinute: number
    queueSize: number
    canSend: boolean
    delayMs: number
    lastSendTime: number
    rateLimitResetTime: number
  } {
    this.pruneOldTimestamps()

    const now = Date.now()
    const oneMinuteAgo = now - 60000

    return {
      messagesLastMinute: this.timestamps.filter((t) => t > oneMinuteAgo)
        .length,
      queueSize: this.queue.length,
      canSend: this.canSend(),
      delayMs: this.getDelayMs(),
      lastSendTime: this.lastSendTime,
      rateLimitResetTime: this.rateLimitResetTime,
    }
  }

  /**
   * Clear all timestamps and queue (for testing)
   */
  reset(): void {
    this.timestamps = []
    this.queue = []
    this.processing = false
    this.lastSendTime = 0
    this.rateLimitResetTime = 0
  }

  private async processQueue(): Promise<void> {
    if (this.processing || this.queue.length === 0) {
      return
    }

    this.processing = true

    while (this.queue.length > 0) {
      const item = this.queue[0]

      try {
        // Execute with retry logic
        const result = await this.throttle(item.action)

        // Remove from queue and resolve
        this.queue.shift()
        item.resolve(result)

        // Log success/failure
        if (result.ok) {
          console.log(
            `[RateLimiter] Queue message sent successfully, ${this.queue.length} remaining`
          )
        } else {
          console.warn(
            `[RateLimiter] Queue message failed after retries: ${result.error}`
          )
        }
      } catch (error) {
        // Remove from queue and reject
        this.queue.shift()
        item.reject(error instanceof Error ? error : new Error(String(error)))
        console.error("[RateLimiter] Queue action failed:", error)
      }
    }

    this.processing = false
    console.log("[RateLimiter] Queue processing complete")
  }

  private pruneOldTimestamps(): void {
    const cutoff = Date.now() - 60000 // Keep last minute only
    this.timestamps = this.timestamps.filter((t) => t > cutoff)
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }
}

// =============================================================================
// Singleton instance
// =============================================================================

let rateLimiterInstance: WhatsAppRateLimiter | null = null

export function getWhatsAppRateLimiter(): WhatsAppRateLimiter {
  if (!rateLimiterInstance) {
    rateLimiterInstance = new WhatsAppRateLimiter()
  }
  return rateLimiterInstance
}

export function resetWhatsAppRateLimiter(): void {
  rateLimiterInstance?.reset()
  rateLimiterInstance = null
}
