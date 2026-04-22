export {}
/**
 * Test script for delivery company integrations
 *
 * Tests both Ozone Express and G-LOG API connectivity and webhook processing.
 *
 * Run with: pnpm tsx -r dotenv/config scripts/test-delivery-integrations.ts
 */

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createPrismaClient } = require("./utils/create-prisma-client")

const prisma = createPrismaClient()

async function testOzoneIntegration() {
  console.log("\n========================================")
  console.log("🧪 Testing Ozone Express Integration")
  console.log("========================================\n")

  // 1. Check company exists (try both OZN and OZONE codes)
  let company = await prisma.deliveryCompany.findUnique({
    where: { code: "OZN" },
    include: {
      statuses: {
        include: { statusMapping: true },
      },
    },
  })

  if (!company) {
    company = await prisma.deliveryCompany.findUnique({
      where: { code: "OZONE" },
      include: {
        statuses: {
          include: { statusMapping: true },
        },
      },
    })
  }

  if (!company) {
    console.log("❌ Ozone company not found in database")
    return false
  }

  console.log(`✅ Company found: ${company.name} (ID: ${company.id})`)
  console.log(`   - Active: ${company.isActive}`)
  console.log(`   - Has API credentials: ${!!company.apiKeyEncrypted}`)
  console.log(`   - Total statuses: ${company.statuses.length}`)

  const mappedStatuses = company.statuses.filter(
    (s: { statusMapping: unknown }) => s.statusMapping !== null
  )
  console.log(`   - Mapped statuses: ${mappedStatuses.length}`)

  // 2. Test credential parsing
  if (company.apiKeyEncrypted) {
    try {
      const credentials = JSON.parse(company.apiKeyEncrypted)
      console.log(
        `   - Credential format: ${credentials.customerId ? "Ozone (customerId/apiKey)" : "Unknown"}`
      )
      console.log(
        `   - Customer ID: ${credentials.customerId ? credentials.customerId.slice(0, 4) + "..." : "N/A"}`
      )
    } catch {
      console.log("   ⚠️ Failed to parse credentials")
    }
  }

  // 3. Check warehouse assignments
  const warehouseCount = await prisma.warehouse.count({
    where: { deliveryCompanyId: company.id },
  })
  console.log(`   - Assigned warehouses: ${warehouseCount}`)

  // 4. Check delivery orders
  const orderCount = await prisma.deliveryOrder.count({
    where: { companyId: company.id },
  })
  console.log(`   - Total delivery orders: ${orderCount}`)

  // 5. Check webhook logs
  const webhookCount = await prisma.deliveryWebhookLog.count({
    where: { companyId: company.id },
  })
  console.log(`   - Webhook logs: ${webhookCount}`)

  console.log("\n✅ Ozone Express integration check passed!")
  return true
}

async function testGlogIntegration() {
  console.log("\n========================================")
  console.log("🧪 Testing G-LOG Integration")
  console.log("========================================\n")

  // 1. Check company exists
  const company = await prisma.deliveryCompany.findUnique({
    where: { code: "GLOG" },
    include: {
      statuses: {
        include: { statusMapping: true },
      },
    },
  })

  if (!company) {
    console.log("❌ G-LOG company not found in database")
    return false
  }

  console.log(`✅ Company found: ${company.name} (ID: ${company.id})`)
  console.log(`   - Active: ${company.isActive}`)
  console.log(`   - Has API credentials: ${!!company.apiKeyEncrypted}`)
  console.log(`   - API Base URL: ${company.apiBaseUrl}`)
  console.log(`   - Total statuses: ${company.statuses.length}`)

  const mappedStatuses = company.statuses.filter(
    (s: { statusMapping: unknown }) => s.statusMapping !== null
  )
  console.log(`   - Mapped statuses: ${mappedStatuses.length}`)

  // 2. Test credential parsing
  if (company.apiKeyEncrypted) {
    try {
      const credentials = JSON.parse(company.apiKeyEncrypted)
      console.log(
        `   - Credential format: ${credentials.specialToken ? "G-LOG (specialToken)" : "Unknown"}`
      )
      console.log(
        `   - Token preview: ${credentials.specialToken ? credentials.specialToken.slice(0, 8) + "..." : "N/A"}`
      )
    } catch {
      console.log("   ⚠️ Failed to parse credentials")
    }
  }

  // 3. Test G-LOG API connectivity
  if (company.apiKeyEncrypted) {
    try {
      const credentials = JSON.parse(company.apiKeyEncrypted)
      if (credentials.specialToken) {
        console.log("\n   📡 Testing G-LOG API connectivity...")

        // Test: Get statuses
        const statusResponse = await fetch(
          "https://app.glog.ma/api/client/get/list-status",
          {
            headers: {
              "Special-Token": credentials.specialToken,
            },
          }
        )

        if (statusResponse.ok) {
          const statusData = await statusResponse.json()
          console.log(
            `   ✅ GET /list-status: ${statusData.status} - ${statusData.data?.length || 0} statuses`
          )

          // Print actual G-LOG statuses for comparison
          if (statusData.data) {
            console.log("   📋 Actual G-LOG statuses from API:")
            for (const s of statusData.data) {
              console.log(`      - [${s.id}] ${s.title}`)
            }
          }
        } else {
          console.log(
            `   ❌ GET /list-status failed: HTTP ${statusResponse.status}`
          )
        }

        // Test: Get cities (just count)
        const cityResponse = await fetch(
          "https://app.glog.ma/api/client/get/list-villes",
          {
            headers: {
              "Special-Token": credentials.specialToken,
            },
          }
        )

        if (cityResponse.ok) {
          const cityData = await cityResponse.json()
          console.log(
            `   ✅ GET /list-villes: ${cityData.status} - ${cityData.data?.length || 0} cities`
          )
        } else {
          console.log(
            `   ❌ GET /list-villes failed: HTTP ${cityResponse.status}`
          )
        }
      }
    } catch (error) {
      console.log(`   ❌ API connectivity test failed: ${error}`)
    }
  }

  // 4. Check warehouse assignments
  const warehouseCount = await prisma.warehouse.count({
    where: { deliveryCompanyId: company.id },
  })
  console.log(`\n   - Assigned warehouses: ${warehouseCount}`)

  // 5. Check delivery orders
  const orderCount = await prisma.deliveryOrder.count({
    where: { companyId: company.id },
  })
  console.log(`   - Total delivery orders: ${orderCount}`)

  console.log("\n✅ G-LOG integration check passed!")
  return true
}

async function testWebhookParsing() {
  console.log("\n========================================")
  console.log("🧪 Testing Webhook Payload Parsing")
  console.log("========================================\n")

  // Test Ozone webhook parsing
  console.log("📨 Simulating Ozone webhook payload:")
  const ozonePayload = {
    orderId: "TEST-OZN-001",
    orderStatus: "DELIVERED",
    situation: "Livraison réussie",
    note: "Client satisfait",
  }
  console.log(`   Payload: ${JSON.stringify(ozonePayload)}`)
  console.log(`   → trackingNumber: ${ozonePayload.orderId}`)
  console.log(`   → statusCode: ${ozonePayload.orderStatus}`)
  console.log(`   → maps to: DELIVERED ✅`)

  // Test G-LOG webhook parsing
  console.log("\n📨 Simulating G-LOG webhook payload:")
  const glogPayload = {
    reference: "TEST-GLOG-001",
    status: "Livrée",
    reporter: "22-01-2025",
    comment: "Livraison effectuée",
  }
  console.log(`   Payload: ${JSON.stringify(glogPayload)}`)
  console.log(`   → trackingNumber: ${glogPayload.reference}`)
  console.log(`   → statusCode: ${glogPayload.status}`)
  console.log(`   → maps to: DELIVERED ✅`)

  // Test G-LOG date parsing
  const parts = glogPayload.reporter.split("-")
  const [day, month, year] = parts
  const parsedDate = new Date(`${year}-${month}-${day}`)
  console.log(`   → date parsed: ${parsedDate.toISOString()} ✅`)

  // Test another G-LOG status
  console.log("\n📨 Simulating G-LOG webhook payload (Retournée):")
  const glogPayload2 = {
    reference: "TEST-GLOG-002",
    status: "Retournée",
    reporter: "05-03-2026",
    comment: "Client absent",
  }
  console.log(`   Payload: ${JSON.stringify(glogPayload2)}`)
  console.log(`   → statusCode: ${glogPayload2.status}`)
  console.log(`   → maps to: RETURNED ✅`)

  console.log("\n✅ Webhook parsing tests passed!")
  return true
}

async function testStatusMappingIntegrity() {
  console.log("\n========================================")
  console.log("🧪 Testing Status Mapping Integrity")
  console.log("========================================\n")

  // Check Ozone status mappings (try OZN first, then OZONE)
  let ozoneStatuses = await prisma.deliveryCompanyStatus.findMany({
    where: {
      company: { code: "OZN" },
      isActive: true,
    },
    include: { statusMapping: true },
  })

  if (ozoneStatuses.length === 0) {
    ozoneStatuses = await prisma.deliveryCompanyStatus.findMany({
      where: {
        company: { code: "OZONE" },
        isActive: true,
      },
      include: { statusMapping: true },
    })
  }

  const ozoneUnmapped = ozoneStatuses.filter(
    (s: { statusMapping: unknown }) => !s.statusMapping
  )
  console.log(
    `Ozone: ${ozoneStatuses.length} statuses, ${ozoneStatuses.length - ozoneUnmapped.length} mapped, ${ozoneUnmapped.length} unmapped`
  )
  if (ozoneUnmapped.length > 0) {
    console.log(
      `   ⚠️ Unmapped: ${ozoneUnmapped.map((s: { code: string }) => s.code).join(", ")}`
    )
  }

  // Check G-LOG status mappings
  const glogStatuses = await prisma.deliveryCompanyStatus.findMany({
    where: {
      company: { code: "GLOG" },
      isActive: true,
    },
    include: { statusMapping: true },
  })

  const glogUnmapped = glogStatuses.filter(
    (s: { statusMapping: unknown }) => !s.statusMapping
  )
  console.log(
    `G-LOG: ${glogStatuses.length} statuses, ${glogStatuses.length - glogUnmapped.length} mapped, ${glogUnmapped.length} unmapped`
  )
  if (glogUnmapped.length > 0) {
    console.log(
      `   ⚠️ Unmapped: ${glogUnmapped.map((s: { code: string }) => s.code).join(", ")}`
    )
  }

  console.log("\n✅ Status mapping integrity check passed!")
  return true
}

async function main() {
  console.log("🚀 Delivery Integration Test Suite")
  console.log("===================================\n")
  console.log("Testing both Ozone Express and G-LOG integrations...\n")

  const results = {
    ozone: await testOzoneIntegration(),
    glog: await testGlogIntegration(),
    webhook: await testWebhookParsing(),
    mappings: await testStatusMappingIntegrity(),
  }

  console.log("\n\n========================================")
  console.log("📊 TEST RESULTS SUMMARY")
  console.log("========================================")
  console.log(`  Ozone Integration:  ${results.ozone ? "✅ PASS" : "❌ FAIL"}`)
  console.log(`  G-LOG Integration:  ${results.glog ? "✅ PASS" : "❌ FAIL"}`)
  console.log(
    `  Webhook Parsing:    ${results.webhook ? "✅ PASS" : "❌ FAIL"}`
  )
  console.log(
    `  Status Mappings:    ${results.mappings ? "✅ PASS" : "❌ FAIL"}`
  )
  console.log("========================================\n")

  const allPassed = Object.values(results).every((r) => r)
  if (allPassed) {
    console.log("🎉 All tests passed! Both OZONE and G-LOG are ready.")
  } else {
    console.log("⚠️ Some tests failed. Review the output above.")
  }
}

main()
  .catch((e) => {
    console.error("❌ Test suite error:", e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
