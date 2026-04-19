#!/usr/bin/env node

/**
 * Script to import cities from Ozone Express API into DeliveryFee table
 * set -a && source .env.local && set +a && node scripts/import-ozone-cities.js to run the script in case the .env.local variables are needed
 * Usage: node scripts/import-ozone-cities.js
 */

/* eslint-disable @typescript-eslint/no-require-imports */

const { createPrismaClient } = require("./utils/create-prisma-client")

const prisma = createPrismaClient()

function normalizeCityName(name) {
  return String(name || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
}

async function fetchOzoneCities() {
  console.log("Fetching cities from Ozone Express API...")

  try {
    const response = await fetch("https://api.ozonexpress.ma/cities")
    const data = await response.json()

    if (!data.CITIES) {
      throw new Error("Invalid API response: CITIES data not found")
    }

    console.log(`Found ${Object.keys(data.CITIES).length} cities from API`)
    return data.CITIES
  } catch (error) {
    console.error("Error fetching cities:", error)
    throw error
  }
}

function parsePrice(value, defaultValue) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value
  }

  const numericValue = Number(value)
  return Number.isFinite(numericValue) ? numericValue : defaultValue
}

async function importCitiesToDatabase(cities) {
  console.log("Starting import to database...")

  // Find or create Ozone Express delivery company
  let ozoneCompany = await prisma.deliveryCompany.findUnique({
    where: { code: "OZN" },
  })

  if (!ozoneCompany) {
    console.log("Creating Ozone Express delivery company...")
    ozoneCompany = await prisma.deliveryCompany.create({
      data: {
        name: "Ozone Express",
        code: "OZN",
        description: "Ozone Express delivery service",
        website: "https://client.ozoneexpress.ma",
        apiBaseUrl: "https://api.ozonexpress.ma",
        isActive: true,
      },
    })
    console.log(`✅ Created Ozone Express company (ID: ${ozoneCompany.id})`)
  } else {
    console.log(`Found existing Ozone Express company (ID: ${ozoneCompany.id})`)
  }

  const deliveryFees = []
  let successCount = 0
  let errorCount = 0

  for (const [cityId, cityData] of Object.entries(cities)) {
    try {
      const cityName = String(cityData.NAME || "").trim()
      if (!cityName) {
        continue
      }

      const canonicalCity = await prisma.city.upsert({
        where: {
          normalizedName: normalizeCityName(cityName),
        },
        update: {
          name: cityName,
          isActive: true,
        },
        create: {
          name: cityName,
          normalizedName: normalizeCityName(cityName),
        },
      })

      // Generate a unique reference for each city
      const reference = `OZN-${cityData.REF}-${cityId}`
      const deliveredPrice = parsePrice(cityData["DELIVERED-PRICE"], 40)
      const returnPrice = parsePrice(cityData["RETURNED-PRICE"], 0)

      // Check if this reference already exists
      const existingFee = await prisma.deliveryFee.findUnique({
        where: { reference },
      })

      if (existingFee) {
        // Update existing record with externalCityId and companyId if not set
        const updateData = {}
        if (!existingFee.externalCityId) {
          updateData.externalCityId = cityId
        }
        if (!existingFee.companyId) {
          updateData.companyId = ozoneCompany.id
        }
        if (!existingFee.cityId) {
          updateData.cityId = canonicalCity.id
        }

        if (Object.keys(updateData).length > 0) {
          await prisma.deliveryFee.update({
            where: { reference },
            data: updateData,
          })
          console.log(
            `Updated ${cityData.NAME} - ${Object.keys(updateData).join(", ")}`
          )
        } else {
          console.log(
            `Skipping ${cityData.NAME} - already exists with reference ${reference}`
          )
        }

        await prisma.deliveryCompanyCity.upsert({
          where: {
            companyId_cityId: {
              companyId: ozoneCompany.id,
              cityId: canonicalCity.id,
            },
          },
          create: {
            companyId: ozoneCompany.id,
            cityId: canonicalCity.id,
            externalCityId: String(cityId),
            externalName: cityName,
            isActive: true,
            lastSyncedAt: new Date(),
          },
          update: {
            externalCityId: String(cityId),
            externalName: cityName,
            isActive: true,
            lastSyncedAt: new Date(),
          },
        })

        continue
      }

      await prisma.deliveryCompanyCity.upsert({
        where: {
          companyId_cityId: {
            companyId: ozoneCompany.id,
            cityId: canonicalCity.id,
          },
        },
        create: {
          companyId: ozoneCompany.id,
          cityId: canonicalCity.id,
          externalCityId: String(cityId),
          externalName: cityName,
          isActive: true,
          lastSyncedAt: new Date(),
        },
        update: {
          externalCityId: String(cityId),
          externalName: cityName,
          isActive: true,
          lastSyncedAt: new Date(),
        },
      })

      // Create delivery fee record
      const deliveryFee = await prisma.deliveryFee.create({
        data: {
          reference,
          city: cityName,
          cityId: canonicalCity.id,
          companyId: ozoneCompany.id, // Link to Ozone Express company
          externalCityId: cityId, // Store Ozone city ID
          fee: deliveredPrice,
          returnFee: returnPrice,
          isDefault: false,
        },
      })

      deliveryFees.push(deliveryFee)
      successCount++

      if (successCount % 50 === 0) {
        console.log(`Processed ${successCount} cities...`)
      }
    } catch (error) {
      console.error(`Error importing ${cityData.NAME}:`, error.message)
      errorCount++
    }
  }

  console.log(`\nImport completed!`)
  console.log(`✅ Successfully imported: ${successCount} cities`)
  console.log(`❌ Errors: ${errorCount} cities`)
  console.log(
    `📊 Total delivery fees in database: ${await prisma.deliveryFee.count()}`
  )

  return deliveryFees
}

async function setDefaultCities() {
  console.log("\nSetting default cities...")

  // Set major cities as default (you can customize this list)
  const majorCities = [
    "Casablanca",
    "Rabat",
    "Marrakech",
    "Fes",
    "Tanger",
    "Agadir",
    "Meknes",
    "Oujda",
    "Kenitra",
    "Tetouan",
  ]

  for (const cityName of majorCities) {
    try {
      const updated = await prisma.deliveryFee.updateMany({
        where: {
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
        console.log(`✅ Set ${cityName} as default (${updated.count} records)`)
      }
    } catch (error) {
      console.error(`Error setting ${cityName} as default:`, error.message)
    }
  }
}

async function showSummary() {
  console.log("\n📊 Database Summary:")

  const stats = await prisma.deliveryFee.aggregate({
    _count: true,
    _avg: {
      fee: true,
      returnFee: true,
    },
    _min: {
      fee: true,
      returnFee: true,
    },
    _max: {
      fee: true,
      returnFee: true,
    },
  })

  const defaultCount = await prisma.deliveryFee.count({
    where: { isDefault: true },
  })

  const citiesCount = await prisma.deliveryFee.groupBy({
    by: ["city"],
    _count: true,
  })

  console.log(`Total delivery fees: ${stats._count}`)
  console.log(`Unique cities: ${citiesCount.length}`)
  console.log(`Default cities: ${defaultCount}`)
  console.log(`Average delivery fee: ${stats._avg.fee?.toFixed(2)} DH`)
  console.log(`Average return fee: ${stats._avg.returnFee?.toFixed(2)} DH`)
  console.log(`Fee range: ${stats._min.fee} - ${stats._max.fee} DH`)

  // Show top 10 most expensive cities
  const expensiveCities = await prisma.deliveryFee.findMany({
    orderBy: { fee: "desc" },
    take: 10,
    select: {
      city: true,
      fee: true,
      returnFee: true,
    },
  })

  console.log("\n🏆 Top 10 Most Expensive Cities:")
  expensiveCities.forEach((city, index) => {
    console.log(
      `${index + 1}. ${city.city}: ${city.fee} DH (return: ${city.returnFee} DH)`
    )
  })
}

async function main() {
  try {
    console.log("🚀 Starting Ozone Express Cities Import")
    console.log("=====================================\n")

    // Fetch cities from API
    const cities = await fetchOzoneCities()

    // Import to database
    await importCitiesToDatabase(cities)

    // Set default cities
    await setDefaultCities()

    // Show summary
    await showSummary()

    console.log("\n✨ Import process completed successfully!")
  } catch (error) {
    console.error("❌ Import failed:", error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

// Run the script
if (require.main === module) {
  main()
}

module.exports = { main, fetchOzoneCities, importCitiesToDatabase }
