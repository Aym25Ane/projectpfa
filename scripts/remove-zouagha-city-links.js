/* eslint-disable @typescript-eslint/no-require-imports */

/**
 * Remove all DeliveryFeeWarehouse junction rows linking warehouse "zouagha" (id: 7)
 * to delivery company 2 cities.
 *
 * This ONLY deletes the many-to-many junction rows — it does NOT touch:
 *   - Warehouse.deliveryCompanyId  (warehouse stays assigned to company 2)
 *   - DeliveryFee rows themselves  (cities remain in the company)
 *   - Any other warehouse links
 *
 * After removal, all cities default to "visible" for warehouse 7 (backward-compat
 * fallback in order creation logic). The local delivery fee will no longer be
 * triggered by these links.
 *
 * Usage:
 *   DRY_RUN=1 node scripts/remove-zouagha-city-links.js   # preview only
 *   node scripts/remove-zouagha-city-links.js               # execute deletion
 */

require("dotenv").config()
const { createPrismaClient } = require("./utils/create-prisma-client")

const WAREHOUSE_ID = 7 // zouagha warehouse linked to company 2
const COMPANY_ID = 2

async function main() {
  const db = createPrismaClient()
  const isDryRun = process.env.DRY_RUN === "1"

  console.log(
    isDryRun
      ? "🔍 DRY RUN MODE — no changes will be made\n"
      : "⚡ LIVE MODE — will delete junction rows\n"
  )

  // 1. Verify the warehouse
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

  // 2. Find all junction rows to delete
  const junctionRows = await db.deliveryFeeWarehouse.findMany({
    where: {
      warehouseId: WAREHOUSE_ID,
      deliveryFee: { companyId: COMPANY_ID },
    },
    include: {
      deliveryFee: { select: { id: true, city: true, deliveryType: true } },
    },
    orderBy: { id: "asc" },
  })

  console.log(`\n=== Found ${junctionRows.length} junction rows to remove ===`)
  const visibleCount = junctionRows.filter((j) => j.isVisible).length
  const hiddenCount = junctionRows.filter((j) => !j.isVisible).length
  console.log(`  Visible: ${visibleCount}`)
  console.log(`  Hidden:  ${hiddenCount}`)

  // 3. Log backup (junction row IDs + details) for safety
  console.log("\n=== Backup of rows to delete ===")
  junctionRows.forEach((j) => {
    console.log(
      `  id: ${j.id} | deliveryFeeId: ${j.deliveryFeeId} | city: ${j.deliveryFee.city} | type: ${j.deliveryFee.deliveryType} | isVisible: ${j.isVisible}`
    )
  })

  if (isDryRun) {
    console.log("\n✅ DRY RUN complete. No changes made.")
    console.log("   Run without DRY_RUN=1 to execute deletion.")
    process.exit(0)
  }

  // 4. Delete the junction rows
  const junctionIds = junctionRows.map((j) => j.id)
  const result = await db.deliveryFeeWarehouse.deleteMany({
    where: { id: { in: junctionIds } },
  })
  console.log(
    `\n✅ Deleted ${result.count} DeliveryFeeWarehouse junction rows.`
  )

  // 5. Verify warehouse-company relationship is still intact
  const warehouseAfter = await db.warehouse.findUnique({
    where: { id: WAREHOUSE_ID },
    select: { id: true, name: true, deliveryCompanyId: true },
  })
  console.log("\n=== Post-deletion warehouse check ===")
  console.log(JSON.stringify(warehouseAfter, null, 2))

  if (warehouseAfter.deliveryCompanyId === COMPANY_ID) {
    console.log(
      "✅ Warehouse is still assigned to delivery company",
      COMPANY_ID
    )
  } else {
    console.error(
      "❌ WARNING: Warehouse deliveryCompanyId changed! This should NOT happen."
    )
  }

  // 6. Verify remaining junction rows
  const remaining = await db.deliveryFeeWarehouse.count({
    where: {
      warehouseId: WAREHOUSE_ID,
      deliveryFee: { companyId: COMPANY_ID },
    },
  })
  console.log(
    `\n=== Remaining junction rows for warehouse ${WAREHOUSE_ID} + company ${COMPANY_ID}: ${remaining} ===`
  )

  process.exit(0)
}

main().catch((e) => {
  console.error("❌ Error:", e)
  process.exit(1)
})
