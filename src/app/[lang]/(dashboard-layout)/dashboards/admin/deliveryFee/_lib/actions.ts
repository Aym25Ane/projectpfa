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

    const deliveryFee = await db.deliveryFee.create({
      data: {
        reference: input.reference,
        city: input.city,
        fee: input.fee,
        localFee: input.localFee ?? null,
        returnFee: input.returnFee,
        deliveryType: input.deliveryType,
        isDefault: input.isDefault,
        // Create warehouse links if provided
        warehouses:
          input.warehouseIds && input.warehouseIds.length > 0
            ? {
                create: input.warehouseIds.map((warehouseId) => ({
                  warehouseId,
                })),
              }
            : undefined,
      },
      include: {
        warehouses: {
          include: {
            warehouse: true,
          },
        },
      },
    })

    revalidateTag("delivery-fees")
    revalidateTag("delivery-fee-statistics")

    return {
      data: deliveryFee,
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

    // Check if city already exists for this delivery type (excluding current record)
    const existingCombination = await db.deliveryFee.findFirst({
      where: {
        city: input.city,
        deliveryType: input.deliveryType,
        id: { not: input.id },
      },
    })

    if (existingCombination) {
      throw new Error(
        "Delivery fee for this city and delivery type already exists"
      )
    }

    // Update delivery fee and manage warehouse relationships
    const deliveryFee = await db.deliveryFee.update({
      where: { id: input.id },
      data: {
        reference: input.reference,
        city: input.city,
        fee: input.fee,
        localFee: input.localFee ?? null,
        returnFee: input.returnFee,
        deliveryType: input.deliveryType,
        isDefault: input.isDefault,
        // Delete all existing warehouse links and create new ones
        warehouses: {
          deleteMany: {},
          create:
            input.warehouseIds && input.warehouseIds.length > 0
              ? input.warehouseIds.map((warehouseId) => ({
                  warehouseId,
                }))
              : [],
        },
      },
      include: {
        warehouses: {
          include: {
            warehouse: true,
          },
        },
      },
    })

    revalidateTag("delivery-fees")
    revalidateTag("delivery-fee-statistics")
    revalidateTag(`delivery-fee-${input.id}`)

    return {
      data: deliveryFee,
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
