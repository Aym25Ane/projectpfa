/* eslint-disable @typescript-eslint/no-require-imports */

/**
 * Deactivate all CityWarehousePricingOverride rows for warehouse "zouagha" (id: 7)
 * scoped to delivery company 2 canonical cities.
 *
 * This replaces the old DeliveryFeeWarehouse cleanup now that local-fee linkage
 * is city-policy-owned.
 *
 * Usage:
 *   DRY_RUN=1 node scripts/remove-zouagha-city-links.js
 *   node scripts/remove-zouagha-city-links.js
 */

require("dotenv").config()
const { createPrismaClient } = require("./utils/create-prisma-client")

const WAREHOUSE_ID = 7
const COMPANY_ID = 2

async function main() {
  const db = createPrismaClient()
  const isDryRun = process.env.DRY_RUN === "1"

  console.log(
    isDryRun
      ? "🔍 DRY RUN MODE — no changes will be made\n"
      : "⚡ LIVE MODE — will deactivate pricing override rows\n"
  )

  const warehouse = await db.warehouse.findUnique({
    where: { id: WAREHOUSE_ID },
    select: { id: true, name: true, city: true, deliveryCompanyId: true },
  })

  console.log("=== Warehouse ===")
  console.log(JSON.stringify(warehouse, null, 2))

  if (!warehouse || warehouse.deliveryCompanyId !== COMPANY_ID) {
    console.error(
      `❌ Warehouse ${WAREHOUSE_ID} is not linked to company ${COMPANY_ID}. Aborting.`
    )
    process.exit(1)
  }

  const companyCityIds = await db.deliveryCompanyCity.findMany({
    where: {
      companyId: COMPANY_ID,
      isActive: true,
    },
    select: { cityId: true },
  })

  const cityIdSet = new Set(companyCityIds.map((row) => row.cityId))

  const overrides = await db.cityWarehousePricingOverride.findMany({
    where: {
      warehouseId: WAREHOUSE_ID,
      cityId: { in: Array.from(cityIdSet) },
    },
    include: {
      city: { select: { name: true } },
    },
    orderBy: { id: "asc" },
  })

  console.log(
    `\n=== Found ${overrides.length} city-warehouse pricing overrides to deactivate ===`
  )
  const activeCount = overrides.filter((row) => row.isActive).length
  const inactiveCount = overrides.length - activeCount
  console.log(`  Active:   ${activeCount}`)
  console.log(`  Inactive: ${inactiveCount}`)

  console.log("\n=== Rows to update ===")
  overrides.forEach((row) => {
    console.log(
      `  id: ${row.id} | cityId: ${row.cityId} (${row.city?.name ?? "unknown"}) | overrideLocalFee: ${row.overrideLocalFee ?? "null"} | isActive: ${row.isActive}`
    )
  })

  if (isDryRun) {
    console.log("\n✅ DRY RUN complete. No changes made.")
    process.exit(0)
  }

  const result = await db.cityWarehousePricingOverride.updateMany({
    where: {
      id: { in: overrides.map((row) => row.id) },
    },
    data: { isActive: false },
  })

  console.log(
    `\n✅ Deactivated ${result.count} CityWarehousePricingOverride rows.`
  )

  const remainingActive = await db.cityWarehousePricingOverride.count({
    where: {
      warehouseId: WAREHOUSE_ID,
      cityId: { in: Array.from(cityIdSet) },
      isActive: true,
    },
  })

  console.log(
    `\n=== Remaining active overrides for warehouse ${WAREHOUSE_ID} + company ${COMPANY_ID}: ${remainingActive} ===`
  )

  process.exit(0)
}

main().catch((e) => {
  console.error("❌ Error:", e)
  process.exit(1)
})
