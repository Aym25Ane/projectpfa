"use server"

import { revalidateTag, unstable_noStore } from "next/cache"

import type {
  CreateWarehouseSchema,
  UpdateWarehouseSchema,
} from "./validations"

import { requireAnyPermission, requirePermission } from "@/lib/authorize"
import { getErrorMessage } from "@/lib/handle-error"
import { db } from "@/lib/prisma"

export async function createWarehouse(input: CreateWarehouseSchema) {
  await requirePermission("warehouses:manage")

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
        isVisibleToSeller: input.isVisibleToSeller,
        deliveryCompanyId: input.deliveryCompanyId ?? null,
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
    revalidateTag("delivery-fees") // Revalidate if warehouse has delivery company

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
  await requirePermission("warehouses:manage")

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
    revalidateTag("delivery-fees") // Revalidate delivery fees when warehouse delivery company changes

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
  await requirePermission("warehouses:manage")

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
  await requirePermission("warehouses:manage")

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

export async function updateWarehouseDeliveryCompany(input: {
  warehouseId: number
  deliveryCompanyId: number | null
}) {
  await requireAnyPermission(["warehouses:manage", "settings:manage"])

  unstable_noStore()

  try {
    // If setting a delivery company, verify it exists and is active
    if (input.deliveryCompanyId !== null) {
      const company = await db.deliveryCompany.findUnique({
        where: { id: input.deliveryCompanyId },
        select: { id: true, isActive: true, name: true },
      })

      if (!company) {
        return {
          data: null,
          error: "Delivery company not found",
        }
      }

      if (!company.isActive) {
        return {
          data: null,
          error: `Delivery company "${company.name}" is not active`,
        }
      }
    }

    const warehouse = await db.warehouse.update({
      where: { id: input.warehouseId },
      data: { deliveryCompanyId: input.deliveryCompanyId },
      include: {
        deliveryCompany: {
          select: { id: true, name: true, code: true },
        },
      },
    })

    revalidateTag("warehouses")
    revalidateTag(`warehouse-${input.warehouseId}`)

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

// Get active delivery companies for warehouse forms (server action for client components)
export async function getDeliveryCompaniesForSelect() {
  await requireAnyPermission(["warehouses:view", "settings:view"])

  try {
    const companies = await db.deliveryCompany.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        code: true,
        _count: {
          select: { deliveryFees: true },
        },
      },
      orderBy: { name: "asc" },
    })

    return {
      data: companies,
      error: null,
    }
  } catch (err) {
    return {
      data: [],
      error: getErrorMessage(err),
    }
  }
}
