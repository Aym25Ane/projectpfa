#!/usr/bin/env tsx

import "dotenv/config"

import type { StockParityRow } from "../src/lib/main-stock-parity"

import { compareMainAndWarehouseStockParity } from "../src/lib/main-stock-parity"
import { getMainWarehouse } from "../src/lib/main-warehouse"

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createPrismaClient } = require("./utils/create-prisma-client")

const db = createPrismaClient()

async function main() {
  console.log("[verify-main-stock-parity] Starting parity verification")

  const mainWarehouse = await getMainWarehouse(db)

  const [mainStocksRaw, mainWarehouseStocksRaw] = await Promise.all([
    db.mainStock.findMany({
      select: {
        productVariantAssignmentId: true,
        quantity: true,
        reservedQuantity: true,
      },
    }),
    db.warehouseStock.findMany({
      where: {
        warehouseId: mainWarehouse.id,
      },
      select: {
        productVariantAssignmentId: true,
        quantity: true,
        reservedQuantity: true,
      },
    }),
  ])

  const mainStocks = mainStocksRaw as StockParityRow[]
  const mainWarehouseStocks = mainWarehouseStocksRaw as StockParityRow[]

  const { mismatches, mainTotals, warehouseTotals } =
    compareMainAndWarehouseStockParity(mainStocks, mainWarehouseStocks)

  console.log("[verify-main-stock-parity] Summary")
  console.table([
    {
      source: "MainStock",
      rows: mainStocks.length,
      quantity: mainTotals.quantity,
      reserved: mainTotals.reserved,
    },
    {
      source: "WarehouseStock(mainWarehouse)",
      rows: mainWarehouseStocks.length,
      quantity: warehouseTotals.quantity,
      reserved: warehouseTotals.reserved,
    },
  ])

  if (mismatches.length > 0) {
    console.error(
      `[verify-main-stock-parity] Found ${mismatches.length} mismatches`
    )
    console.table(mismatches.slice(0, 100))
    process.exit(1)
  }

  console.log("[verify-main-stock-parity] Parity check passed")
}

main()
  .catch((error) => {
    console.error("[verify-main-stock-parity] Failed:", error)
    process.exit(1)
  })
  .finally(async () => {
    await db.$disconnect()
  })
