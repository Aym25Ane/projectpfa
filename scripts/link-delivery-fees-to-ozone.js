#!/usr/bin/env node

/**
 * Script to link delivery fees to Ozone company
 * Usage: set -a && source .env.local && set +a && node scripts/link-delivery-fees-to-ozone.js
 */

/* eslint-disable @typescript-eslint/no-require-imports */

const { createPrismaClient } = require("./utils/create-prisma-client")

const prisma = createPrismaClient()

async function main() {
  console.log("Checking delivery fees...\n")

  // Check current state
  const byCompany = await prisma.deliveryFee.groupBy({
    by: ["companyId"],
    _count: { id: true },
  })
  console.log("Delivery fees by company:", byCompany)

  // Get or create Ozone company
  let ozone = await prisma.deliveryCompany.findFirst({ where: { code: "OZN" } })

  if (!ozone) {
    console.log("\n📦 Creating Ozone Express delivery company...")
    ozone = await prisma.deliveryCompany.create({
      data: {
        name: "Ozone Express",
        code: "OZN",
        description: "Ozone Express delivery service",
        website: "https://ozonexpress.ma",
        apiBaseUrl: "https://api.ozonexpress.ma",
        isActive: true,
      },
    })
    console.log("✅ Created Ozone Express company:", ozone)
  } else {
    console.log("\nOzone company already exists:", ozone)
  }

  if (ozone) {
    // Update all delivery fees to link to Ozone
    const updated = await prisma.deliveryFee.updateMany({
      where: { companyId: null },
      data: { companyId: ozone.id },
    })
    console.log(
      `\n✅ Updated ${updated.count} delivery fees with companyId = ${ozone.id}`
    )
  }

  // Verify
  const finalByCompany = await prisma.deliveryFee.groupBy({
    by: ["companyId"],
    _count: { id: true },
  })
  console.log("\nFinal delivery fees by company:", finalByCompany)

  // Count total
  const total = await prisma.deliveryFee.count()
  console.log("\nTotal delivery fees:", total)
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
