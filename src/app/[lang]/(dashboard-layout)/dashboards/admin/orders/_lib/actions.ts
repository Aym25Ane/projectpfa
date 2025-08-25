"use server"

import { revalidateTag } from "next/cache"
import { db } from "@/lib/prisma"
import { getErrorMessage } from "@/lib/handle-error"
import { updateOrderSchema, updateOrdersSchema, deleteOrdersSchema } from "./validations"
import type { UpdateOrderSchema, UpdateOrdersSchema, DeleteOrdersSchema } from "./validations"

export async function updateOrder(input: UpdateOrderSchema) {
  try {
    const validatedInput = updateOrderSchema.parse(input)

    await db.order.update({
      where: { id: validatedInput.id },
      data: {
        ...(validatedInput.status && { status: validatedInput.status }),
        ...(validatedInput.paymentStatus && { paymentStatus: validatedInput.paymentStatus }),
        ...(validatedInput.notes !== undefined && { notes: validatedInput.notes }),
        ...(validatedInput.deliveryPersonId !== undefined && { deliveryPersonId: validatedInput.deliveryPersonId }),
        updatedAt: new Date(),
      },
    })

    revalidateTag("orders")

    return {
      data: null,
      error: null,
    }
  } catch (err) {
    return {
      data: null,
      error: getErrorMessage(err),
    }
  }
}

export async function updateOrders(input: UpdateOrdersSchema) {
  try {
    const validatedInput = updateOrdersSchema.parse(input)

    const updateData: any = {
      updatedAt: new Date(),
    }

    if (validatedInput.status) {
      updateData.status = validatedInput.status
    }

    if (validatedInput.paymentStatus) {
      updateData.paymentStatus = validatedInput.paymentStatus
    }

    await db.order.updateMany({
      where: {
        id: {
          in: validatedInput.ids,
        },
      },
      data: updateData,
    })

    revalidateTag("orders")

    return {
      data: null,
      error: null,
    }
  } catch (err) {
    return {
      data: null,
      error: getErrorMessage(err),
    }
  }
}

export async function deleteOrders(input: DeleteOrdersSchema) {
  try {
    const validatedInput = deleteOrdersSchema.parse(input)

    // First delete order items, then orders
    await db.$transaction(async (tx) => {
      // Delete order items first (due to foreign key constraints)
      await tx.orderItem.deleteMany({
        where: {
          orderId: {
            in: validatedInput.ids,
          },
        },
      })

      // Then delete orders
      await tx.order.deleteMany({
        where: {
          id: {
            in: validatedInput.ids,
          },
        },
      })
    })

    revalidateTag("orders")

    return {
      data: null,
      error: null,
    }
  } catch (err) {
    return {
      data: null,
      error: getErrorMessage(err),
    }
  }
}
