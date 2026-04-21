"use server"

import { revalidatePath, revalidateTag } from "next/cache"

import { requirePermission } from "@/lib/authorize"
import { getCities, parseGlogCredentials } from "@/lib/glog-api"
import { db } from "@/lib/prisma"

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

export async function updateCompanyCityMapping(input: {
  companyId: number
  mappingId: number
  cityId?: number
  isActive?: boolean
  externalCityId?: string | null
  externalName?: string | null
}): Promise<ActionResponse> {
  await requirePermission("delivery-companies:manage")

  try {
    const mapping = await db.deliveryCompanyCity.findUnique({
      where: { id: input.mappingId },
      select: {
        id: true,
        companyId: true,
        cityId: true,
        externalCityId: true,
      },
    })

    if (!mapping || mapping.companyId !== input.companyId) {
      return {
        success: false,
        error: "City mapping not found for this company",
      }
    }

    const data: {
      cityId?: number
      isActive?: boolean
      externalCityId?: string | null
      externalName?: string | null
    } = {}

    if (
      input.cityId !== undefined &&
      Number.isInteger(input.cityId) &&
      input.cityId > 0 &&
      input.cityId !== mapping.cityId
    ) {
      const targetCity = await db.city.findUnique({
        where: { id: input.cityId },
        select: { id: true },
      })

      if (!targetCity) {
        return {
          success: false,
          error: "Selected canonical city not found",
        }
      }

      const existingForCompany = await db.deliveryCompanyCity.findFirst({
        where: {
          companyId: input.companyId,
          cityId: input.cityId,
          id: {
            not: input.mappingId,
          },
        },
        select: {
          id: true,
        },
      })

      if (existingForCompany) {
        return {
          success: false,
          error:
            "This canonical city is already mapped for the selected company",
        }
      }

      data.cityId = input.cityId
    }

    if (input.isActive !== undefined) {
      data.isActive = input.isActive
    }

    if (input.externalCityId !== undefined) {
      data.externalCityId = input.externalCityId
    }

    if (input.externalName !== undefined) {
      data.externalName = input.externalName
    }

    if (Object.keys(data).length === 0) {
      return {
        success: false,
        error: "No changes provided",
      }
    }

    await db.deliveryCompanyCity.update({
      where: { id: input.mappingId },
      data,
    })

    if (data.cityId !== undefined) {
      const externalCityIdForFeeSync =
        (data.externalCityId ?? mapping.externalCityId)?.trim() || null

      if (externalCityIdForFeeSync) {
        await db.deliveryFee.updateMany({
          where: {
            companyId: input.companyId,
            externalCityId: externalCityIdForFeeSync,
          },
          data: {
            cityId: data.cityId,
          },
        })
      }
    }

    revalidatePath(`/dashboards/admin/delivery-companies/${input.companyId}`)
    revalidateTag(`company-city-mappings-${input.companyId}`)

    return {
      success: true,
    }
  } catch (error) {
    console.error("Error updating company city mapping:", error)
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to update city mapping",
    }
  }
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
      error: error instanceof Error ? error.message : "Failed to sync cities",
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

  const existingMappings = await db.deliveryCompanyCity.findMany({
    where: { companyId: company.id },
    select: {
      id: true,
      cityId: true,
      externalCityId: true,
      externalName: true,
      isActive: true,
    },
  })

  const existingByExternalCityId = new Map(
    existingMappings
      .filter((mapping) => mapping.externalCityId)
      .map((mapping) => [mapping.externalCityId as string, mapping])
  )

  const dbCountBefore = existingMappings.length
  let created = 0
  let skipped = 0
  const newCities: string[] = []

  for (const city of apiCities) {
    const cityName = city.text.trim()
    const externalCityId = String(city.id)

    const existing = existingByExternalCityId.get(externalCityId)
    if (existing) {
      if (existing.externalName !== cityName || existing.isActive !== true) {
        await db.deliveryCompanyCity.update({
          where: { id: existing.id },
          data: {
            externalName: cityName,
            isActive: true,
            lastSyncedAt: new Date(),
          },
        })
      }
      skipped++
      continue
    }

    await db.deliveryCompanyCity.create({
      data: {
        companyId: company.id,
        cityId: null,
        externalCityId,
        externalName: cityName,
        isActive: true,
        lastSyncedAt: new Date(),
      },
    })

    created++
    newCities.push(cityName)
    existingByExternalCityId.set(externalCityId, {
      id: -created,
      cityId: null,
      externalCityId,
      externalName: cityName,
      isActive: true,
    })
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
