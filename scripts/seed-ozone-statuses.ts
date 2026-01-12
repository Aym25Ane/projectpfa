/**
 * Seed Ozone delivery company statuses and mappings
 *
 * This script:
 * 1. Creates or updates the Ozone delivery company
 * 2. Imports all Ozone status codes as DeliveryCompanyStatus
 * 3. Creates DeliveryStatusMapping to map Ozone statuses to our internal statuses
 *
 * Run with: pnpm tsx scripts/seed-ozone-statuses.ts
 */

import type { InternalDeliveryStatus } from "@prisma/client"

import {
  OZONE_STATUSES,
  OZONE_STATUS_MAPPING,
} from "../src/constants/delivery-status"

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createPrismaClient } = require("./utils/create-prisma-client")

const prisma = createPrismaClient()

async function main() {
  console.log("🚀 Starting Ozone status seeding...")

  // 1. Find or create Ozone delivery company
  let ozoneCompany = await prisma.deliveryCompany.findUnique({
    where: { code: "OZONE" },
  })

  if (!ozoneCompany) {
    // Check if there's one with the name "Ozone Express"
    ozoneCompany = await prisma.deliveryCompany.findUnique({
      where: { name: "Ozone Express" },
    })
  }

  if (!ozoneCompany) {
    // Create new company
    ozoneCompany = await prisma.deliveryCompany.create({
      data: {
        name: "Ozone Express",
        code: "OZONE",
        description: "Ozone Express delivery service",
        isActive: true,
      },
    })
    console.log(`✅ Ozone company created: ID ${ozoneCompany.id}`)
  } else {
    // Update existing company
    ozoneCompany = await prisma.deliveryCompany.update({
      where: { id: ozoneCompany.id },
      data: {
        description: "Ozone Express delivery service",
        isActive: true,
      },
    })
    console.log(`✅ Ozone company found and updated: ID ${ozoneCompany.id}`)
  }

  // 2. Create DeliveryCompanyStatus for each Ozone status
  console.log("\n📦 Creating Ozone statuses...")

  let statusCount = 0
  let mappingCount = 0

  for (let i = 0; i < OZONE_STATUSES.length; i++) {
    const ozoneStatus = OZONE_STATUSES[i]

    // Create or update the external status
    const externalStatus = await prisma.deliveryCompanyStatus.upsert({
      where: {
        companyId_code: {
          companyId: ozoneCompany.id,
          code: ozoneStatus.code,
        },
      },
      update: {
        name: ozoneStatus.name,
        description: ozoneStatus.nameFr,
        color: ozoneStatus.color,
        isTerminal: ozoneStatus.isTerminal,
        isSuccess: ozoneStatus.isSuccess,
        isFailure: ozoneStatus.isFailure,
        sortOrder: i + 1,
        isActive: true,
      },
      create: {
        companyId: ozoneCompany.id,
        code: ozoneStatus.code,
        name: ozoneStatus.name,
        description: ozoneStatus.nameFr,
        color: ozoneStatus.color,
        isTerminal: ozoneStatus.isTerminal,
        isSuccess: ozoneStatus.isSuccess,
        isFailure: ozoneStatus.isFailure,
        sortOrder: i + 1,
        isActive: true,
      },
    })

    statusCount++

    // 3. Create status mapping
    const internalStatus = OZONE_STATUS_MAPPING[ozoneStatus.code]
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

    console.log(`  ✓ ${ozoneStatus.code} → ${internalStatus || "NO MAPPING"}`)
  }

  console.log(`\n✅ Created/updated ${statusCount} Ozone statuses`)
  console.log(`✅ Created/updated ${mappingCount} status mappings`)

  // 4. Summary
  console.log("\n📊 Summary:")
  const totalStatuses = await prisma.deliveryCompanyStatus.count({
    where: { companyId: ozoneCompany.id },
  })
  const totalMappings = await prisma.deliveryStatusMapping.count({
    where: {
      externalStatus: {
        companyId: ozoneCompany.id,
      },
    },
  })

  console.log(`  - Total Ozone statuses: ${totalStatuses}`)
  console.log(`  - Total mappings: ${totalMappings}`)
  console.log("\n🎉 Ozone status seeding completed!")
}

main()
  .catch((e) => {
    console.error("❌ Error seeding Ozone statuses:", e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
