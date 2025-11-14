import { Redis } from "ioredis"

const clients = new Map<string, Redis>()

export function createRedisClient(label: string): Redis | null {
  const url = process.env.REDIS_URL?.trim()

  if (!url) {
    console.warn(
      `[redis:${label}] REDIS_URL is not configured. Queue features are disabled.`
    )
    return null
  }

  const existing = clients.get(label)

  if (existing) {
    return existing
  }

  const client = new Redis(url, {
    lazyConnect: true,
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  })

  client.on("error", (error: unknown) => {
    console.error(`[redis:${label}]`, error)
  })

  clients.set(label, client)

  return client
}
