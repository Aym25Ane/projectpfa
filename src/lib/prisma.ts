import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "@prisma/client"
import { Pool } from "pg"

const buildConnectionString = () => {
  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is not set")
  }

  const url = new URL(databaseUrl)

  const applyParam = (key: string, value?: string) => {
    if (!value) return
    url.searchParams.set(key, value)
  }

  // Limit per-process connections in production to avoid exhausting the shared pool
  applyParam(
    "connection_limit",
    process.env.PRISMA_CONNECTION_LIMIT ??
      (process.env.NODE_ENV === "production" ? "2" : undefined)
  )
  applyParam(
    "pool_timeout",
    process.env.PRISMA_POOL_TIMEOUT ??
      (process.env.NODE_ENV === "production" ? "15000" : undefined)
  )

  return url.toString()
}

const createPrismaClient = () => {
  const connectionString = buildConnectionString()

  const pool = new Pool({
    connectionString,
  })

  const adapter = new PrismaPg(pool)

  const prisma = new PrismaClient({
    adapter,
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "info", "warn", "error"]
        : ["error"],
  })

  const closePool = async () => {
    if (!pool.ended) {
      await pool.end()
    }
  }

  process.once("beforeExit", closePool)
  process.once("SIGINT", closePool)
  process.once("SIGTERM", closePool)

  return prisma
}

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient
}

if (!globalForPrisma.prisma) {
  globalForPrisma.prisma = createPrismaClient()
}

export const db = globalForPrisma.prisma
