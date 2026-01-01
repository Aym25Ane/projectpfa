/**
 * WhatsApp Rate Limiter
 *
 * Implements rate limiting for WhatsApp message sending to comply with
 * provider limits and avoid account bans.
 *
 * Default limits:
 * - 1 message per second (soft limit)
 * - 30 messages per minute (hard limit)
 */

interface RateLimiterConfig {
  /** Maximum messages per second */
  maxPerSecond: number
  /** Maximum messages per minute */
  maxPerMinute: number
  /** Whether to queue messages that exceed limits */
  queueExcess: boolean
  /** Maximum queue size */
  maxQueueSize: number
}

interface QueuedMessage<T> {
  data: T
  resolve: (value: void) => void
  reject: (error: Error) => void
  timestamp: number
}

const DEFAULT_CONFIG: RateLimiterConfig = {
  maxPerSecond: 1,
  maxPerMinute: 30,
  queueExcess: true,
  maxQueueSize: 100,
}

export class WhatsAppRateLimiter {
  private config: RateLimiterConfig
  private timestamps: number[] = []
  private queue: QueuedMessage<() => Promise<void>>[] = []
  private processing = false

  constructor(config?: Partial<RateLimiterConfig>) {
    this.config = {
      ...DEFAULT_CONFIG,
      ...config,
      maxPerSecond:
        config?.maxPerSecond ??
        parseInt(process.env.WHATSAPP_RATE_LIMIT_PER_SECOND ?? "1", 10),
      maxPerMinute:
        config?.maxPerMinute ??
        parseInt(process.env.WHATSAPP_RATE_LIMIT_PER_MINUTE ?? "30", 10),
    }
  }

  /**
   * Check if we can send a message right now
   */
  canSend(): boolean {
    this.pruneOldTimestamps()

    const now = Date.now()
    const oneSecondAgo = now - 1000
    const oneMinuteAgo = now - 60000

    const messagesLastSecond = this.timestamps.filter(
      (t) => t > oneSecondAgo
    ).length
    const messagesLastMinute = this.timestamps.filter(
      (t) => t > oneMinuteAgo
    ).length

    return (
      messagesLastSecond < this.config.maxPerSecond &&
      messagesLastMinute < this.config.maxPerMinute
    )
  }

  /**
   * Record a message being sent
   */
  recordSend(): void {
    this.timestamps.push(Date.now())
  }

  /**
   * Get the delay needed before next send (in ms)
   * Returns 0 if we can send immediately
   */
  getDelayMs(): number {
    this.pruneOldTimestamps()

    const now = Date.now()
    const oneSecondAgo = now - 1000
    const oneMinuteAgo = now - 60000

    const messagesLastSecond = this.timestamps.filter(
      (t) => t > oneSecondAgo
    ).length
    const messagesLastMinute = this.timestamps.filter(
      (t) => t > oneMinuteAgo
    ).length

    // Per-second limit exceeded
    if (messagesLastSecond >= this.config.maxPerSecond) {
      const oldestInSecond = this.timestamps.find((t) => t > oneSecondAgo)
      if (oldestInSecond) {
        return oldestInSecond + 1000 - now + 50 // Add 50ms buffer
      }
    }

    // Per-minute limit exceeded
    if (messagesLastMinute >= this.config.maxPerMinute) {
      const oldestInMinute = this.timestamps.find((t) => t > oneMinuteAgo)
      if (oldestInMinute) {
        return oldestInMinute + 60000 - now + 50
      }
    }

    return 0
  }

  /**
   * Wait for rate limit if needed, then execute the action
   */
  async throttle<T>(action: () => Promise<T>): Promise<T> {
    const delay = this.getDelayMs()

    if (delay > 0) {
      await this.sleep(delay)
    }

    this.recordSend()
    return action()
  }

  /**
   * Queue an action to be executed when rate limit allows
   */
  async enqueue<T>(action: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      if (this.queue.length >= this.config.maxQueueSize) {
        reject(new Error("Rate limit queue is full"))
        return
      }

      this.queue.push({
        data: async () => {
          try {
            const result = await action()
            resolve(result)
          } catch (error) {
            reject(error)
          }
        },
        resolve: () => {},
        reject,
        timestamp: Date.now(),
      })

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
    messagesLastSecond: number
    messagesLastMinute: number
    queueSize: number
    canSend: boolean
    delayMs: number
  } {
    this.pruneOldTimestamps()

    const now = Date.now()
    const oneSecondAgo = now - 1000
    const oneMinuteAgo = now - 60000

    return {
      messagesLastSecond: this.timestamps.filter((t) => t > oneSecondAgo)
        .length,
      messagesLastMinute: this.timestamps.filter((t) => t > oneMinuteAgo)
        .length,
      queueSize: this.queue.length,
      canSend: this.canSend(),
      delayMs: this.getDelayMs(),
    }
  }

  /**
   * Clear all timestamps and queue (for testing)
   */
  reset(): void {
    this.timestamps = []
    this.queue = []
    this.processing = false
  }

  private async processQueue(): Promise<void> {
    if (this.processing || this.queue.length === 0) {
      return
    }

    this.processing = true

    while (this.queue.length > 0) {
      const delay = this.getDelayMs()

      if (delay > 0) {
        await this.sleep(delay)
      }

      const item = this.queue.shift()
      if (item) {
        this.recordSend()
        try {
          await item.data()
        } catch (error) {
          console.error("[RateLimiter] Queued action failed:", error)
        }
      }
    }

    this.processing = false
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
