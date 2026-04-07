#!/usr/bin/env tsx
export {}
/**
 * Script to import cities from G-LOG API into DeliveryFee table
 *
 * Fetches the city list from G-LOG's /get/list-villes endpoint and creates
 * DeliveryFee records linked to the G-LOG delivery company.
 *
 * G-LOG cities come as { id: number, text: string } where text = city name.
 * Unlike Ozone (which uses numeric city IDs), G-LOG uses city names directly
 * when creating orders. We still store the G-LOG city ID as externalCityId.
 *
 * Run with: pnpm tsx -r dotenv/config scripts/import-glog-cities.ts
 */

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createPrismaClient } = require("./utils/create-prisma-client")

const prisma = createPrismaClient()

/**
 * Get G-LOG token from the database (set via dashboard API Settings page).
 * Falls back to GLOG_SPECIAL_TOKEN env var if set.
 */
async function getGlogToken(): Promise<string> {
  // Try reading from database first
  const company = await prisma.deliveryCompany.findUnique({
    where: { code: "GLOG" },
    select: { apiKeyEncrypted: true },
  })

  if (company?.apiKeyEncrypted) {
    try {
      const parsed = JSON.parse(company.apiKeyEncrypted)
      if (parsed.specialToken) {
        return parsed.specialToken
      }
    } catch {
      // fall through
    }
  }

  // Fallback to env var
  if (process.env.GLOG_SPECIAL_TOKEN) {
    return process.env.GLOG_SPECIAL_TOKEN
  }

  throw new Error(
    "G-LOG token not found. Set it via dashboard: /dashboards/admin/delivery-companies/[id]/api-settings"
  )
}

interface GlogCityResponse {
  status: string
  message: string
  data: Array<{ id: number; text: string }>
}

// Default delivery fee for G-LOG (can be adjusted per city later)
const DEFAULT_DELIVERY_FEE = 40
const DEFAULT_RETURN_FEE = 10

async function fetchGlogCities(): Promise<Array<{ id: number; text: string }>> {
  console.log("📡 Fetching cities from G-LOG API...")

  const token = await getGlogToken()

  const response = await fetch(
    "https://app.glog.ma/api/client/get/list-villes",
    {
      headers: {
        "Special-Token": token,
      },
    }
  )

  if (!response.ok) {
    throw new Error(`G-LOG API error: HTTP ${response.status}`)
  }

  const data: GlogCityResponse = await response.json()

  if (!data.data || !Array.isArray(data.data)) {
    throw new Error("Invalid API response: data array not found")
  }

  console.log(`✅ Found ${data.data.length} cities from G-LOG API`)
  return data.data
}

async function importCitiesToDatabase(
  cities: Array<{ id: number; text: string }>
) {
  console.log("\n📦 Importing cities to database...")

  // Find G-LOG delivery company
  const glogCompany = await prisma.deliveryCompany.findUnique({
    where: { code: "GLOG" },
  })

  if (!glogCompany) {
    throw new Error(
      "G-LOG company not found in database. Run seed-glog-statuses.ts first."
    )
  }

  console.log(`Using G-LOG company: ID ${glogCompany.id}`)

  // Get existing G-LOG delivery fees to avoid duplicates
  const existingFees = await prisma.deliveryFee.findMany({
    where: { companyId: glogCompany.id },
    select: { reference: true, city: true, externalCityId: true },
  })

  const existingByRef = new Map<
    string,
    { reference: string; city: string; externalCityId: string | null }
  >(
    existingFees.map(
      (f: {
        reference: string
        city: string
        externalCityId: string | null
      }) => [f.reference, f]
    )
  )
  const existingByCity = new Map<
    string,
    { reference: string; city: string; externalCityId: string | null }
  >(
    existingFees.map(
      (f: {
        reference: string
        city: string
        externalCityId: string | null
      }) => [f.city.toUpperCase(), f]
    )
  )

  let createdCount = 0
  let updatedCount = 0
  let skippedCount = 0

  for (const city of cities) {
    const cityName = city.text.trim()
    const reference = `GLOG-${cityName}-${city.id}`
    const externalCityId = String(city.id)

    try {
      // Check if already exists by reference
      if (existingByRef.has(reference)) {
        const existing = existingByRef.get(reference)
        // Update externalCityId if missing
        if (existing && !existing.externalCityId) {
          await prisma.deliveryFee.update({
            where: { reference },
            data: { externalCityId },
          })
          updatedCount++
        } else {
          skippedCount++
        }
        continue
      }

      // Check if city already exists for G-LOG (by name)
      if (existingByCity.has(cityName.toUpperCase())) {
        skippedCount++
        continue
      }

      // Create new delivery fee
      await prisma.deliveryFee.create({
        data: {
          reference,
          city: cityName,
          companyId: glogCompany.id,
          externalCityId,
          fee: DEFAULT_DELIVERY_FEE,
          returnFee: DEFAULT_RETURN_FEE,
          isDefault: false,
          deliveryType: "INTER_CITY",
        },
      })

      createdCount++

      if (createdCount % 50 === 0) {
        console.log(`   Processed ${createdCount} new cities...`)
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error)
      // Handle unique constraint violation (city + companyId + deliveryType)
      if (message.includes("Unique constraint")) {
        skippedCount++
      } else {
        console.error(`   ❌ Error importing ${cityName}: ${message}`)
      }
    }
  }

  console.log(`\n✅ Import completed!`)
  console.log(`   Created: ${createdCount} new delivery fees`)
  console.log(`   Updated: ${updatedCount} existing records`)
  console.log(`   Skipped: ${skippedCount} (already exist)`)
}

async function setDefaultCities() {
  console.log("\n🏙️ Setting default cities for G-LOG...")

  const glogCompany = await prisma.deliveryCompany.findUnique({
    where: { code: "GLOG" },
  })

  if (!glogCompany) return

  // Major Moroccan cities to set as default
  const majorCities = [
    "CASABLANCA",
    "RABAT",
    "MARRAKECH",
    "FES",
    "TANGER",
    "AGADIR",
    "MEKNES",
    "OUJDA",
    "KENITRA",
    "TETOUAN",
    "SALE",
    "TEMARA",
    "SAFI",
    "MOHAMMEDIA",
    "EL JADIDA",
    "NADOR",
    "BENI MELLAL",
    "TAZA",
    "SETTAT",
    "KHOURIBGA",
  ]

  for (const cityName of majorCities) {
    try {
      const updated = await prisma.deliveryFee.updateMany({
        where: {
          companyId: glogCompany.id,
          city: {
            contains: cityName,
            mode: "insensitive",
          },
        },
        data: {
          isDefault: true,
        },
      })

      if (updated.count > 0) {
        console.log(
          `   ✅ ${cityName} set as default (${updated.count} records)`
        )
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error)
      console.error(`   ❌ Error setting ${cityName} as default: ${message}`)
    }
  }
}

async function showSummary() {
  const glogCompany = await prisma.deliveryCompany.findUnique({
    where: { code: "GLOG" },
  })

  if (!glogCompany) return

  console.log("\n📊 G-LOG Delivery Fee Summary:")

  const totalCount = await prisma.deliveryFee.count({
    where: { companyId: glogCompany.id },
  })

  const defaultCount = await prisma.deliveryFee.count({
    where: { companyId: glogCompany.id, isDefault: true },
  })

  console.log(`   Total G-LOG delivery fees: ${totalCount}`)
  console.log(`   Default cities: ${defaultCount}`)

  // Show first 10 cities as sample
  const sampleCities = await prisma.deliveryFee.findMany({
    where: { companyId: glogCompany.id },
    orderBy: { city: "asc" },
    take: 10,
    select: {
      city: true,
      fee: true,
      returnFee: true,
      externalCityId: true,
      isDefault: true,
    },
  })

  console.log("\n   📋 Sample cities (first 10 alphabetically):")
  for (const city of sampleCities) {
    const marker = city.isDefault ? "⭐" : "  "
    console.log(
      `   ${marker} ${city.city} (ID: ${city.externalCityId}) — Fee: ${city.fee} DH, Return: ${city.returnFee} DH`
    )
  }
}

async function main() {
  try {
    console.log("🚀 Starting G-LOG Cities Import")
    console.log("================================\n")

    // Fetch cities from G-LOG API
    const cities = await fetchGlogCities()

    // Import to database
    await importCitiesToDatabase(cities)

    // Set default cities
    await setDefaultCities()

    // Show summary
    await showSummary()

    console.log("\n✨ G-LOG city import completed successfully!")
  } catch (error) {
    console.error("❌ Import failed:", error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

main()
