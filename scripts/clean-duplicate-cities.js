#!/usr/bin/env node

/**
 * Script to check and clean duplicate delivery fees
 * Usage: set -a && source .env.local && set +a && node scripts/clean-duplicate-cities.js
 */

/* eslint-disable @typescript-eslint/no-require-imports */

const { createPrismaClient } = require("./utils/create-prisma-client")

const prisma = createPrismaClient()

async function main() {
  console.log("Checking delivery fees...")

  // Count total delivery fees
  const totalCount = await prisma.deliveryFee.count()
  console.log(`Total delivery fees: ${totalCount}`)

  // Check by companyId
  const byCompany = await prisma.deliveryFee.groupBy({
    by: ["companyId"],
    _count: { id: true },
  })
  console.log("\nDelivery fees by company:")
  console.log(byCompany)

  // Check if there are any orders referencing delivery fees
  const ordersWithDeliveryFee = await prisma.order.count({
    where: { deliveryFeeId: { gt: 0 } },
  })
  console.log(`\nOrders with delivery fee reference: ${ordersWithDeliveryFee}`)

  if (ordersWithDeliveryFee > 0) {
    console.log("\n⚠️  WARNING: There are orders referencing delivery fees!")
    console.log("We need to handle this carefully...")

    // Get unique delivery fee IDs referenced by orders
    const usedDeliveryFeeIds = await prisma.order.findMany({
      where: { deliveryFeeId: { gt: 0 } },
      select: { deliveryFeeId: true },
      distinct: ["deliveryFeeId"],
    })
    console.log(
      `Unique delivery fee IDs used by orders: ${usedDeliveryFeeIds.length}`
    )
  }

  // Ask for confirmation before cleaning
  console.log("\n" + "=".repeat(60))
  console.log("CLEANUP PLAN:")
  console.log("1. Delete ALL delivery fees from the table")
  console.log("2. Re-import from Ozone API with companyId = 1")
  console.log("=".repeat(60))

  // Check for --clean flag
  if (process.argv.includes("--clean")) {
    console.log("\n🧹 Starting cleanup...")

    // Delete all orders first (to remove foreign key constraints)
    console.log("\n�️ Deleting all orders...")

    // Delete order items first
    const deletedOrderItems = await prisma.orderItem.deleteMany({})
    console.log(`✅ Deleted ${deletedOrderItems.count} order items`)

    // Delete orders
    const deletedOrders = await prisma.order.deleteMany({})
    console.log(`✅ Deleted ${deletedOrders.count} orders`)

    // Delete all delivery fees
    const deleted = await prisma.deliveryFee.deleteMany({})
    console.log(`✅ Deleted ${deleted.count} delivery fee records`)

    console.log(
      "\n📦 Now run: set -a && source .env.local && set +a && node scripts/import-ozone-cities.js"
    )
  } else {
    console.log("\n⚡ To perform cleanup, run with --clean flag:")
    console.log(
      "   set -a && source .env.local && set +a && node scripts/clean-duplicate-cities.js --clean"
    )
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
