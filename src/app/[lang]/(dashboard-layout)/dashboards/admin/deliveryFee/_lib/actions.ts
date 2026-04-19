"use server"

import { revalidateTag } from "next/cache"

import type { z } from "zod"
import type {
  bulkDeleteDeliveryFeesSchema,
  createDeliveryFeeSchema,
  deleteDeliveryFeeSchema,
  updateDeliveryFeeSchema,
} from "./validations"

import { requirePermission } from "@/lib/authorize"
import { normalizeCityName } from "@/lib/city-domain"
import { db } from "@/lib/prisma"

export async function createDeliveryFee(
  input: z.infer<typeof createDeliveryFeeSchema>
) {
  await requirePermission("delivery-fees:manage")

  try {
    // Check if reference already exists
    const existingRef = await db.deliveryFee.findUnique({
      where: { reference: input.reference },
    })

    if (existingRef) {
      throw new Error("Reference already exists")
    }

    // Check if city already exists for this delivery type
    const existingCombination = await db.deliveryFee.findFirst({
      where: {
        city: input.city,
        deliveryType: input.deliveryType,
      },
    })

    if (existingCombination) {
      throw new Error(
        "Delivery fee for this city and delivery type already exists"
      )
    }

    const canonicalCity = await db.city.upsert({
      where: {
        normalizedName: normalizeCityName(input.city),
      },
      update: {
        name: input.city,
        isActive: true,
      },
      create: {
        name: input.city,
        normalizedName: normalizeCityName(input.city),
      },
    })

    const deliveryFee = await db.deliveryFee.create({
      data: {
        reference: input.reference,
        city: input.city,
        cityId: canonicalCity.id,
        fee: input.fee,
        localFee: input.localFee ?? null,
        returnFee: input.returnFee,
        deliveryType: input.deliveryType,
        isDefault: input.isDefault,
      },
    })

    if (
      input.warehouseIds &&
      input.warehouseIds.length > 0 &&
      canonicalCity.id
    ) {
      await syncWarehouseLocalFeeOverrides({
        cityId: canonicalCity.id,
        localFee: input.localFee ?? input.fee,
        warehouseIds: input.warehouseIds,
      })
    }

    const feeWithWarehouses = await loadDeliveryFeeWithLinkedWarehouses(
      deliveryFee.id
    )

    revalidateTag("delivery-fees")
    revalidateTag("delivery-fee-statistics")

    return {
      data: feeWithWarehouses,
      error: null,
    }
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Something went wrong",
    }
  }
}

export async function updateDeliveryFee(
  input: z.infer<typeof updateDeliveryFeeSchema>
) {
  await requirePermission("delivery-fees:manage")

  try {
    // Fetch existing record to get companyId for scoped duplicate checks
    const currentFee = await db.deliveryFee.findUnique({
      where: { id: input.id },
      select: { companyId: true },
    })

    if (!currentFee) {
      throw new Error("Delivery fee not found")
    }

    // Check if reference already exists (excluding current record)
    const existingRef = await db.deliveryFee.findFirst({
      where: {
        reference: input.reference,
        id: { not: input.id },
      },
    })

    if (existingRef) {
      throw new Error("Reference already exists")
    }

    // Check if city already exists for this delivery type within the SAME company
    // (DB unique constraint is [city, companyId, deliveryType])
    const existingCombination = await db.deliveryFee.findFirst({
      where: {
        city: input.city,
        companyId: currentFee.companyId,
        deliveryType: input.deliveryType,
        id: { not: input.id },
      },
    })

    if (existingCombination) {
      throw new Error(
        "Delivery fee for this city and delivery type already exists"
      )
    }

    const canonicalCity = await db.city.upsert({
      where: {
        normalizedName: normalizeCityName(input.city),
      },
      update: {
        name: input.city,
        isActive: true,
      },
      create: {
        name: input.city,
        normalizedName: normalizeCityName(input.city),
      },
    })

    // Update delivery fee and manage warehouse relationships
    // Step 1: Update the delivery fee fields (without touching warehouses in nested write
    // to avoid unique constraint issues with visibility-only rows)
    await db.deliveryFee.update({
      where: { id: input.id },
      data: {
        reference: input.reference,
        city: input.city,
        cityId: canonicalCity.id,
        fee: input.fee,
        localFee: input.localFee ?? null,
        returnFee: input.returnFee,
        deliveryType: input.deliveryType,
        isDefault: input.isDefault,
      },
    })

    if (canonicalCity.id) {
      await syncWarehouseLocalFeeOverrides({
        cityId: canonicalCity.id,
        localFee: input.localFee ?? input.fee,
        warehouseIds: input.warehouseIds ?? [],
      })
    }

    const updatedDeliveryFee = await loadDeliveryFeeWithLinkedWarehouses(
      input.id
    )

    revalidateTag("delivery-fees")
    revalidateTag("delivery-fee-statistics")
    revalidateTag(`delivery-fee-${input.id}`)

    return {
      data: updatedDeliveryFee,
      error: null,
    }
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Something went wrong",
    }
  }
}

export async function deleteDeliveryFee(
  input: z.infer<typeof deleteDeliveryFeeSchema>
) {
  await requirePermission("delivery-fees:manage")

  try {
    await db.deliveryFee.delete({
      where: { id: input.id },
    })

    revalidateTag("delivery-fees")
    revalidateTag("delivery-fee-statistics")

    return {
      data: null,
      error: null,
    }
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Something went wrong",
    }
  }
}

export async function bulkDeleteDeliveryFees(
  input: z.infer<typeof bulkDeleteDeliveryFeesSchema>
) {
  await requirePermission("delivery-fees:manage")

  try {
    await db.deliveryFee.deleteMany({
      where: {
        id: {
          in: input.ids,
        },
      },
    })

    revalidateTag("delivery-fees")
    revalidateTag("delivery-fee-statistics")

    return {
      data: null,
      error: null,
    }
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Something went wrong",
    }
  }
}

export async function updateDeliveryFees(input: {
  ids: number[]
  isDefault: boolean
}) {
  await requirePermission("delivery-fees:manage")

  try {
    // If setting as default, first unset all others
    if (input.isDefault) {
      await db.deliveryFee.updateMany({
        where: {},
        data: { isDefault: false },
      })
    }

    await db.deliveryFee.updateMany({
      where: {
        id: {
          in: input.ids,
        },
      },
      data: {
        isDefault: input.isDefault,
      },
    })

    revalidateTag("delivery-fees")
    revalidateTag("delivery-fee-statistics")

    return {
      data: null,
      error: null,
    }
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Something went wrong",
    }
  }
}

export async function deleteDeliveryFees(input: { ids: number[] }) {
  await requirePermission("delivery-fees:manage")

  try {
    await db.deliveryFee.deleteMany({
      where: {
        id: {
          in: input.ids,
        },
      },
    })

    revalidateTag("delivery-fees")
    revalidateTag("delivery-fee-statistics")

    return {
      data: null,
      error: null,
    }
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Something went wrong",
    }
  }
}

/**
 * Bulk update pricing (fee, returnFee, localFee) for selected delivery fees.
 * Only updates the fields that are explicitly provided (non-undefined).
 */
export async function bulkUpdateDeliveryFeePricing(input: {
  ids?: number[]
  companyId?: number
  fee?: number
  returnFee?: number
  localFee?: number | null
}) {
  await requirePermission("delivery-fees:manage")

  try {
    if (!input.ids?.length && !input.companyId) {
      throw new Error("No delivery fees selected")
    }

    const updateData: Record<string, number | null> = {}
    if (input.fee !== undefined) updateData.fee = input.fee
    if (input.returnFee !== undefined) updateData.returnFee = input.returnFee
    if (input.localFee !== undefined) updateData.localFee = input.localFee

    if (Object.keys(updateData).length === 0) {
      throw new Error("No pricing fields to update")
    }

    const whereClause = input.companyId
      ? { companyId: input.companyId }
      : { id: { in: input.ids! } }

    const result = await db.deliveryFee.updateMany({
      where: whereClause,
      data: updateData,
    })

    revalidateTag("delivery-fees")
    revalidateTag("delivery-fee-statistics")

    return {
      data: { updated: result.count },
      error: null,
    }
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Something went wrong",
    }
  }
}

async function syncWarehouseLocalFeeOverrides(input: {
  cityId: number
  localFee: number
  warehouseIds: number[]
}) {
  const existing = await db.cityWarehousePricingOverride.findMany({
    where: {
      cityId: input.cityId,
      warehouseId: { in: input.warehouseIds },
    },
    select: { warehouseId: true },
  })
  const existingSet = new Set(existing.map((row) => row.warehouseId))

  for (const warehouseId of input.warehouseIds) {
    if (existingSet.has(warehouseId)) {
      await db.cityWarehousePricingOverride.update({
        where: {
          cityId_warehouseId: { cityId: input.cityId, warehouseId },
        },
        data: {
          overrideLocalFee: input.localFee,
          isActive: true,
        },
      })
    } else {
      await db.cityWarehousePricingOverride.create({
        data: {
          cityId: input.cityId,
          warehouseId,
          overrideLocalFee: input.localFee,
          isActive: true,
        },
      })
    }
  }

  const allOverridesForCity = await db.cityWarehousePricingOverride.findMany({
    where: { cityId: input.cityId },
    select: { warehouseId: true },
  })

  const desiredSet = new Set(input.warehouseIds)
  const toDeactivate = allOverridesForCity.filter(
    (row) => !desiredSet.has(row.warehouseId)
  )

  if (toDeactivate.length > 0) {
    await db.cityWarehousePricingOverride.updateMany({
      where: {
        cityId: input.cityId,
        warehouseId: { in: toDeactivate.map((row) => row.warehouseId) },
      },
      data: { isActive: false },
    })
  }
}

async function loadDeliveryFeeWithLinkedWarehouses(deliveryFeeId: number) {
  const fee = await db.deliveryFee.findUnique({
    where: { id: deliveryFeeId },
  })

  if (!fee || !fee.cityId) {
    return fee
  }

  const overrides = await db.cityWarehousePricingOverride.findMany({
    where: {
      cityId: fee.cityId,
      isActive: true,
    },
    select: {
      warehouseId: true,
      warehouse: {
        select: { name: true, city: true },
      },
    },
  })

  return {
    ...fee,
    linkedWarehouses: overrides.map((row) => ({
      warehouseId: row.warehouseId,
      warehouseName: row.warehouse.name,
      warehouseCity: row.warehouse.city,
    })),
  }
}
