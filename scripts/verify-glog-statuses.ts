#!/usr/bin/env tsx
import {
  GLOG_STATUSES,
  GLOG_STATUS_MAPPING,
  resolveGlogStatus,
} from "../src/constants/delivery-status"
import { getStatuses, parseGlogCredentials } from "../src/lib/glog-api/client"

export {}
/**
 * Fetch live G-LOG statuses from their API and compare with our DB + hardcoded mapping.
 *
 * Run: pnpm tsx -r dotenv/config scripts/verify-glog-statuses.ts
 */

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createPrismaClient } = require("./utils/create-prisma-client")

const prisma = createPrismaClient()

async function main() {
  console.log("🔍 Verifying G-LOG status configuration...\n")

  // 1. Get G-LOG company from DB
  const company = await prisma.deliveryCompany.findUnique({
    where: { code: "GLOG" },
    select: {
      id: true,
      name: true,
      apiKeyEncrypted: true,
    },
  })

  if (!company) {
    console.error("❌ G-LOG company not found in database")
    return
  }

  console.log(`✅ G-LOG company found: ID ${company.id}`)

  // 2. Parse credentials
  const credentials = parseGlogCredentials(company.apiKeyEncrypted)
  if (!credentials) {
    console.error("❌ Could not parse G-LOG credentials from DB")
    return
  }

  // 3. Fetch live statuses from G-LOG API
  console.log("\n📡 Fetching live statuses from G-LOG API...")
  const apiResult = await getStatuses(credentials)

  if (!apiResult.success) {
    console.error(`❌ Failed to fetch G-LOG statuses: ${apiResult.error}`)
    return
  }

  const liveStatuses = apiResult.data
  console.log(`✅ Got ${liveStatuses.length} statuses from G-LOG API:\n`)

  for (const s of liveStatuses) {
    const resolved = resolveGlogStatus(s.title)
    const inDb = await prisma.deliveryCompanyStatus.findFirst({
      where: { companyId: company.id, code: s.title },
      include: { statusMapping: true },
    })

    const dbStatus = inDb
      ? `DB ✅ (mapped → ${inDb.statusMapping?.internalStatus ?? "NO MAPPING"})`
      : "DB ❌ NOT IN DB"

    const resolverStatus = resolved
      ? `Resolver ✅ → ${resolved}`
      : "Resolver ❌ UNRESOLVED"

    console.log(
      `  [ID: ${String(s.id).padStart(2)}] "${s.title}" | ${dbStatus} | ${resolverStatus}`
    )
  }

  // 4. Check DB statuses that are NOT in the live API
  console.log("\n\n📦 DB statuses for G-LOG company:")
  const dbStatuses = await prisma.deliveryCompanyStatus.findMany({
    where: { companyId: company.id, isActive: true },
    include: { statusMapping: true },
    orderBy: { sortOrder: "asc" },
  })

  for (const dbs of dbStatuses) {
    const inApi = liveStatuses.find((ls) => ls.title === dbs.code)
    const apiMatch = inApi
      ? `API ✅ (ID: ${inApi.id})`
      : "API ❌ not in live API"
    const mapping = dbs.statusMapping
      ? `→ ${dbs.statusMapping.internalStatus}`
      : "NO MAPPING ⚠️"

    console.log(`  "${dbs.code}" | ${mapping} | ${apiMatch}`)
  }

  // 5. Check hardcoded GLOG_STATUSES that don't resolve
  console.log("\n\n🧪 Hardcoded GLOG_STATUSES resolver check:")
  let unresolvedCount = 0
  for (const s of GLOG_STATUSES) {
    const resolved = resolveGlogStatus(s.code)
    if (!resolved) {
      console.log(`  ❌ "${s.code}" — NOT resolvable`)
      unresolvedCount++
    }
  }
  if (unresolvedCount === 0) {
    console.log(`  ✅ All ${GLOG_STATUSES.length} hardcoded statuses resolve`)
  }

  // 6. Summary
  console.log("\n\n📊 Summary:")
  console.log(`  Live API statuses: ${liveStatuses.length}`)
  console.log(`  DB statuses: ${dbStatuses.length}`)
  console.log(`  Hardcoded statuses: ${GLOG_STATUSES.length}`)
  console.log(`  Mapping entries: ${Object.keys(GLOG_STATUS_MAPPING).length}`)

  const missingFromDb = liveStatuses.filter(
    (ls) => !dbStatuses.find((dbs: { code: string }) => dbs.code === ls.title)
  )
  if (missingFromDb.length > 0) {
    console.log(`\n  ⚠️ ${missingFromDb.length} API statuses MISSING from DB:`)
    for (const m of missingFromDb) {
      console.log(`    - "${m.title}" (ID: ${m.id})`)
    }
  } else {
    console.log(`  ✅ All API statuses exist in DB`)
  }
}

main()
  .catch((e) => {
    console.error("❌ Error:", e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
