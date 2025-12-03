"use server"

import { revalidateTag, unstable_noStore } from "next/cache"

import type {
  CreateWarehouseSchema,
  UpdateWarehouseSchema,
} from "./validations"

import { getErrorMessage } from "@/lib/handle-error"
import { db } from "@/lib/prisma"

export async function createWarehouse(input: CreateWarehouseSchema) {
  unstable_noStore()

  try {
    // Check if any of the selected users are already managing another warehouse
    const existingManagers = await db.user.findMany({
      where: {
        id: { in: input.managerIds },
        managedWarehouseId: { not: null },
      },
      select: { id: true, firstName: true, lastName: true },
    })

    if (existingManagers.length > 0) {
      const names = existingManagers
        .map((m) => `${m.firstName} ${m.lastName}`)
        .join(", ")
      return {
        data: null,
        error: `The following users are already managing other warehouses: ${names}`,
      }
    }

    // Create the warehouse and assign managers
    const warehouse = await db.warehouse.create({
      data: {
        name: input.name,
        address: input.address,
        city: input.city,
        managers: {
          connect: input.managerIds.map((id) => ({ id })),
        },
      },
    })

    // Update users to set their managedWarehouseId
    await db.user.updateMany({
      where: { id: { in: input.managerIds } },
      data: { managedWarehouseId: warehouse.id },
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
    const { id, managerIds, ...updateData } = input

    // If updating managers, check if any new managers are already managing another warehouse
    if (managerIds && managerIds.length > 0) {
      const existingManagers = await db.user.findMany({
        where: {
          id: { in: managerIds },
          managedWarehouseId: { not: null },
          NOT: { managedWarehouseId: id }, // Exclude current warehouse managers
        },
        select: { id: true, firstName: true, lastName: true },
      })

      if (existingManagers.length > 0) {
        const names = existingManagers
          .map((m) => `${m.firstName} ${m.lastName}`)
          .join(", ")
        return {
          data: null,
          error: `The following users are already managing other warehouses: ${names}`,
        }
      }

      // Get current managers
      const currentManagers = await db.user.findMany({
        where: { managedWarehouseId: id },
        select: { id: true },
      })
      const currentManagerIds = currentManagers.map((m) => m.id)

      // Managers to remove (in current but not in new)
      const managersToRemove = currentManagerIds.filter(
        (mid) => !managerIds.includes(mid)
      )

      // Managers to add (in new but not in current)
      const managersToAdd = managerIds.filter(
        (mid) => !currentManagerIds.includes(mid)
      )

      // Remove old managers
      if (managersToRemove.length > 0) {
        await db.user.updateMany({
          where: { id: { in: managersToRemove } },
          data: { managedWarehouseId: null },
        })
      }

      // Add new managers
      if (managersToAdd.length > 0) {
        await db.user.updateMany({
          where: { id: { in: managersToAdd } },
          data: { managedWarehouseId: id },
        })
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
        error:
          "Cannot delete warehouses that have stock. Please transfer stock first.",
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
