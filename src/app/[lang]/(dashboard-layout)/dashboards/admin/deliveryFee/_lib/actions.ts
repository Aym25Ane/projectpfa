"use server"

import { revalidateTag } from "next/cache"
import type { z } from "zod"

import { db } from "@/lib/prisma"
import type {
  createDeliveryFeeSchema,
  updateDeliveryFeeSchema,
  deleteDeliveryFeeSchema,
  bulkDeleteDeliveryFeesSchema,
} from "./validations"

export async function createDeliveryFee(
  input: z.infer<typeof createDeliveryFeeSchema>
) {
  try {
    // Check if reference already exists
    const existingRef = await db.deliveryFee.findUnique({
      where: { reference: input.reference },
    })

    if (existingRef) {
      throw new Error("Reference already exists")
    }

    // Check if city-warehouse combination already exists
    const existingCombination = await db.deliveryFee.findFirst({
      where: { 
        city: input.city,
        warehouseId: input.warehouseId ?? null,
      },
    })

    if (existingCombination) {
      throw new Error("Delivery fee for this city and warehouse already exists")
    }

    const deliveryFee = await db.deliveryFee.create({
      data: {
        reference: input.reference,
        city: input.city,
        warehouseId: input.warehouseId ?? null,
        fee: input.fee,
        localFee: input.localFee ?? null,
        returnFee: input.returnFee,
        deliveryType: input.deliveryType,
        isDefault: input.isDefault,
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

    // Check if city-warehouse combination already exists (excluding current record)
    const existingCombination = await db.deliveryFee.findFirst({
      where: { 
        city: input.city,
        warehouseId: input.warehouseId ?? null,
        id: { not: input.id },
      },
    })

    if (existingCombination) {
      throw new Error("Delivery fee for this city and warehouse already exists")
    }

    const deliveryFee = await db.deliveryFee.update({
      where: { id: input.id },
      data: {
        reference: input.reference,
        city: input.city,
        warehouseId: input.warehouseId ?? null,
        fee: input.fee,
        localFee: input.localFee ?? null,
        returnFee: input.returnFee,
        deliveryType: input.deliveryType,
        isDefault: input.isDefault,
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

export async function updateDeliveryFees(input: { ids: number[]; isDefault: boolean }) {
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
