import type { Prisma, PrismaClient } from "@prisma/client"

type DbClient =
  | Prisma.TransactionClient
  | Pick<
      PrismaClient,
      "cityPricingPolicy" | "cityWarehousePricingOverride" | "deliveryFee"
    >

export type ResolvedCityPricing = {
  amount: number
  pricingSource: "CITY_POLICY" | "CITY_WAREHOUSE_OVERRIDE"
  pricingPolicyId: number | null
  isLocal: boolean
  deliveryType: "LOCAL" | "INTER_CITY"
}

export type LegacyFeeReference = {
  id: number
}

function isDefinedNumber(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value)
}

export async function resolveLegacyDeliveryFeeReference(
  db: DbClient,
  input: {
    cityId: number
    deliveryCompanyId?: number | null
  }
): Promise<LegacyFeeReference | null> {
  if (!("deliveryFee" in db) || !db.deliveryFee) {
    return null
  }

  const references = await db.deliveryFee.findMany({
    where: {
      cityId: input.cityId,
      ...(input.deliveryCompanyId
        ? { companyId: input.deliveryCompanyId }
        : { companyId: { not: null } }),
    },
    select: {
      id: true,
      deliveryType: true,
    },
    orderBy: {
      id: "asc",
    },
  })

  const interCity = references.find((row) => row.deliveryType === "INTER_CITY")
  if (interCity) {
    return { id: interCity.id }
  }

  const local = references.find((row) => row.deliveryType === "LOCAL")
  if (local) {
    return { id: local.id }
  }

  return null
}

export async function resolveCityPricingForWarehouse(
  db: DbClient,
  input: {
    cityId: number
    warehouseId: number
    now?: Date
  }
): Promise<ResolvedCityPricing | null> {
  const now = input.now ?? new Date()

  const [override, cityPolicy] = await Promise.all([
    "cityWarehousePricingOverride" in db && db.cityWarehousePricingOverride
      ? db.cityWarehousePricingOverride.findFirst({
          where: {
            cityId: input.cityId,
            warehouseId: input.warehouseId,
            isActive: true,
          },
          select: {
            overrideFee: true,
            overrideLocalFee: true,
          },
          orderBy: {
            updatedAt: "desc",
          },
        })
      : Promise.resolve(null),
    "cityPricingPolicy" in db && db.cityPricingPolicy
      ? db.cityPricingPolicy.findFirst({
          where: {
            cityId: input.cityId,
            isActive: true,
            effectiveFrom: { lte: now },
            OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
          },
          select: {
            id: true,
            baseFee: true,
            localFee: true,
          },
          orderBy: {
            effectiveFrom: "desc",
          },
        })
      : Promise.resolve(null),
  ])

  if (override) {
    if (isDefinedNumber(override.overrideLocalFee)) {
      return {
        amount: override.overrideLocalFee,
        pricingSource: "CITY_WAREHOUSE_OVERRIDE",
        pricingPolicyId: cityPolicy?.id ?? null,
        isLocal: true,
        deliveryType: "LOCAL",
      }
    }

    if (isDefinedNumber(override.overrideFee)) {
      return {
        amount: override.overrideFee,
        pricingSource: "CITY_WAREHOUSE_OVERRIDE",
        pricingPolicyId: cityPolicy?.id ?? null,
        isLocal: true,
        deliveryType: "LOCAL",
      }
    }
  }

  if (!cityPolicy) {
    return null
  }

  return {
    amount: cityPolicy.baseFee,
    pricingSource: "CITY_POLICY",
    pricingPolicyId: cityPolicy.id,
    isLocal: false,
    deliveryType: "INTER_CITY",
  }
}
