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
        isInternal: true,
        _count: {
          select: { deliveryFees: true },
        },
      },
      orderBy: [{ isInternal: "asc" }, { name: "asc" }],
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
// ──────────────────────────────────────────────────────────────────────────────
// CITY VISIBILITY MANAGEMENT
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Get all cities for the delivery company assigned to a warehouse,
 * including their current visibility state for that warehouse.
 */
export async function getWarehouseCityVisibility(warehouseId: number) {
  await requireAnyPermission(["warehouses:manage", "settings:manage"])

  try {
    const warehouse = await db.warehouse.findUnique({
      where: { id: warehouseId },
      select: {
        deliveryCompanyId: true,
        deliveryCompany: { select: { name: true, isInternal: true } },
      },
    })

    if (!warehouse?.deliveryCompanyId) {
      return { data: [], companyName: null, error: null }
    }

    const fees = await db.deliveryFee.findMany({
      where: { companyId: warehouse.deliveryCompanyId },
      select: {
        id: true,
        city: true,
        fee: true,
        localFee: true,
        deliveryType: true,
        warehouses: {
          where: { warehouseId },
          select: { isVisible: true },
        },
      },
      orderBy: { city: "asc" },
    })

    const cities = fees.map((f) => ({
      deliveryFeeId: f.id,
      city: f.city,
      fee: f.fee,
      localFee: f.localFee,
      deliveryType: f.deliveryType,
      // If no junction row yet → default visible
      isVisible: f.warehouses.length === 0 ? true : f.warehouses[0]!.isVisible,
    }))

    return {
      data: cities,
      companyName: warehouse.deliveryCompany?.name ?? null,
      isInternalCompany: warehouse.deliveryCompany?.isInternal ?? false,
      error: null,
    }
  } catch (err) {
    return {
      data: [],
      companyName: null,
      isInternalCompany: false,
      error: getErrorMessage(err),
    }
  }
}

/**
 * Toggle visibility of a specific city (DeliveryFee) for a warehouse.
 * Upserts the DeliveryFeeWarehouse junction row.
 */
export async function toggleWarehouseCityVisibility(input: {
  warehouseId: number
  deliveryFeeId: number
  isVisible: boolean
}) {
  await requireAnyPermission(["warehouses:manage", "settings:manage"])

  try {
    await db.deliveryFeeWarehouse.upsert({
      where: {
        deliveryFeeId_warehouseId: {
          deliveryFeeId: input.deliveryFeeId,
          warehouseId: input.warehouseId,
        },
      },
      create: {
        deliveryFeeId: input.deliveryFeeId,
        warehouseId: input.warehouseId,
        isVisible: input.isVisible,
      },
      update: {
        isVisible: input.isVisible,
      },
    })

    revalidateTag(`warehouse-${input.warehouseId}`)
    revalidateTag("delivery-fees")

    return { error: null }
  } catch (err) {
    return { error: getErrorMessage(err) }
  }
}

/**
 * Bulk-update visibility for all cities of the delivery company assigned
 * to a warehouse (enable all / disable all).
 */
export async function bulkSetWarehouseCityVisibility(input: {
  warehouseId: number
  isVisible: boolean
}) {
  await requireAnyPermission(["warehouses:manage", "settings:manage"])

  try {
    const warehouse = await db.warehouse.findUnique({
      where: { id: input.warehouseId },
      select: { deliveryCompanyId: true },
    })

    if (!warehouse?.deliveryCompanyId) {
      return { error: "Warehouse has no delivery company assigned" }
    }

    const fees = await db.deliveryFee.findMany({
      where: { companyId: warehouse.deliveryCompanyId },
      select: { id: true },
    })

    const allIds = fees.map((f) => f.id)
    if (allIds.length === 0) return { error: null }

    // Step 1: update every existing junction row in a single query (fast, no timeout)
    await db.deliveryFeeWarehouse.updateMany({
      where: {
        warehouseId: input.warehouseId,
        deliveryFeeId: { in: allIds },
      },
      data: { isVisible: input.isVisible },
    })

    // Step 2: create rows for fees that have no junction row yet
    const existing = await db.deliveryFeeWarehouse.findMany({
      where: {
        warehouseId: input.warehouseId,
        deliveryFeeId: { in: allIds },
      },
      select: { deliveryFeeId: true },
    })
    const existingSet = new Set(existing.map((e) => e.deliveryFeeId))
    const missingIds = allIds.filter((id) => !existingSet.has(id))

    if (missingIds.length > 0) {
      await db.deliveryFeeWarehouse.createMany({
        data: missingIds.map((id) => ({
          deliveryFeeId: id,
          warehouseId: input.warehouseId,
          isVisible: input.isVisible,
        })),
        skipDuplicates: true,
      })
    }

    revalidateTag(`warehouse-${input.warehouseId}`)
    revalidateTag("delivery-fees")

    return { error: null }
  } catch (err) {
    return { error: getErrorMessage(err) }
  }
}
