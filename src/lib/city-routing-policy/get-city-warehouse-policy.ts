import type { Prisma, PrismaClient } from "@prisma/client"

type DbClient =
  | Prisma.TransactionClient
  | Pick<PrismaClient, "cityWarehousePolicy">

export type CityWarehousePolicySnapshot = {
  isVisible: boolean
  isEligible: boolean
  priority: number
}

export async function getWarehousePolicyMapForCity(
  db: DbClient,
  input: {
    cityId: number
    warehouseIds?: number[]
  }
): Promise<Map<number, CityWarehousePolicySnapshot>> {
  if (!("cityWarehousePolicy" in db) || !db.cityWarehousePolicy) {
    return new Map()
  }

  const rows = await db.cityWarehousePolicy.findMany({
    where: {
      cityId: input.cityId,
      ...(input.warehouseIds?.length
        ? { warehouseId: { in: input.warehouseIds } }
        : {}),
    },
    select: {
      warehouseId: true,
      isVisible: true,
      isEligible: true,
      priority: true,
    },
  })

  return new Map(
    rows.map((row) => [
      row.warehouseId,
      {
        isVisible: row.isVisible,
        isEligible: row.isEligible,
        priority: row.priority ?? 0,
      },
    ])
  )
}

export async function getEligibleWarehouseSetForCity(
  db: DbClient,
  input: {
    cityId: number
    warehouseIds?: number[]
  }
): Promise<Set<number> | null> {
  const policyMap = await getWarehousePolicyMapForCity(db, input)
  if (!policyMap.size) {
    return null
  }

  const eligibleIds = Array.from(policyMap.entries())
    .filter(([, policy]) => policy.isVisible && policy.isEligible)
    .map(([warehouseId]) => warehouseId)

  return new Set(eligibleIds)
}
