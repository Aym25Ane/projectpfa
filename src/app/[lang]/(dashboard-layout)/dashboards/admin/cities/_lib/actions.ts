"use server"

import { revalidateTag } from "next/cache"

import type {
  BulkUpdateCityPricingSchema,
  CreateCitySchema,
  DeleteCitySchema,
  UpdateCitySchema,
} from "./validations"

import { requirePermission } from "@/lib/authorize"
import { normalizeCityName } from "@/lib/city-domain"
import { db } from "@/lib/prisma"

type ActionResult<T = unknown> = {
  data: T | null
  error: string | null
}

function revalidateCitiesTags() {
  revalidateTag("cities")
  revalidateTag("delivery-fees")
}

export async function createCity(
  input: CreateCitySchema
): Promise<ActionResult> {
  await requirePermission("delivery-fees:manage")

  try {
    const normalizedName = normalizeCityName(input.name)

    const exists = await db.city.findUnique({
      where: { normalizedName },
      select: { id: true },
    })

    if (exists) {
      return {
        data: null,
        error: "City already exists",
      }
    }

    const linkedWarehouseIds = [...new Set(input.linkedWarehouseIds)]

    const city = await db.$transaction(async (tx) => {
      const createdCity = await tx.city.create({
        data: {
          name: input.name.trim(),
          normalizedName,
          isActive: input.isActive,
        },
      })

      await tx.cityPricingPolicy.create({
        data: {
          cityId: createdCity.id,
          pricingModel: "FLAT",
          baseFee: input.baseFee,
          localFee: input.localFee,
          returnFee: input.returnFee,
          currency: input.currency,
          isActive: true,
          effectiveFrom: new Date(),
          effectiveTo: null,
        },
      })

      if (linkedWarehouseIds.length > 0) {
        await tx.cityWarehousePricingOverride.createMany({
          data: linkedWarehouseIds.map((warehouseId) => ({
            cityId: createdCity.id,
            warehouseId,
            overrideFee: input.baseFee,
            overrideLocalFee: input.localFee,
            isActive: true,
          })),
        })
      }

      return createdCity
    })

    revalidateCitiesTags()

    return {
      data: city,
      error: null,
    }
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Failed to create city",
    }
  }
}

export async function updateCity(
  input: UpdateCitySchema
): Promise<ActionResult> {
  await requirePermission("delivery-fees:manage")

  try {
    const normalizedName = normalizeCityName(input.name)

    const existing = await db.city.findUnique({
      where: { id: input.id },
      select: { id: true },
    })

    if (!existing) {
      return {
        data: null,
        error: "City not found",
      }
    }

    const duplicate = await db.city.findFirst({
      where: {
        normalizedName,
        id: { not: input.id },
      },
      select: { id: true },
    })

    if (duplicate) {
      return {
        data: null,
        error: "Another city with this name already exists",
      }
    }

    const linkedWarehouseIds = [...new Set(input.linkedWarehouseIds)]

    const city = await db.$transaction(async (tx) => {
      const updatedCity = await tx.city.update({
        where: { id: input.id },
        data: {
          name: input.name.trim(),
          normalizedName,
          isActive: input.isActive,
        },
      })

      await tx.cityPricingPolicy.updateMany({
        where: {
          cityId: input.id,
          isActive: true,
        },
        data: {
          isActive: false,
          effectiveTo: new Date(),
        },
      })

      await tx.cityPricingPolicy.create({
        data: {
          cityId: input.id,
          pricingModel: "FLAT",
          baseFee: input.baseFee,
          localFee: input.localFee,
          returnFee: input.returnFee,
          currency: input.currency,
          isActive: true,
          effectiveFrom: new Date(),
          effectiveTo: null,
        },
      })

      const existingOverrides = await tx.cityWarehousePricingOverride.findMany({
        where: {
          cityId: input.id,
          warehouseId: { in: linkedWarehouseIds },
        },
        select: {
          warehouseId: true,
        },
      })

      const existingSet = new Set(
        existingOverrides.map((override) => override.warehouseId)
      )

      for (const warehouseId of linkedWarehouseIds) {
        if (existingSet.has(warehouseId)) {
          await tx.cityWarehousePricingOverride.update({
            where: {
              cityId_warehouseId: {
                cityId: input.id,
                warehouseId,
              },
            },
            data: {
              overrideFee: input.baseFee,
              overrideLocalFee: input.localFee,
              isActive: true,
            },
          })
        } else {
          await tx.cityWarehousePricingOverride.create({
            data: {
              cityId: input.id,
              warehouseId,
              overrideFee: input.baseFee,
              overrideLocalFee: input.localFee,
              isActive: true,
            },
          })
        }
      }

      await tx.cityWarehousePricingOverride.updateMany({
        where:
          linkedWarehouseIds.length > 0
            ? {
                cityId: input.id,
                warehouseId: { notIn: linkedWarehouseIds },
              }
            : {
                cityId: input.id,
              },
        data: {
          isActive: false,
        },
      })

      return updatedCity
    })

    revalidateCitiesTags()

    return {
      data: city,
      error: null,
    }
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Failed to update city",
    }
  }
}

export async function deleteCity(
  input: DeleteCitySchema
): Promise<ActionResult> {
  await requirePermission("delivery-fees:manage")

  try {
    const city = await db.city.findUnique({
      where: { id: input.id },
      select: {
        id: true,
        _count: {
          select: {
            deliveryFees: true,
            companyCities: true,
            warehousePolicies: true,
            pricingPolicies: true,
            warehousePricingOverrides: true,
            orders: true,
          },
        },
      },
    })

    if (!city) {
      return {
        data: null,
        error: "City not found",
      }
    }

    const blockedBy = [
      city._count.deliveryFees,
      city._count.companyCities,
      city._count.warehousePolicies,
      city._count.pricingPolicies,
      city._count.warehousePricingOverrides,
      city._count.orders,
    ].some((count) => count > 0)

    if (blockedBy) {
      return {
        data: null,
        error:
          "Cannot delete city because it is referenced by delivery, routing, or order data",
      }
    }

    await db.city.delete({
      where: { id: input.id },
    })

    revalidateCitiesTags()

    return {
      data: null,
      error: null,
    }
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Failed to delete city",
    }
  }
}

export async function deleteCities(input: {
  ids: number[]
}): Promise<ActionResult> {
  await requirePermission("delivery-fees:manage")

  try {
    if (!input.ids.length) {
      return {
        data: null,
        error: "No cities selected",
      }
    }

    const cities = await db.city.findMany({
      where: { id: { in: input.ids } },
      select: {
        id: true,
        name: true,
        _count: {
          select: {
            deliveryFees: true,
            companyCities: true,
            warehousePolicies: true,
            pricingPolicies: true,
            warehousePricingOverrides: true,
            orders: true,
          },
        },
      },
    })

    const blocked = cities.filter((city) => {
      const counts = city._count
      return (
        counts.deliveryFees > 0 ||
        counts.companyCities > 0 ||
        counts.warehousePolicies > 0 ||
        counts.pricingPolicies > 0 ||
        counts.warehousePricingOverrides > 0 ||
        counts.orders > 0
      )
    })

    if (blocked.length > 0) {
      return {
        data: null,
        error: `Cannot delete referenced cities: ${blocked.map((city) => city.name).join(", ")}`,
      }
    }

    const result = await db.city.deleteMany({
      where: { id: { in: input.ids } },
    })

    revalidateCitiesTags()

    return {
      data: { deleted: result.count },
      error: null,
    }
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Failed to delete cities",
    }
  }
}

export async function bulkUpdateCityPricing(
  input: BulkUpdateCityPricingSchema
): Promise<ActionResult<{ updatedCities: number }>> {
  await requirePermission("delivery-fees:manage")

  try {
    const selectedCityIds = [...new Set(input.cityIds)]

    const cityIds = input.applyToAll
      ? (await db.city.findMany({ select: { id: true } })).map(
          (city) => city.id
        )
      : selectedCityIds

    if (cityIds.length === 0) {
      return {
        data: null,
        error: "No cities selected",
      }
    }

    await db.$transaction(async (tx) => {
      await tx.cityPricingPolicy.updateMany({
        where: {
          cityId: { in: cityIds },
          isActive: true,
        },
        data: {
          isActive: false,
          effectiveTo: new Date(),
        },
      })

      await tx.cityPricingPolicy.createMany({
        data: cityIds.map((cityId) => ({
          cityId,
          pricingModel: "FLAT",
          baseFee: input.baseFee,
          localFee: input.localFee,
          returnFee: input.returnFee,
          currency: input.currency,
          isActive: true,
          effectiveFrom: new Date(),
          effectiveTo: null,
        })),
      })

      await tx.cityWarehousePricingOverride.updateMany({
        where: {
          cityId: { in: cityIds },
          isActive: true,
        },
        data: {
          overrideFee: input.baseFee,
          overrideLocalFee: input.localFee,
        },
      })

      await tx.deliveryFee.updateMany({
        where: {
          cityId: { in: cityIds },
        },
        data: {
          fee: input.baseFee,
          localFee: input.localFee,
          returnFee: input.returnFee,
        },
      })
    })

    revalidateTag("cities")
    revalidateTag("delivery-fees")
    revalidateTag("delivery-fee-statistics")

    return {
      data: {
        updatedCities: cityIds.length,
      },
      error: null,
    }
  } catch (error) {
    return {
      data: null,
      error:
        error instanceof Error
          ? error.message
          : "Failed to update city pricing",
    }
  }
}
