#!/usr/bin/env tsx

import "dotenv/config"

import {
  MAIN_WAREHOUSE_DEFAULT_NAME,
  MAIN_WAREHOUSE_SYSTEM_TYPE,
} from "../src/lib/main-warehouse"

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createPrismaClient } = require("./utils/create-prisma-client")

const db = createPrismaClient()

async function main() {
  console.log("[bootstrap-main-warehouse] Starting...")

  const existing = await db.warehouse.findMany({
    where: {
      OR: [
        {
          isSystem: true,
          systemType: MAIN_WAREHOUSE_SYSTEM_TYPE,
        },
        {
          systemType: MAIN_WAREHOUSE_SYSTEM_TYPE,
        },
      ],
    },
    select: {
      id: true,
      name: true,
      isActive: true,
      city: true,
      address: true,
      isSystem: true,
      systemType: true,
      isVisibleToSeller: true,
    },
    orderBy: {
      id: "asc",
    },
  })

  if (existing.length > 1) {
    console.error(
      `[bootstrap-main-warehouse] Invariant violation: found ${existing.length} MAIN system warehouses.`
    )
    console.table(existing)
    process.exit(1)
  }

  if (existing.length === 1) {
    const warehouse = existing[0]
    const updated = await db.warehouse.update({
      where: { id: warehouse.id },
      data: {
        isSystem: true,
        systemType: MAIN_WAREHOUSE_SYSTEM_TYPE,
        isActive: true,
        isVisibleToSeller: false,
      },
      select: {
        id: true,
        name: true,
        city: true,
        address: true,
        isActive: true,
        isVisibleToSeller: true,
        isSystem: true,
        systemType: true,
      },
    })

    console.log("[bootstrap-main-warehouse] Existing main warehouse updated:")
    console.table([updated])
    return
  }

  const created = await db.warehouse.create({
    data: {
      name: MAIN_WAREHOUSE_DEFAULT_NAME,
      address: "System Central Warehouse",
      city: "System",
      isActive: true,
      isVisibleToSeller: false,
      isSystem: true,
      systemType: MAIN_WAREHOUSE_SYSTEM_TYPE,
    },
    select: {
      id: true,
      name: true,
      city: true,
      address: true,
      isActive: true,
      isVisibleToSeller: true,
      isSystem: true,
      systemType: true,
    },
  })

  console.log("[bootstrap-main-warehouse] Main warehouse created:")
  console.table([created])
}

main()
  .catch((error) => {
    console.error("[bootstrap-main-warehouse] Failed:", error)
    process.exit(1)
  })
  .finally(async () => {
    await db.$disconnect()
  })
