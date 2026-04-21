"use server"

import { revalidateTag, unstable_noStore } from "next/cache"

import type {
  CreateWarehouseSchema,
  UpdateWarehouseSchema,
} from "./validations"

import { requireAnyPermission, requirePermission } from "@/lib/authorize"
import { getErrorMessage } from "@/lib/handle-error"
import { db } from "@/lib/prisma"

export async function findWarehouseNameConflicts(input: {
  name: string
  excludeId?: number
}) {
  await requirePermission("warehouses:view")

  unstable_noStore()

  const name = input.name.trim()
  if (!name) {
    return {
      data: [],
      error: null,
    }
  }

  try {
    const warehouses = await db.warehouse.findMany({
      where: {
        name: {
          equals: name,
          mode: "insensitive",
        },
        ...(input.excludeId ? { id: { not: input.excludeId } } : {}),
      },
      select: {
        id: true,
        name: true,
        city: true,
        isSystem: true,
        systemType: true,
        isActive: true,
      },
      orderBy: {
        id: "asc",
      },
    })

    return {
      data: warehouses,
      error: null,
    }
  } catch (err) {
    return {
      data: [],
      error: getErrorMessage(err),
    }
  }
}

async function getSystemWarehouseError(
  ids: number[],
  action: string
): Promise<string | null> {
  if (ids.length === 0) {
    return null
  }

  const systemWarehouses = await db.warehouse.findMany({
    where: {
      id: { in: ids },
      isSystem: true,
    },
    select: {
      id: true,
      name: true,
      systemType: true,
    },
  })

  if (systemWarehouses.length === 0) {
    return null
  }

  const names = systemWarehouses
    .map((warehouse) => {
      const type = warehouse.systemType ? ` (${warehouse.systemType})` : ""
      return `${warehouse.name}${type}`
    })
    .join(", ")

  return `Cannot ${action} system warehouse(s): ${names}`
}

async function validateDeliveryCompany(
  deliveryCompanyId: number | null | undefined
): Promise<string | null> {
  if (deliveryCompanyId === undefined || deliveryCompanyId === null) {
    return null
  }

  const company = await db.deliveryCompany.findUnique({
    where: { id: deliveryCompanyId },
    select: { id: true, isActive: true, name: true },
  })

  if (!company) {
    return "Delivery company not found"
  }

  if (!company.isActive) {
    return `Delivery company "${company.name}" is not active`
  }

  return null
}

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
        routingPriority: input.routingPriority,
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

    const currentWarehouse = await db.warehouse.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        address: true,
        city: true,
        isActive: true,
        isVisibleToSeller: true,
        isSystem: true,
      },
    })

    if (!currentWarehouse) {
      return {
        data: null,
        error: "Warehouse not found",
      }
    }

    const deliveryCompanyValidationError = await validateDeliveryCompany(
      updateData.deliveryCompanyId
    )
    if (deliveryCompanyValidationError) {
      return {
        data: null,
        error: deliveryCompanyValidationError,
      }
    }

    if (currentWarehouse.isSystem) {
      const blockedFields: string[] = []

      if (managerIds !== undefined) {
        blockedFields.push("managers")
      }

      if (
        updateData.name !== undefined &&
        updateData.name !== currentWarehouse.name
      ) {
        blockedFields.push("name")
      }

      if (
        updateData.address !== undefined &&
        updateData.address !== currentWarehouse.address
      ) {
        blockedFields.push("address")
      }

      if (
        updateData.city !== undefined &&
        updateData.city !== currentWarehouse.city
      ) {
        blockedFields.push("city")
      }

      if (
        updateData.isActive !== undefined &&
        updateData.isActive !== currentWarehouse.isActive
      ) {
        blockedFields.push("active status")
      }

      if (blockedFields.length > 0) {
        return {
          data: null,
          error: `System warehouse updates are restricted. Allowed fields: delivery company, seller visibility, and routing priority. Blocked field(s): ${blockedFields.join(", ")}`,
        }
      }

      if (
        updateData.deliveryCompanyId === undefined &&
        updateData.isVisibleToSeller === undefined &&
        updateData.routingPriority === undefined
      ) {
        return {
          data: currentWarehouse,
          error: null,
        }
      }

      const warehouse = await db.warehouse.update({
        where: { id },
        data: {
          deliveryCompanyId: updateData.deliveryCompanyId,
          isVisibleToSeller: updateData.isVisibleToSeller,
          routingPriority: updateData.routingPriority,
        },
      })

      revalidateTag("warehouses")
      revalidateTag("warehouse-status-counts")
      revalidateTag("delivery-fees")
      revalidateTag("seller-inventory")
      revalidateTag("warehouse-stock")
      revalidateTag(`warehouse-${id}`)

      return {
        data: warehouse,
        error: null,
      }
    }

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
    revalidateTag("seller-inventory")
    revalidateTag("warehouse-stock")
    revalidateTag(`warehouse-${id}`)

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
    const ids = Array.from(
      new Set(
        input.ids.filter(
          (id) => Number.isFinite(id) && Number.isInteger(id) && id > 0
        )
      )
    )

    if (ids.length === 0) {
      return {
        data: null,
        error: "No warehouses selected for deletion.",
      }
    }

    const impact = await getWarehouseDeletionImpactInternal(ids)
    const blocked = impact.filter((entry) => !entry.canHardDelete)

    if (blocked.length > 0) {
      const preview = blocked
        .slice(0, 3)
        .map(
          (entry) =>
            `${entry.name} (#${entry.id}): ${entry.blockingReasons.join(", ")}`
        )
        .join(" | ")

      const suffix =
        blocked.length > 3 ? ` (+${blocked.length - 3} more warehouse(s))` : ""

      return {
        data: null,
        error: `Hard delete is blocked for non-empty warehouses. Archive instead. ${preview}${suffix}`,
      }
    }

    // Delete the warehouses
    await db.warehouse.deleteMany({
      where: { id: { in: ids } },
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

type WarehouseDeletionDependencies = {
  stockRows: number
  stockRowsWithQuantity: number
  stockRowsWithReserved: number
  orders: number
  deliveryOrders: number
  internalDeliveries: number
  stockRequestsAsRequester: number
  stockRequestsAsSource: number
  stockMovementsFrom: number
  stockMovementsTo: number
  posSales: number
  posCartHolds: number
  cashBalances: number
  cashWithdrawals: number
  deliveryPersonnel: number
  cityPolicies: number
  pricingOverrides: number
  trendingScores: number
  barcodes: number
  managedUsers: number
  invitedUsers: number
}

type WarehouseDeletionImpact = {
  id: number
  name: string
  isSystem: boolean
  isActive: boolean
  dependencies: WarehouseDeletionDependencies
  blockingReasons: string[]
  canHardDelete: boolean
}

const EMPTY_WAREHOUSE_DEPENDENCIES: WarehouseDeletionDependencies = {
  stockRows: 0,
  stockRowsWithQuantity: 0,
  stockRowsWithReserved: 0,
  orders: 0,
  deliveryOrders: 0,
  internalDeliveries: 0,
  stockRequestsAsRequester: 0,
  stockRequestsAsSource: 0,
  stockMovementsFrom: 0,
  stockMovementsTo: 0,
  posSales: 0,
  posCartHolds: 0,
  cashBalances: 0,
  cashWithdrawals: 0,
  deliveryPersonnel: 0,
  cityPolicies: 0,
  pricingOverrides: 0,
  trendingScores: 0,
  barcodes: 0,
  managedUsers: 0,
  invitedUsers: 0,
}

function ensureWarehouseImpact(
  map: Map<number, WarehouseDeletionImpact>,
  warehouseId: number
) {
  const entry = map.get(warehouseId)
  if (!entry) {
    return null
  }
  return entry
}

function addDependencyCount(
  map: Map<number, WarehouseDeletionImpact>,
  warehouseId: number,
  key: keyof WarehouseDeletionDependencies,
  count: number
) {
  if (!count) {
    return
  }
  const entry = ensureWarehouseImpact(map, warehouseId)
  if (!entry) {
    return
  }
  entry.dependencies[key] += count
}

function buildBlockingReasons(impact: WarehouseDeletionImpact): string[] {
  const reasons: string[] = []

  if (impact.isSystem) {
    reasons.push("system warehouse")
  }

  const dependencyLabels: Array<[keyof WarehouseDeletionDependencies, string]> =
    [
      ["stockRows", "stock rows"],
      ["stockRowsWithQuantity", "stock rows with quantity > 0"],
      ["stockRowsWithReserved", "stock rows with reserved quantity > 0"],
      ["orders", "orders"],
      ["deliveryOrders", "delivery orders"],
      ["internalDeliveries", "internal deliveries"],
      ["stockRequestsAsRequester", "stock requests as requester"],
      ["stockRequestsAsSource", "stock requests as source"],
      ["stockMovementsFrom", "stock movements from warehouse"],
      ["stockMovementsTo", "stock movements to warehouse"],
      ["posSales", "POS sales"],
      ["posCartHolds", "POS cart holds"],
      ["cashBalances", "cash balance records"],
      ["cashWithdrawals", "cash withdrawals"],
      ["deliveryPersonnel", "delivery personnel"],
      ["cityPolicies", "city routing policies"],
      ["pricingOverrides", "city pricing overrides"],
      ["trendingScores", "trending score rows"],
      ["barcodes", "barcode location rows"],
      ["managedUsers", "managed users"],
      ["invitedUsers", "invited sellers"],
    ]

  for (const [key, label] of dependencyLabels) {
    const value = impact.dependencies[key]
    if (value > 0) {
      reasons.push(`${value} ${label}`)
    }
  }

  return reasons
}

async function getWarehouseDeletionImpactInternal(ids: number[]) {
  const warehouses = await db.warehouse.findMany({
    where: {
      id: {
        in: ids,
      },
    },
    select: {
      id: true,
      name: true,
      isSystem: true,
      isActive: true,
    },
  })

  const impactByWarehouseId = new Map<number, WarehouseDeletionImpact>(
    warehouses.map((warehouse) => [
      warehouse.id,
      {
        id: warehouse.id,
        name: warehouse.name,
        isSystem: warehouse.isSystem,
        isActive: warehouse.isActive,
        dependencies: { ...EMPTY_WAREHOUSE_DEPENDENCIES },
        blockingReasons: [],
        canHardDelete: false,
      },
    ])
  )

  const warehouseIds = warehouses.map((warehouse) => warehouse.id)

  if (warehouseIds.length === 0) {
    return []
  }

  const [
    stockRows,
    stockWithQuantityRows,
    stockWithReservedRows,
    orders,
    deliveryOrders,
    internalDeliveries,
    stockRequestsAsRequester,
    stockRequestsAsSource,
    stockMovementsFrom,
    stockMovementsTo,
    posSales,
    posCartHolds,
    cashBalances,
    cashWithdrawals,
    deliveryPersonnel,
    cityPolicies,
    pricingOverrides,
    trendingScores,
    barcodes,
    managedUsers,
    invitedUsers,
  ] = await Promise.all([
    db.warehouseStock.groupBy({
      by: ["warehouseId"],
      where: {
        warehouseId: {
          in: warehouseIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.warehouseStock.groupBy({
      by: ["warehouseId"],
      where: {
        warehouseId: {
          in: warehouseIds,
        },
        quantity: {
          gt: 0,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.warehouseStock.groupBy({
      by: ["warehouseId"],
      where: {
        warehouseId: {
          in: warehouseIds,
        },
        reservedQuantity: {
          gt: 0,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.order.groupBy({
      by: ["fulfillmentWarehouseId"],
      where: {
        fulfillmentWarehouseId: {
          in: warehouseIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.deliveryOrder.groupBy({
      by: ["warehouseId"],
      where: {
        warehouseId: {
          in: warehouseIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.internalDelivery.groupBy({
      by: ["warehouseId"],
      where: {
        warehouseId: {
          in: warehouseIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.stockRequest.groupBy({
      by: ["requestingWarehouseId"],
      where: {
        requestingWarehouseId: {
          in: warehouseIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.stockRequest.groupBy({
      by: ["sourceWarehouseId"],
      where: {
        sourceWarehouseId: {
          in: warehouseIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.stockMovement.groupBy({
      by: ["fromWarehouseId"],
      where: {
        fromWarehouseId: {
          in: warehouseIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.stockMovement.groupBy({
      by: ["toWarehouseId"],
      where: {
        toWarehouseId: {
          in: warehouseIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.pOSSale.groupBy({
      by: ["warehouseId"],
      where: {
        warehouseId: {
          in: warehouseIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.pOSCartHold.groupBy({
      by: ["warehouseId"],
      where: {
        warehouseId: {
          in: warehouseIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.warehouseCashBalance.findMany({
      where: {
        warehouseId: {
          in: warehouseIds,
        },
      },
      select: {
        warehouseId: true,
      },
    }),
    db.cashWithdrawal.groupBy({
      by: ["warehouseId"],
      where: {
        warehouseId: {
          in: warehouseIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.deliveryPersonnel.groupBy({
      by: ["warehouseId"],
      where: {
        warehouseId: {
          in: warehouseIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.cityWarehousePolicy.groupBy({
      by: ["warehouseId"],
      where: {
        warehouseId: {
          in: warehouseIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.cityWarehousePricingOverride.groupBy({
      by: ["warehouseId"],
      where: {
        warehouseId: {
          in: warehouseIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.productTrendingScore.groupBy({
      by: ["warehouseId"],
      where: {
        warehouseId: {
          in: warehouseIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.barcode.groupBy({
      by: ["warehouseId"],
      where: {
        warehouseId: {
          in: warehouseIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.user.groupBy({
      by: ["managedWarehouseId"],
      where: {
        managedWarehouseId: {
          in: warehouseIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
    db.user.groupBy({
      by: ["invitedByWarehouseId"],
      where: {
        invitedByWarehouseId: {
          in: warehouseIds,
        },
      },
      _count: {
        _all: true,
      },
    }),
  ])

  for (const row of stockRows) {
    addDependencyCount(
      impactByWarehouseId,
      row.warehouseId,
      "stockRows",
      row._count._all
    )
  }
  for (const row of stockWithQuantityRows) {
    addDependencyCount(
      impactByWarehouseId,
      row.warehouseId,
      "stockRowsWithQuantity",
      row._count._all
    )
  }
  for (const row of stockWithReservedRows) {
    addDependencyCount(
      impactByWarehouseId,
      row.warehouseId,
      "stockRowsWithReserved",
      row._count._all
    )
  }
  for (const row of orders) {
    addDependencyCount(
      impactByWarehouseId,
      row.fulfillmentWarehouseId,
      "orders",
      row._count._all
    )
  }
  for (const row of deliveryOrders) {
    addDependencyCount(
      impactByWarehouseId,
      row.warehouseId,
      "deliveryOrders",
      row._count._all
    )
  }
  for (const row of internalDeliveries) {
    addDependencyCount(
      impactByWarehouseId,
      row.warehouseId,
      "internalDeliveries",
      row._count._all
    )
  }
  for (const row of stockRequestsAsRequester) {
    addDependencyCount(
      impactByWarehouseId,
      row.requestingWarehouseId,
      "stockRequestsAsRequester",
      row._count._all
    )
  }
  for (const row of stockRequestsAsSource) {
    if (row.sourceWarehouseId !== null) {
      addDependencyCount(
        impactByWarehouseId,
        row.sourceWarehouseId,
        "stockRequestsAsSource",
        row._count._all
      )
    }
  }
  for (const row of stockMovementsFrom) {
    if (row.fromWarehouseId !== null) {
      addDependencyCount(
        impactByWarehouseId,
        row.fromWarehouseId,
        "stockMovementsFrom",
        row._count._all
      )
    }
  }
  for (const row of stockMovementsTo) {
    if (row.toWarehouseId !== null) {
      addDependencyCount(
        impactByWarehouseId,
        row.toWarehouseId,
        "stockMovementsTo",
        row._count._all
      )
    }
  }
  for (const row of posSales) {
    addDependencyCount(
      impactByWarehouseId,
      row.warehouseId,
      "posSales",
      row._count._all
    )
  }
  for (const row of posCartHolds) {
    addDependencyCount(
      impactByWarehouseId,
      row.warehouseId,
      "posCartHolds",
      row._count._all
    )
  }
  for (const row of cashBalances) {
    addDependencyCount(impactByWarehouseId, row.warehouseId, "cashBalances", 1)
  }
  for (const row of cashWithdrawals) {
    addDependencyCount(
      impactByWarehouseId,
      row.warehouseId,
      "cashWithdrawals",
      row._count._all
    )
  }
  for (const row of deliveryPersonnel) {
    addDependencyCount(
      impactByWarehouseId,
      row.warehouseId,
      "deliveryPersonnel",
      row._count._all
    )
  }
  for (const row of cityPolicies) {
    addDependencyCount(
      impactByWarehouseId,
      row.warehouseId,
      "cityPolicies",
      row._count._all
    )
  }
  for (const row of pricingOverrides) {
    addDependencyCount(
      impactByWarehouseId,
      row.warehouseId,
      "pricingOverrides",
      row._count._all
    )
  }
  for (const row of trendingScores) {
    addDependencyCount(
      impactByWarehouseId,
      row.warehouseId,
      "trendingScores",
      row._count._all
    )
  }
  for (const row of barcodes) {
    if (row.warehouseId !== null) {
      addDependencyCount(
        impactByWarehouseId,
        row.warehouseId,
        "barcodes",
        row._count._all
      )
    }
  }
  for (const row of managedUsers) {
    if (row.managedWarehouseId !== null) {
      addDependencyCount(
        impactByWarehouseId,
        row.managedWarehouseId,
        "managedUsers",
        row._count._all
      )
    }
  }
  for (const row of invitedUsers) {
    if (row.invitedByWarehouseId !== null) {
      addDependencyCount(
        impactByWarehouseId,
        row.invitedByWarehouseId,
        "invitedUsers",
        row._count._all
      )
    }
  }

  const impacts = Array.from(impactByWarehouseId.values()).map((entry) => {
    const blockingReasons = buildBlockingReasons(entry)
    return {
      ...entry,
      blockingReasons,
      canHardDelete: blockingReasons.length === 0,
    }
  })

  return impacts
}

export async function getWarehouseDeletionImpact(input: { ids: number[] }) {
  await requirePermission("warehouses:manage")

  unstable_noStore()

  try {
    const ids = Array.from(
      new Set(
        input.ids.filter(
          (id) => Number.isFinite(id) && Number.isInteger(id) && id > 0
        )
      )
    )

    if (ids.length === 0) {
      return {
        data: [],
        error: null,
      }
    }

    const data = await getWarehouseDeletionImpactInternal(ids)

    return {
      data,
      error: null,
    }
  } catch (err) {
    return {
      data: [],
      error: getErrorMessage(err),
    }
  }
}

export async function archiveWarehouses(input: { ids: number[] }) {
  await requirePermission("warehouses:manage")

  unstable_noStore()

  try {
    const ids = Array.from(
      new Set(
        input.ids.filter(
          (id) => Number.isFinite(id) && Number.isInteger(id) && id > 0
        )
      )
    )

    if (ids.length === 0) {
      return {
        data: { archivedCount: 0 },
        error: "No warehouses selected for archive.",
      }
    }

    const systemWarehouseError = await getSystemWarehouseError(ids, "archive")
    if (systemWarehouseError) {
      return {
        data: { archivedCount: 0 },
        error: systemWarehouseError,
      }
    }

    const result = await db.warehouse.updateMany({
      where: {
        id: {
          in: ids,
        },
      },
      data: {
        isActive: false,
        isVisibleToSeller: false,
      },
    })

    revalidateTag("warehouses")
    revalidateTag("warehouse-status-counts")
    revalidateTag("delivery-fees")
    revalidateTag("seller-inventory")
    revalidateTag("warehouse-stock")

    for (const id of ids) {
      revalidateTag(`warehouse-${id}`)
    }

    return {
      data: { archivedCount: result.count },
      error: null,
    }
  } catch (err) {
    return {
      data: { archivedCount: 0 },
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
    const systemWarehouseError = await getSystemWarehouseError(
      input.ids,
      `${input.isActive ? "activate" : "deactivate"}`
    )
    if (systemWarehouseError) {
      return {
        data: null,
        error: systemWarehouseError,
      }
    }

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
    const deliveryCompanyValidationError = await validateDeliveryCompany(
      input.deliveryCompanyId
    )
    if (deliveryCompanyValidationError) {
      return {
        data: null,
        error: deliveryCompanyValidationError,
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
          select: { cities: true },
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
 * Get all canonical cities mapped to the warehouse delivery company,
 * including current city-policy visibility/eligibility for the warehouse.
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
      return {
        data: [],
        companyName: null,
        isInternalCompany: false,
        error: null,
      }
    }

    const companyCities = await db.deliveryCompanyCity.findMany({
      where: {
        companyId: warehouse.deliveryCompanyId,
        isActive: true,
        city: {
          isActive: true,
        },
      },
      select: {
        cityId: true,
        city: {
          select: {
            name: true,
          },
        },
      },
      orderBy: {
        city: {
          name: "asc",
        },
      },
    })

    const mappedCompanyCities = companyCities.filter(
      (entry): entry is { cityId: number; city: { name: string } } =>
        entry.cityId !== null && entry.city !== null
    )

    const cityIds = mappedCompanyCities.map((entry) => entry.cityId)
    const policies = cityIds.length
      ? await db.cityWarehousePolicy.findMany({
          where: {
            warehouseId,
            cityId: { in: cityIds },
          },
          select: {
            cityId: true,
            isVisible: true,
            isEligible: true,
            priority: true,
          },
        })
      : []

    const overlapPolicies = cityIds.length
      ? await db.cityWarehousePolicy.findMany({
          where: {
            cityId: { in: cityIds },
            warehouseId: { not: warehouseId },
            isVisible: true,
            isEligible: true,
          },
          select: {
            cityId: true,
          },
        })
      : []

    const policyByCityId = new Map(policies.map((row) => [row.cityId, row]))
    const overlapByCityId = overlapPolicies.reduce((acc, row) => {
      acc.set(row.cityId, (acc.get(row.cityId) ?? 0) + 1)
      return acc
    }, new Map<number, number>())

    const cities = mappedCompanyCities.map((entry) => {
      const policy = policyByCityId.get(entry.cityId)
      return {
        cityId: entry.cityId,
        city: entry.city.name,
        mapped: Boolean(policy && (policy.isVisible || policy.isEligible)),
        isVisible: policy?.isVisible ?? true,
        isEligible: policy?.isEligible ?? true,
        priority: policy?.priority ?? 0,
        otherEligibleWarehouses: overlapByCityId.get(entry.cityId) ?? 0,
      }
    })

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

export async function getWarehouseRoutingMappingPage(input: {
  warehouseId: number
  page: number
  pageSize: number
  search?: string
}) {
  await requireAnyPermission(["warehouses:manage", "settings:manage"])

  try {
    const warehouse = await db.warehouse.findUnique({
      where: { id: input.warehouseId },
      select: {
        deliveryCompanyId: true,
        deliveryCompany: { select: { name: true, isInternal: true } },
      },
    })

    if (!warehouse?.deliveryCompanyId) {
      return {
        data: [],
        companyName: null,
        isInternalCompany: false,
        page: 1,
        pageSize: 0,
        total: 0,
        hasMore: false,
        error: null,
      }
    }

    const page = Number.isFinite(input.page) ? Math.max(1, input.page) : 1
    const pageSize = Number.isFinite(input.pageSize)
      ? Math.min(200, Math.max(10, Math.trunc(input.pageSize)))
      : 80
    const search = input.search?.trim() ?? ""

    const where = {
      companyId: warehouse.deliveryCompanyId,
      isActive: true,
      city: {
        isActive: true,
        ...(search
          ? {
              name: {
                contains: search,
                mode: "insensitive" as const,
              },
            }
          : {}),
      },
    }

    const [total, companyCities] = await Promise.all([
      db.deliveryCompanyCity.count({
        where,
      }),
      db.deliveryCompanyCity.findMany({
        where,
        select: {
          cityId: true,
          city: {
            select: {
              name: true,
            },
          },
        },
        distinct: ["cityId"],
        orderBy: {
          city: {
            name: "asc",
          },
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ])

    const mappedCompanyCities = companyCities.filter(
      (entry): entry is { cityId: number; city: { name: string } } =>
        entry.cityId !== null && entry.city !== null
    )

    const cityIds = mappedCompanyCities.map((entry) => entry.cityId)

    const [policies, overlapPolicies] = await Promise.all([
      cityIds.length
        ? db.cityWarehousePolicy.findMany({
            where: {
              warehouseId: input.warehouseId,
              cityId: { in: cityIds },
            },
            select: {
              cityId: true,
              isVisible: true,
              isEligible: true,
              priority: true,
            },
          })
        : Promise.resolve([]),
      cityIds.length
        ? db.cityWarehousePolicy.findMany({
            where: {
              cityId: { in: cityIds },
              warehouseId: { not: input.warehouseId },
              isVisible: true,
              isEligible: true,
            },
            select: {
              cityId: true,
            },
          })
        : Promise.resolve([]),
    ])

    const policyByCityId = new Map(policies.map((row) => [row.cityId, row]))
    const overlapByCityId = overlapPolicies.reduce((acc, row) => {
      acc.set(row.cityId, (acc.get(row.cityId) ?? 0) + 1)
      return acc
    }, new Map<number, number>())

    const data = mappedCompanyCities.map((entry) => {
      const policy = policyByCityId.get(entry.cityId)
      return {
        cityId: entry.cityId,
        city: entry.city.name,
        mapped: Boolean(policy && (policy.isVisible || policy.isEligible)),
        isVisible: policy?.isVisible ?? true,
        isEligible: policy?.isEligible ?? true,
        priority: policy?.priority ?? 0,
        otherEligibleWarehouses: overlapByCityId.get(entry.cityId) ?? 0,
      }
    })

    return {
      data,
      companyName: warehouse.deliveryCompany?.name ?? null,
      isInternalCompany: warehouse.deliveryCompany?.isInternal ?? false,
      page,
      pageSize,
      total,
      hasMore: page * pageSize < total,
      error: null,
    }
  } catch (err) {
    return {
      data: [],
      companyName: null,
      isInternalCompany: false,
      page: 1,
      pageSize: 0,
      total: 0,
      hasMore: false,
      error: getErrorMessage(err),
    }
  }
}

export async function saveWarehouseCityRoutingPolicies(input: {
  warehouseId: number
  policies: Array<{
    cityId: number
    mapped: boolean
    isVisible: boolean
    isEligible: boolean
    priority: number
  }>
}) {
  await requireAnyPermission(["warehouses:manage", "settings:manage"])

  try {
    const warehouse = await db.warehouse.findUnique({
      where: { id: input.warehouseId },
      select: {
        id: true,
        deliveryCompanyId: true,
      },
    })

    if (!warehouse?.deliveryCompanyId) {
      return { data: null, error: "Warehouse has no delivery company assigned" }
    }

    const companyCities = await db.deliveryCompanyCity.findMany({
      where: {
        companyId: warehouse.deliveryCompanyId,
        isActive: true,
        city: {
          isActive: true,
        },
      },
      select: {
        cityId: true,
      },
    })

    const mappedCityIds = companyCities
      .map((entry) => entry.cityId)
      .filter((cityId): cityId is number => cityId !== null)

    const citySet = new Set(mappedCityIds)
    const sanitized = Array.from(
      new Map(
        input.policies
          .filter((policy) => citySet.has(policy.cityId))
          .map((policy) => [policy.cityId, policy])
      ).values()
    )

    if (!sanitized.length) {
      return {
        data: { updated: 0 },
        error: null,
      }
    }

    let updatedCount = 0
    let unmappedCount = 0

    await db.$transaction(async (tx) => {
      for (const policy of sanitized) {
        const mapped = Boolean(policy.mapped)

        await tx.cityWarehousePolicy.upsert({
          where: {
            cityId_warehouseId: {
              cityId: policy.cityId,
              warehouseId: input.warehouseId,
            },
          },
          create: {
            cityId: policy.cityId,
            warehouseId: input.warehouseId,
            isVisible: mapped ? policy.isVisible : false,
            isEligible: mapped ? policy.isEligible : false,
            priority: mapped
              ? Math.max(0, Math.trunc(policy.priority || 0))
              : 0,
          },
          update: {
            isVisible: mapped ? policy.isVisible : false,
            isEligible: mapped ? policy.isEligible : false,
            priority: mapped
              ? Math.max(0, Math.trunc(policy.priority || 0))
              : 0,
          },
        })

        if (mapped) {
          updatedCount += 1
        } else {
          unmappedCount += 1
        }
      }
    })

    revalidateTag(`warehouse-${input.warehouseId}`)
    revalidateTag("warehouses")
    revalidateTag("warehouse-status-counts")
    revalidateTag("cities")

    return {
      data: { updated: updatedCount, removed: unmappedCount },
      error: null,
    }
  } catch (err) {
    return {
      data: null,
      error: getErrorMessage(err),
    }
  }
}

/**
 * Toggle visibility of a canonical city for a warehouse.
 * Upserts the CityWarehousePolicy row.
 */
export async function toggleWarehouseCityVisibility(input: {
  warehouseId: number
  cityId: number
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

    const cityMapping = await db.deliveryCompanyCity.findFirst({
      where: {
        companyId: warehouse.deliveryCompanyId,
        cityId: input.cityId,
        isActive: true,
        city: {
          isActive: true,
        },
      },
      select: { id: true },
    })

    if (!cityMapping) {
      return {
        error:
          "City is not mapped to this warehouse delivery company or is inactive",
      }
    }

    await db.cityWarehousePolicy.upsert({
      where: {
        cityId_warehouseId: {
          cityId: input.cityId,
          warehouseId: input.warehouseId,
        },
      },
      create: {
        cityId: input.cityId,
        warehouseId: input.warehouseId,
        isVisible: input.isVisible,
        isEligible: true,
        priority: 0,
      },
      update: {
        isVisible: input.isVisible,
      },
    })

    revalidateTag(`warehouse-${input.warehouseId}`)
    revalidateTag("cities")

    return { error: null }
  } catch (err) {
    return { error: getErrorMessage(err) }
  }
}

export async function toggleWarehouseCityEligibility(input: {
  warehouseId: number
  cityId: number
  isEligible: boolean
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

    const cityMapping = await db.deliveryCompanyCity.findFirst({
      where: {
        companyId: warehouse.deliveryCompanyId,
        cityId: input.cityId,
        isActive: true,
        city: {
          isActive: true,
        },
      },
      select: { id: true },
    })

    if (!cityMapping) {
      return {
        error:
          "City is not mapped to this warehouse delivery company or is inactive",
      }
    }

    await db.cityWarehousePolicy.upsert({
      where: {
        cityId_warehouseId: {
          cityId: input.cityId,
          warehouseId: input.warehouseId,
        },
      },
      create: {
        cityId: input.cityId,
        warehouseId: input.warehouseId,
        isVisible: true,
        isEligible: input.isEligible,
        priority: 0,
      },
      update: {
        isEligible: input.isEligible,
      },
    })

    revalidateTag(`warehouse-${input.warehouseId}`)
    revalidateTag("cities")

    return { error: null }
  } catch (err) {
    return { error: getErrorMessage(err) }
  }
}

export async function updateWarehouseCityPriority(input: {
  warehouseId: number
  cityId: number
  priority: number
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

    const cityMapping = await db.deliveryCompanyCity.findFirst({
      where: {
        companyId: warehouse.deliveryCompanyId,
        cityId: input.cityId,
        isActive: true,
        city: {
          isActive: true,
        },
      },
      select: { id: true },
    })

    if (!cityMapping) {
      return {
        error:
          "City is not mapped to this warehouse delivery company or is inactive",
      }
    }

    const safePriority = Number.isFinite(input.priority)
      ? Math.max(0, Math.trunc(input.priority))
      : 0

    await db.cityWarehousePolicy.upsert({
      where: {
        cityId_warehouseId: {
          cityId: input.cityId,
          warehouseId: input.warehouseId,
        },
      },
      create: {
        cityId: input.cityId,
        warehouseId: input.warehouseId,
        isVisible: true,
        isEligible: true,
        priority: safePriority,
      },
      update: {
        priority: safePriority,
      },
    })

    revalidateTag(`warehouse-${input.warehouseId}`)
    revalidateTag("cities")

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

    const companyCities = await db.deliveryCompanyCity.findMany({
      where: {
        companyId: warehouse.deliveryCompanyId,
        isActive: true,
        city: {
          isActive: true,
        },
      },
      select: { cityId: true },
    })

    const allIds = companyCities
      .map((city) => city.cityId)
      .filter((cityId): cityId is number => cityId !== null)

    if (allIds.length === 0) return { error: null }

    // Step 1: update every existing policy row in a single query
    await db.cityWarehousePolicy.updateMany({
      where: {
        warehouseId: input.warehouseId,
        cityId: { in: allIds },
      },
      data: { isVisible: input.isVisible },
    })

    // Step 2: create rows for cities that have no policy row yet
    const existing = await db.cityWarehousePolicy.findMany({
      where: {
        warehouseId: input.warehouseId,
        cityId: { in: allIds },
      },
      select: { cityId: true },
    })
    const existingSet = new Set(existing.map((e) => e.cityId))
    const missingIds = allIds.filter((id) => !existingSet.has(id))

    if (missingIds.length > 0) {
      await db.cityWarehousePolicy.createMany({
        data: missingIds.map((id) => ({
          cityId: id,
          warehouseId: input.warehouseId,
          isVisible: input.isVisible,
        })),
        skipDuplicates: true,
      })
    }

    revalidateTag(`warehouse-${input.warehouseId}`)
    revalidateTag("cities")

    return { error: null }
  } catch (err) {
    return { error: getErrorMessage(err) }
  }
}
