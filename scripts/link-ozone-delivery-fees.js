#!/usr/bin/env node

/**
 * Script to link existing Ozone delivery fees to the Ozone Express delivery company
 *
 * This script will:
 * 1. Find the Ozone Express delivery company
 * 2. Link all delivery fees with reference starting with 'OZN-' to this company
 *
 * Usage: set -a && source .env.local && set +a && node scripts/link-ozone-delivery-fees.js
 */

/* eslint-disable @typescript-eslint/no-require-imports */

const { createPrismaClient } = require("./utils/create-prisma-client")

const prisma = createPrismaClient()

async function main() {
  console.log("🚀 Linking Ozone Delivery Fees to Delivery Company")
  console.log("=================================================\n")

  try {
    // Find the Ozone Express delivery company
    const ozoneCompany = await prisma.deliveryCompany.findFirst({
      where: { code: "OZONE" },
    })

    if (!ozoneCompany) {
      console.error("❌ Ozone Express delivery company not found!")
      console.log("Please create the Ozone Express delivery company first.")
      process.exit(1)
    }

    console.log(`✅ Found Ozone Express company (ID: ${ozoneCompany.id})`)

    // Count existing Ozone delivery fees (imported with OZN- prefix from import-ozone-cities.js)
    const ozoneFeesCount = await prisma.deliveryFee.count({
      where: {
        reference: { startsWith: "OZN-" },
      },
    })

    console.log(
      `📊 Found ${ozoneFeesCount} delivery fees with 'OZN-' reference\n`
    )

    if (ozoneFeesCount === 0) {
      console.log("No Ozone delivery fees found.")
      console.log(
        "Run 'node scripts/import-ozone-cities.js' first to import cities from Ozone API."
      )
      return
    }

    // Count how many are already linked
    const alreadyLinked = await prisma.deliveryFee.count({
      where: {
        reference: { startsWith: "OZN-" },
        companyId: ozoneCompany.id,
      },
    })

    console.log(`📌 Already linked: ${alreadyLinked}`)
    console.log(`🔗 To be linked: ${ozoneFeesCount - alreadyLinked}\n`)

    if (ozoneFeesCount === alreadyLinked) {
      console.log("All Ozone delivery fees are already linked!")
      return
    }

    // Update all Ozone delivery fees to link to the company
    const result = await prisma.deliveryFee.updateMany({
      where: {
        reference: { startsWith: "OZN-" },
        companyId: null, // Only update unlinked ones
      },
      data: {
        companyId: ozoneCompany.id,
      },
    })

    console.log(
      `✅ Successfully linked ${result.count} delivery fees to Ozone Express`
    )

    // Show summary
    const totalLinked = await prisma.deliveryFee.count({
      where: { companyId: ozoneCompany.id },
    })

    console.log(`\n📊 Summary:`)
    console.log(
      `   Total delivery fees linked to Ozone Express: ${totalLinked}`
    )

    console.log("\n✨ Done!")
  } catch (error) {
    console.error("❌ Error:", error.message)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

main()
