/* eslint-disable @typescript-eslint/no-require-imports */

const { PrismaPg } = require("@prisma/adapter-pg")
const { PrismaClient } = require("@prisma/client")
const { Pool } = require("pg")

const buildConnectionString = () => {
  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is not set")
  }

  const url = new URL(databaseUrl)

  const applyParam = (key, value) => {
    if (!value) return
    url.searchParams.set(key, value)
  }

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
  const pool = new Pool({ connectionString })
  const adapter = new PrismaPg(pool)

  const prisma = new PrismaClient({ adapter })

  // Note: beforeExit hook is not supported in client engine, using process.on instead
  process.on("beforeExit", async () => {
    await pool.end()
  })

  return prisma
}

module.exports = { createPrismaClient }
