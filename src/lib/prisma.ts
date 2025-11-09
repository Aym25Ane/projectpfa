import { PrismaClient } from "@prisma/client"

const createPrismaClient = () => {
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

  return new PrismaClient({
    datasources: {
      db: {
        url: url.toString(),
      },
    },
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "info", "warn", "error"]
        : ["error"],
  })
}

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient
}

if (!globalForPrisma.prisma) {
  globalForPrisma.prisma = createPrismaClient()
}

export const db = globalForPrisma.prisma
