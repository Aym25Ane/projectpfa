"use server"

import { revalidateTag, unstable_noStore } from "next/cache"

import type { CreateWarehouseSchema, UpdateWarehouseSchema } from "./validations"

import { getErrorMessage } from "@/lib/handle-error"
import { db } from "@/lib/prisma"

export async function createWarehouse(input: CreateWarehouseSchema) {
  unstable_noStore()

  try {
    // Check if the selected user is already managing another warehouse
    const existingManager = await db.warehouse.findUnique({
      where: { managerId: input.managerId },
    })

    if (existingManager) {
      return {
        data: null,
        error: "This user is already managing another warehouse",
      }
    }

    // Create the warehouse
    const warehouse = await db.warehouse.create({
      data: {
        name: input.name,
        address: input.address,
        city: input.city,
        managerId: input.managerId,
      },
    })

    revalidateTag("warehouses")
    revalidateTag("warehouse-status-counts")
    revalidateTag("available-managers")

    return {
      data: warehouse,
      error: null,
    }
  } catch (err) {
    return {
      data: null,
      error: getErrorMessage(err),
    }
  }
}

export async function updateWarehouse(input: UpdateWarehouseSchema) {
  unstable_noStore()

  try {
    const { id, ...updateData } = input

    // If updating manager, check if the new manager is already managing another warehouse
    if (updateData.managerId) {
      const existingManager = await db.warehouse.findFirst({
        where: {
          managerId: updateData.managerId,
          id: { not: id }, // Exclude current warehouse
        },
      })

      if (existingManager) {
        return {
          data: null,
          error: "This user is already managing another warehouse",
        }
      }
    }

    // Update the warehouse
    const warehouse = await db.warehouse.update({
      where: { id },
      data: updateData,
    })

    revalidateTag("warehouses")
    revalidateTag("warehouse-status-counts")
    revalidateTag("available-managers")

    return {
      data: warehouse,
      error: null,
    }
  } catch (err) {
    return {
      data: null,
      error: getErrorMessage(err),
    }
  }
}

export async function deleteWarehouses(input: { ids: number[] }) {
  unstable_noStore()

  try {
    // Check if any warehouses have stock or orders before deletion
    const warehousesWithStock = await db.warehouseStock.findMany({
      where: {
        warehouseId: { in: input.ids },
        quantity: { gt: 0 },
      },
      select: { warehouseId: true },
    })

    if (warehousesWithStock.length > 0) {
      return {
        data: null,
        error: "Cannot delete warehouses that have stock. Please transfer stock first.",
      }
    }

    const warehousesWithOrders = await db.order.findMany({
      where: {
        fulfillmentWarehouseId: { in: input.ids },
      },
      select: { fulfillmentWarehouseId: true },
      take: 1,
    })

    if (warehousesWithOrders.length > 0) {
      return {
        data: null,
        error: "Cannot delete warehouses that have associated orders.",
      }
    }

    // Delete the warehouses
    await db.warehouse.deleteMany({
      where: { id: { in: input.ids } },
    })

    revalidateTag("warehouses")
    revalidateTag("warehouse-status-counts")
    revalidateTag("available-managers")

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

export async function updateWarehouseStatus(input: {
  ids: number[]
  isActive: boolean
}) {
  unstable_noStore()

  try {
    await db.warehouse.updateMany({
      where: { id: { in: input.ids } },
      data: { isActive: input.isActive },
    })

    revalidateTag("warehouses")
    revalidateTag("warehouse-status-counts")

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
