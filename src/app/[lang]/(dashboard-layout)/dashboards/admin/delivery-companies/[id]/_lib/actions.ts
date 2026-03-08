"use server"

import { revalidatePath } from "next/cache"

import { requirePermission } from "@/lib/authorize"
import { getCities, parseGlogCredentials } from "@/lib/glog-api"
import { db } from "@/lib/prisma"

// Default delivery fee for new cities synced from API
const DEFAULT_DELIVERY_FEE = 40
const DEFAULT_RETURN_FEE = 10

type ActionResponse<T = unknown> = {
  success: boolean
  data?: T
  error?: string
}

export interface SyncCitiesResult {
  apiCount: number
  dbCountBefore: number
  dbCountAfter: number
  created: number
  skipped: number
  newCities: string[]
}

/**
 * Sync cities from a delivery company's external API.
 * Currently supports G-LOG. Can be extended for other companies.
 */
export async function syncCitiesFromApi(
  companyId: number
): Promise<ActionResponse<SyncCitiesResult>> {
  await requirePermission("delivery-companies:manage")

  try {
    // Get the delivery company
    const company = await db.deliveryCompany.findUnique({
      where: { id: companyId },
      select: {
        id: true,
        code: true,
        name: true,
        apiKeyEncrypted: true,
      },
    })

    if (!company) {
      return { success: false, error: "Delivery company not found" }
    }

    const code = company.code.toUpperCase()

    // Route to the appropriate sync handler
    switch (code) {
      case "GLOG":
        return await syncGlogCities(company)
      default:
        return {
          success: false,
          error: `City sync is not supported for ${company.name} (${code}). Currently only G-LOG is supported.`,
        }
    }
  } catch (error) {
    console.error("Error syncing cities:", error)
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to sync cities",
    }
  }
}

async function syncGlogCities(company: {
  id: number
  code: string
  name: string
  apiKeyEncrypted: string | null
}): Promise<ActionResponse<SyncCitiesResult>> {
  // Parse credentials
  const credentials = parseGlogCredentials(company.apiKeyEncrypted)
  if (!credentials) {
    return {
      success: false,
      error:
        "G-LOG API credentials not configured. Go to API Settings to set up the Special Token.",
    }
  }

  // Fetch cities from API
  const result = await getCities(credentials)
  if (!result.success) {
    return {
      success: false,
      error: `Failed to fetch cities from G-LOG API: ${result.error}`,
    }
  }

  const apiCities = result.data

  // Get existing delivery fees for this company
  const existingFees = await db.deliveryFee.findMany({
    where: { companyId: company.id },
    select: { reference: true, city: true, externalCityId: true },
  })

  const existingByRef = new Set(existingFees.map((f) => f.reference))
  const existingByCity = new Set(
    existingFees.map((f) => f.city.toUpperCase())
  )

  const dbCountBefore = existingFees.length
  let created = 0
  let skipped = 0
  const newCities: string[] = []

  for (const city of apiCities) {
    const cityName = city.text.trim()
    const reference = `GLOG-${cityName}-${city.id}`
    const externalCityId = String(city.id)

    // Skip if already exists by reference or city name
    if (
      existingByRef.has(reference) ||
      existingByCity.has(cityName.toUpperCase())
    ) {
      skipped++
      continue
    }

    try {
      await db.deliveryFee.create({
        data: {
          reference,
          city: cityName,
          companyId: company.id,
          externalCityId,
          fee: DEFAULT_DELIVERY_FEE,
          returnFee: DEFAULT_RETURN_FEE,
          isDefault: false,
          deliveryType: "INTER_CITY",
        },
      })

      created++
      newCities.push(cityName)
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error)
      if (message.includes("Unique constraint")) {
        skipped++
      } else {
        console.error(`Error creating delivery fee for ${cityName}:`, message)
      }
    }
  }

  // Revalidate the page
  revalidatePath(`/dashboards/admin/delivery-companies/${company.id}`)

  return {
    success: true,
    data: {
      apiCount: apiCities.length,
      dbCountBefore,
      dbCountAfter: dbCountBefore + created,
      created,
      skipped,
      newCities,
    },
  }
}
