import type { Prisma, PrismaClient } from "@prisma/client"

import {
  getWarehousePolicyMapForCity,
  resolveCityPricingForWarehouse,
  resolveLegacyDeliveryFeeReference,
} from "@/lib/city-routing-policy"
import { normalizeCityName } from "@/lib/city-domain"

type DbClient =
  | Prisma.TransactionClient
  | Pick<
      PrismaClient,
      | "city"
      | "warehouse"
      | "warehouseStock"
      | "deliveryFee"
      | "cityPricingPolicy"
      | "cityWarehousePricingOverride"
      | "cityWarehousePolicy"
    >

function isDefinedNumber(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value)
}

function getCityPolicyPriority(
  policyMap: Map<
    number,
    {
      isVisible: boolean
      isEligible: boolean
      priority: number
    }
  >,
  warehouseId: number
) {
  const policy = policyMap.get(warehouseId)
  if (!policy) {
    return Number.POSITIVE_INFINITY
  }

  return policy.priority
}

function isWarehouseLinkedForLocalFee(
  policyMap: Map<
    number,
    {
      isVisible: boolean
      isEligible: boolean
      priority: number
    }
  >,
  warehouseId: number
) {
  const policy = policyMap.get(warehouseId)
  if (!policy) {
    return false
  }

  return policy.isVisible && policy.isEligible
}

function isWarehouseLocalToDestination(
  warehouseCity: string,
  destinationCityNormalizedName: string
) {
  const normalizedWarehouseCity = normalizeCityName(warehouseCity)

  return (
    normalizedWarehouseCity.length > 0 &&
    normalizedWarehouseCity === destinationCityNormalizedName
  )
}

export type RouteOrderItemInput = {
  variantAssignmentId: number
  quantity: number
}

export type RouteOrderResolution = {
  destinationCityId: number
  destinationCityName: string
  warehouseId: number
  warehouseName: string
  pricingPolicyId: number | null
  pricingSource: "CITY_POLICY" | "CITY_WAREHOUSE_OVERRIDE"
  deliveryFeeId: number
  deliveryFeeAmount: number
  deliveryType: "LOCAL" | "INTER_CITY"
  isLocal: boolean
  items: Array<{
    variantAssignmentId: number
    warehouseStockId: number
    productId: number
    costPrice: number
    availableQuantity: number
  }>
}

function aggregateRequestedItems(items: RouteOrderItemInput[]) {
  const requested = new Map<number, number>()

  for (const item of items) {
    if (item.quantity <= 0) continue
    requested.set(
      item.variantAssignmentId,
      (requested.get(item.variantAssignmentId) ?? 0) + item.quantity
    )
  }

  return requested
}

export async function resolveOrderRoute(
  db: DbClient,
  input: {
    destinationCityId: number
    items: RouteOrderItemInput[]
    sellerScoped?: boolean
    preferredWarehouseId?: number
    allowedWarehouseIds?: number[]
    stockCredits?: Array<{
      warehouseId: number
      variantAssignmentId: number
      quantity: number
    }>
  }
): Promise<RouteOrderResolution | null> {
  const now = new Date()
  const allowedWarehouseIds = Array.from(
    new Set((input.allowedWarehouseIds ?? []).filter((id) => id > 0))
  )

  const destinationCity = await db.city.findUnique({
    where: { id: input.destinationCityId },
    select: {
      id: true,
      name: true,
      normalizedName: true,
      isActive: true,
    },
  })

  if (!destinationCity || !destinationCity.isActive) {
    return null
  }

  const requestedItems = aggregateRequestedItems(input.items)
  const requestedVariantIds = Array.from(requestedItems.keys())

  const activeCityPolicy = await db.cityPricingPolicy.findFirst({
    where: {
      cityId: input.destinationCityId,
      isActive: true,
      effectiveFrom: { lte: now },
      OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
    },
    select: {
      localFee: true,
    },
    orderBy: {
      effectiveFrom: "desc",
    },
  })

  const cityLocalFee = isDefinedNumber(activeCityPolicy?.localFee)
    ? activeCityPolicy.localFee
    : null

  const warehouses = await db.warehouse.findMany({
    where: {
      isActive: true,
      ...(input.sellerScoped
        ? allowedWarehouseIds.length > 0
          ? {
              OR: [
                { isVisibleToSeller: true },
                { id: { in: allowedWarehouseIds } },
              ],
            }
          : {
              isVisibleToSeller: true,
            }
        : {}),
    },
    select: {
      id: true,
      name: true,
      city: true,
      deliveryCompanyId: true,
      routingPriority: true,
    },
    orderBy: {
      id: "asc",
    },
  })

  if (!warehouses.length) {
    return null
  }

  const sortedWarehouses = input.preferredWarehouseId
    ? [...warehouses].sort((a, b) => {
        const aPreferred = a.id === input.preferredWarehouseId ? 0 : 1
        const bPreferred = b.id === input.preferredWarehouseId ? 0 : 1
        if (aPreferred !== bPreferred) {
          return aPreferred - bPreferred
        }
        return a.id - b.id
      })
    : warehouses

  const warehouseIds = sortedWarehouses.map((warehouse) => warehouse.id)

  const [stockRows, warehousePolicyMapForCity] = await Promise.all([
    requestedVariantIds.length
      ? db.warehouseStock.findMany({
          where: {
            warehouseId: { in: warehouseIds },
            productVariantAssignmentId: { in: requestedVariantIds },
          },
          select: {
            id: true,
            warehouseId: true,
            productVariantAssignmentId: true,
            quantity: true,
            reservedQuantity: true,
            productVariantAssignment: {
              select: {
                productId: true,
                product: {
                  select: {
                    sellingPrice: true,
                  },
                },
              },
            },
          },
        })
      : Promise.resolve([]),
    getWarehousePolicyMapForCity(db, {
      cityId: input.destinationCityId,
      warehouseIds,
    }),
  ])

  const eligibleWarehouses = warehousePolicyMapForCity.size
    ? new Set(
        Array.from(warehousePolicyMapForCity.entries())
          .filter(([, policy]) => policy.isVisible && policy.isEligible)
          .map(([warehouseId]) => warehouseId)
      )
    : null

  const stockByWarehouseAndVariant = new Map<
    string,
    (typeof stockRows)[number]
  >()
  for (const stock of stockRows) {
    stockByWarehouseAndVariant.set(
      `${stock.warehouseId}:${stock.productVariantAssignmentId}`,
      stock
    )
  }

  const stockCreditByWarehouseAndVariant = new Map<string, number>()
  for (const credit of input.stockCredits ?? []) {
    if (
      credit.warehouseId <= 0 ||
      credit.variantAssignmentId <= 0 ||
      credit.quantity <= 0
    ) {
      continue
    }

    const key = `${credit.warehouseId}:${credit.variantAssignmentId}`
    stockCreditByWarehouseAndVariant.set(
      key,
      (stockCreditByWarehouseAndVariant.get(key) ?? 0) + credit.quantity
    )
  }

  let bestRoute: RouteOrderResolution | null = null
  let bestRank: [number, number, number, number, number, number] | null = null

  for (const warehouse of sortedWarehouses) {
    if (eligibleWarehouses && !eligibleWarehouses.has(warehouse.id)) {
      continue
    }

    const legacyDeliveryFeeRef = await resolveLegacyDeliveryFeeReference(db, {
      cityId: input.destinationCityId,
      deliveryCompanyId: warehouse.deliveryCompanyId,
    })
    if (!legacyDeliveryFeeRef) {
      continue
    }

    const selectedPricing = await resolveCityPricingForWarehouse(db, {
      cityId: input.destinationCityId,
      warehouseId: warehouse.id,
    })

    if (!selectedPricing) {
      continue
    }

    const isLinkedWarehouse = isWarehouseLinkedForLocalFee(
      warehousePolicyMapForCity,
      warehouse.id
    )

    const effectivePricing =
      selectedPricing.pricingSource === "CITY_POLICY" &&
      isLinkedWarehouse &&
      isWarehouseLocalToDestination(
        warehouse.city,
        destinationCity.normalizedName
      ) &&
      cityLocalFee !== null
        ? {
            ...selectedPricing,
            amount: cityLocalFee,
            isLocal: true,
            deliveryType: "LOCAL" as const,
          }
        : selectedPricing

    const resolvedItems: RouteOrderResolution["items"] = []
    let canFulfillAll = true

    for (const [
      variantAssignmentId,
      requestedQty,
    ] of requestedItems.entries()) {
      const stock = stockByWarehouseAndVariant.get(
        `${warehouse.id}:${variantAssignmentId}`
      )

      if (!stock) {
        canFulfillAll = false
        break
      }

      const stockCredit =
        stockCreditByWarehouseAndVariant.get(
          `${warehouse.id}:${variantAssignmentId}`
        ) ?? 0
      const availableQuantity =
        stock.quantity - stock.reservedQuantity + stockCredit
      if (availableQuantity < requestedQty) {
        canFulfillAll = false
        break
      }

      resolvedItems.push({
        variantAssignmentId,
        warehouseStockId: stock.id,
        productId: stock.productVariantAssignment.productId,
        costPrice: stock.productVariantAssignment.product.sellingPrice,
        availableQuantity,
      })
    }

    if (!canFulfillAll) {
      continue
    }

    const cityPolicyPriority = getCityPolicyPriority(
      warehousePolicyMapForCity,
      warehouse.id
    )

    const rank: [number, number, number, number, number, number] = [
      effectivePricing.isLocal ? 0 : 1,
      cityPolicyPriority,
      warehouse.routingPriority,
      effectivePricing.amount,
      input.preferredWarehouseId === warehouse.id ? 0 : 1,
      warehouse.id,
    ]

    if (
      !bestRank ||
      rank[0] < bestRank[0] ||
      (rank[0] === bestRank[0] && rank[1] < bestRank[1]) ||
      (rank[0] === bestRank[0] &&
        rank[1] === bestRank[1] &&
        rank[2] < bestRank[2]) ||
      (rank[0] === bestRank[0] &&
        rank[1] === bestRank[1] &&
        rank[2] === bestRank[2] &&
        rank[3] < bestRank[3]) ||
      (rank[0] === bestRank[0] &&
        rank[1] === bestRank[1] &&
        rank[2] === bestRank[2] &&
        rank[3] === bestRank[3] &&
        rank[4] < bestRank[4]) ||
      (rank[0] === bestRank[0] &&
        rank[1] === bestRank[1] &&
        rank[2] === bestRank[2] &&
        rank[3] === bestRank[3] &&
        rank[4] === bestRank[4] &&
        rank[5] < bestRank[5])
    ) {
      bestRank = rank
      bestRoute = {
        destinationCityId: destinationCity.id,
        destinationCityName: destinationCity.name,
        warehouseId: warehouse.id,
        warehouseName: warehouse.name,
        pricingPolicyId: selectedPricing.pricingPolicyId,
        pricingSource: selectedPricing.pricingSource,
        deliveryFeeId: legacyDeliveryFeeRef.id,
        deliveryFeeAmount: effectivePricing.amount,
        deliveryType: effectivePricing.deliveryType,
        isLocal: effectivePricing.isLocal,
        items: resolvedItems,
      }
    }
  }

  return bestRoute
}
