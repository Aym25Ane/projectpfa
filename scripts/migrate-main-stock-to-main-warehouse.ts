#!/usr/bin/env tsx

import "dotenv/config"

import { getMainWarehouse } from "../src/lib/main-warehouse"

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createPrismaClient } = require("./utils/create-prisma-client")

const db = createPrismaClient()

type StockRow = {
  productVariantAssignmentId: number
  quantity: number
  reservedQuantity: number
}

const BATCH_SIZE = 200

async function main() {
  console.log(
    "[migrate-main-stock] Starting MainStock -> MainWarehouse migration"
  )

  const mainWarehouse = await getMainWarehouse(db)
  if (!mainWarehouse.isActive) {
    throw new Error("Main warehouse exists but is not active")
  }

  console.log(
    `[migrate-main-stock] Using main warehouse #${mainWarehouse.id} (${mainWarehouse.name})`
  )

  const mainStocks = (await db.mainStock.findMany({
    select: {
      productVariantAssignmentId: true,
      quantity: true,
      reservedQuantity: true,
    },
  })) as StockRow[]

  console.log(`[migrate-main-stock] Found ${mainStocks.length} main stock rows`)

  if (mainStocks.length === 0) {
    console.log("[migrate-main-stock] No rows to migrate")
    return
  }

  let created = 0
  let updated = 0

  for (let i = 0; i < mainStocks.length; i += BATCH_SIZE) {
    const batch = mainStocks.slice(i, i + BATCH_SIZE)

    const existingRows = (await db.warehouseStock.findMany({
      where: {
        warehouseId: mainWarehouse.id,
        productVariantAssignmentId: {
          in: batch.map((row) => row.productVariantAssignmentId),
        },
      },
      select: {
        productVariantAssignmentId: true,
      },
    })) as Array<{ productVariantAssignmentId: number }>

    const existingSet = new Set(
      existingRows.map((row) => row.productVariantAssignmentId)
    )

    for (const row of batch) {
      await db.warehouseStock.upsert({
        where: {
          warehouseId_productVariantAssignmentId: {
            warehouseId: mainWarehouse.id,
            productVariantAssignmentId: row.productVariantAssignmentId,
          },
        },
        update: {
          quantity: row.quantity,
          reservedQuantity: row.reservedQuantity,
        },
        create: {
          warehouseId: mainWarehouse.id,
          productVariantAssignmentId: row.productVariantAssignmentId,
          quantity: row.quantity,
          reservedQuantity: row.reservedQuantity,
        },
      })

      if (existingSet.has(row.productVariantAssignmentId)) {
        updated += 1
      } else {
        created += 1
      }
    }

    console.log(
      `[migrate-main-stock] Processed ${Math.min(i + BATCH_SIZE, mainStocks.length)}/${mainStocks.length}`
    )
  }

  console.log("[migrate-main-stock] Migration complete")
  console.log(
    `[migrate-main-stock] Created: ${created}, Updated: ${updated}, Total: ${created + updated}`
  )
}

main()
  .catch((error) => {
    console.error("[migrate-main-stock] Failed:", error)
    process.exit(1)
  })
  .finally(async () => {
    await db.$disconnect()
  })
