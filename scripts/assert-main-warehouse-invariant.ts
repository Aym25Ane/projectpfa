#!/usr/bin/env tsx

import "dotenv/config"

import { assertMainWarehouseInvariant } from "../src/lib/main-warehouse"

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createPrismaClient } = require("./utils/create-prisma-client")

const db = createPrismaClient()

async function main() {
  const warehouse = await assertMainWarehouseInvariant(db)

  console.log("[assert-main-warehouse-invariant] Main warehouse invariant OK")
  console.table([
    {
      id: warehouse.id,
      name: warehouse.name,
      isActive: warehouse.isActive,
    },
  ])
}

main()
  .catch((error) => {
    console.error("[assert-main-warehouse-invariant] Failed:", error)
    process.exit(1)
  })
  .finally(async () => {
    await db.$disconnect()
  })
