/**
 * Seed G-LOG delivery company statuses and mappings
 *
 * This script:
 * 1. Creates or updates the G-LOG delivery company
 * 2. Imports all G-LOG status codes as DeliveryCompanyStatus
 * 3. Creates DeliveryStatusMapping to map G-LOG statuses to our internal statuses
 * 4. Stores the G-LOG API token in the company's apiKeyEncrypted field
 *
 * Run with: pnpm tsx scripts/seed-glog-statuses.ts
 */

import type { InternalDeliveryStatus } from "@prisma/client"

import {
  GLOG_STATUSES,
  GLOG_STATUS_MAPPING,
} from "../src/constants/delivery-status"

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createPrismaClient } = require("./utils/create-prisma-client")

const prisma = createPrismaClient()

async function main() {
  console.log("🚀 Starting G-LOG status seeding...")

  // 1. Find or create G-LOG delivery company
  let glogCompany = await prisma.deliveryCompany.findUnique({
    where: { code: "GLOG" },
  })

  if (!glogCompany) {
    // Check if there's one with the name "G-LOG"
    glogCompany = await prisma.deliveryCompany.findUnique({
      where: { name: "G-LOG" },
    })
  }

  if (!glogCompany) {
    // Create new company (token must be set via dashboard API Settings page)
    glogCompany = await prisma.deliveryCompany.create({
      data: {
        name: "G-LOG",
        code: "GLOG",
        description: "G-LOG delivery service - Moroccan logistics company",
        apiBaseUrl: "https://app.glog.ma/api/client",
        isActive: true,
      },
    })
    console.log(`✅ G-LOG company created: ID ${glogCompany.id}`)
    console.log(
      `   ⚠️ Set the Special Token via dashboard: /dashboards/admin/delivery-companies/${glogCompany.id}/api-settings`
    )
  } else {
    // Update existing company metadata (preserve existing credentials)
    glogCompany = await prisma.deliveryCompany.update({
      where: { id: glogCompany.id },
      data: {
        description: "G-LOG delivery service - Moroccan logistics company",
        apiBaseUrl: "https://app.glog.ma/api/client",
        isActive: true,
      },
    })
    console.log(`✅ G-LOG company found and updated: ID ${glogCompany.id}`)
    console.log(
      `   Existing credentials preserved (manage via dashboard API Settings page)`
    )
  }

  // 2. Create DeliveryCompanyStatus for each G-LOG status
  console.log("\n📦 Creating G-LOG statuses...")

  let statusCount = 0
  let mappingCount = 0

  for (let i = 0; i < GLOG_STATUSES.length; i++) {
    const glogStatus = GLOG_STATUSES[i]

    // Create or update the external status
    const externalStatus = await prisma.deliveryCompanyStatus.upsert({
      where: {
        companyId_code: {
          companyId: glogCompany.id,
          code: glogStatus.code,
        },
      },
      update: {
        name: glogStatus.name,
        description: glogStatus.nameFr,
        color: glogStatus.color,
        isTerminal: glogStatus.isTerminal,
        isSuccess: glogStatus.isSuccess,
        isFailure: glogStatus.isFailure,
        sortOrder: i + 1,
        isActive: true,
      },
      create: {
        companyId: glogCompany.id,
        code: glogStatus.code,
        name: glogStatus.name,
        description: glogStatus.nameFr,
        color: glogStatus.color,
        isTerminal: glogStatus.isTerminal,
        isSuccess: glogStatus.isSuccess,
        isFailure: glogStatus.isFailure,
        sortOrder: i + 1,
        isActive: true,
      },
    })

    statusCount++

    // 3. Create status mapping
    const internalStatus = GLOG_STATUS_MAPPING[glogStatus.code]
    if (internalStatus) {
      await prisma.deliveryStatusMapping.upsert({
        where: {
          externalStatusId: externalStatus.id,
        },
        update: {
          internalStatus: internalStatus as InternalDeliveryStatus,
        },
        create: {
          externalStatusId: externalStatus.id,
          internalStatus: internalStatus as InternalDeliveryStatus,
        },
      })
      mappingCount++
    }

    console.log(`  ✓ ${glogStatus.code} → ${internalStatus || "NO MAPPING"}`)
  }

  console.log(`\n✅ Created/updated ${statusCount} G-LOG statuses`)
  console.log(`✅ Created/updated ${mappingCount} status mappings`)

  // 4. Summary
  console.log("\n📊 Summary:")
  const totalStatuses = await prisma.deliveryCompanyStatus.count({
    where: { companyId: glogCompany.id },
  })
  const totalMappings = await prisma.deliveryStatusMapping.count({
    where: {
      externalStatus: {
        companyId: glogCompany.id,
      },
    },
  })

  console.log(`  - G-LOG Company ID: ${glogCompany.id}`)
  console.log(`  - Total G-LOG statuses: ${totalStatuses}`)
  console.log(`  - Total mappings: ${totalMappings}`)
  console.log(`  - Webhook URL: /api/webhooks/delivery/GLOG`)
  console.log("\n🎉 G-LOG status seeding completed!")
}

main()
  .catch((e) => {
    console.error("❌ Error seeding G-LOG statuses:", e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
