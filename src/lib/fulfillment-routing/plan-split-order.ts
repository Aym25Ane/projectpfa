import type { Prisma, PrismaClient } from "@prisma/client"

import { getWarehousePolicyMapForCity } from "@/lib/city-routing-policy"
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

export type SplitOrderItemInput = {
  variantAssignmentId: number
  quantity: number
  sellingPrice?: number
}

export type SplitOrderPlanFailureReason =
  | "INVALID_CITY"
  | "EMPTY_ITEMS"
  | "NO_ELIGIBLE_WAREHOUSES"
  | "INSUFFICIENT_STOCK"
  | "SPLIT_LIMIT_EXCEEDED"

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

type AggregatedRequestedItem = {
  variantAssignmentId: number
  quantity: number
  sellingPrice?: number
}

type CandidateWarehouse = {
  id: number
  name: string
  routingPriority: number
  rank: [number, number, number, number, number]
  pricingPolicyId: number | null
  pricingSource: "CITY_POLICY" | "CITY_WAREHOUSE_OVERRIDE"
  deliveryFeeId: number
  deliveryFeeAmount: number
  deliveryType: "LOCAL" | "INTER_CITY"
  isLocal: boolean
}

type StockRow = {
  id: number
  warehouseId: number
  productVariantAssignmentId: number
  quantity: number
  reservedQuantity: number
  productVariantAssignment: {
    productId: number
    product: {
      sellingPrice: number
    }
  }
}

export type SplitOrderPlanOrderItem = {
  variantAssignmentId: number
  quantity: number
  warehouseStockId: number
  productId: number
  costPrice: number
  availableQuantity: number
  sellingPrice: number | null
  lineTotal: number | null
}

export type SplitOrderPlanOrder = {
  warehouseId: number
  warehouseName: string
  pricingPolicyId: number | null
  pricingSource: "CITY_POLICY" | "CITY_WAREHOUSE_OVERRIDE"
  deliveryFeeId: number
  deliveryFeeAmount: number
  deliveryType: "LOCAL" | "INTER_CITY"
  isLocal: boolean
  items: SplitOrderPlanOrderItem[]
  itemCount: number
  itemsSubtotal: number | null
  orderTotal: number | null
}

export type SplitOrderPlanResult =
  | {
      success: true
      destinationCityId: number
      destinationCityName: string
      orders: SplitOrderPlanOrder[]
      splitCount: number
      totalDeliveryFee: number
      totalItemsSubtotal: number | null
      grandTotal: number | null
    }
  | {
      success: false
      reason: SplitOrderPlanFailureReason
      destinationCityId?: number
      destinationCityName?: string
      message: string
      unassignedItems?: Array<{
        variantAssignmentId: number
        quantity: number
      }>
    }

function isDefinedNumber(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value)
}

function aggregateRequestedItems(
  items: SplitOrderItemInput[]
): AggregatedRequestedItem[] {
  const byVariant = new Map<number, AggregatedRequestedItem>()

  for (const item of items) {
    if (item.quantity <= 0) continue

    const existing = byVariant.get(item.variantAssignmentId)
    if (!existing) {
      byVariant.set(item.variantAssignmentId, {
        variantAssignmentId: item.variantAssignmentId,
        quantity: item.quantity,
        sellingPrice: isDefinedNumber(item.sellingPrice)
          ? item.sellingPrice
          : undefined,
      })
      continue
    }

    existing.quantity += item.quantity
    if (
      !isDefinedNumber(existing.sellingPrice) &&
      isDefinedNumber(item.sellingPrice)
    ) {
      existing.sellingPrice = item.sellingPrice
    }
  }

  return Array.from(byVariant.values())
}

function compareRank(
  a: [number, number, number, number, number],
  b: [number, number, number, number, number]
) {
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] < b[i]) return -1
    if (a[i] > b[i]) return 1
  }
  return 0
}

export async function planSplitOrderRoutes(
  db: DbClient,
  input: {
    destinationCityId: number
    items: SplitOrderItemInput[]
    sellerScoped?: boolean
    maxSplitOrders?: number
    allowedWarehouseIds?: number[]
    stockCredits?: Array<{
      warehouseId: number
      variantAssignmentId: number
      quantity: number
    }>
  }
): Promise<SplitOrderPlanResult> {
  const now = new Date()
  const maxSplitOrders =
    typeof input.maxSplitOrders === "number" && input.maxSplitOrders > 0
      ? Math.floor(input.maxSplitOrders)
      : 3
  const allowedWarehouseIds = Array.from(
    new Set((input.allowedWarehouseIds ?? []).filter((id) => id > 0))
  )

  const requestedItems = aggregateRequestedItems(input.items)
  if (!requestedItems.length) {
    return {
      success: false,
      reason: "EMPTY_ITEMS",
      message: "At least one item is required to generate a split plan.",
    }
  }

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
    return {
      success: false,
      reason: "INVALID_CITY",
      message: "Selected delivery city is not active.",
    }
  }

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
    return {
      success: false,
      reason: "NO_ELIGIBLE_WAREHOUSES",
      destinationCityId: destinationCity.id,
      destinationCityName: destinationCity.name,
      message: "No active warehouses are available for routing.",
    }
  }

  const warehouseIds = warehouses.map((warehouse) => warehouse.id)

  const [cityPolicyMap, activeCityPolicy, deliveryFeeRefs, overrides] =
    await Promise.all([
      getWarehousePolicyMapForCity(db, {
        cityId: destinationCity.id,
        warehouseIds,
      }),
      db.cityPricingPolicy.findFirst({
        where: {
          cityId: destinationCity.id,
          isActive: true,
          effectiveFrom: { lte: now },
          OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
        },
        select: {
          id: true,
          localFee: true,
          baseFee: true,
        },
        orderBy: {
          effectiveFrom: "desc",
        },
      }),
      db.deliveryFee.findMany({
        where: {
          cityId: destinationCity.id,
          companyId: {
            in: Array.from(
              new Set(
                warehouses
                  .map((warehouse) => warehouse.deliveryCompanyId)
                  .filter((id): id is number => typeof id === "number")
              )
            ),
          },
        },
        select: {
          id: true,
          companyId: true,
          deliveryType: true,
        },
        orderBy: {
          id: "asc",
        },
      }),
      db.cityWarehousePricingOverride.findMany({
        where: {
          cityId: destinationCity.id,
          warehouseId: {
            in: warehouseIds,
          },
          isActive: true,
        },
        select: {
          warehouseId: true,
          overrideFee: true,
          overrideLocalFee: true,
          updatedAt: true,
        },
        orderBy: {
          updatedAt: "desc",
        },
      }),
    ])

  const hasPolicyRows = cityPolicyMap.size > 0
  const eligibleWarehouses = hasPolicyRows
    ? new Set(
        Array.from(cityPolicyMap.entries())
          .filter(([, policy]) => policy.isVisible && policy.isEligible)
          .map(([warehouseId]) => warehouseId)
      )
    : null

  if (eligibleWarehouses && eligibleWarehouses.size === 0) {
    return {
      success: false,
      reason: "NO_ELIGIBLE_WAREHOUSES",
      destinationCityId: destinationCity.id,
      destinationCityName: destinationCity.name,
      message: "No eligible warehouses are configured for this city.",
    }
  }

  const deliveryFeeByCompany = new Map<
    number,
    {
      id: number
    }
  >()
  for (const fee of deliveryFeeRefs) {
    if (
      !isDefinedNumber(fee.companyId) ||
      deliveryFeeByCompany.has(fee.companyId)
    ) {
      continue
    }
    deliveryFeeByCompany.set(fee.companyId, { id: fee.id })
  }
  for (const fee of deliveryFeeRefs) {
    if (
      !isDefinedNumber(fee.companyId) ||
      deliveryFeeByCompany.has(fee.companyId)
    ) {
      continue
    }
    if (fee.deliveryType === "LOCAL") {
      deliveryFeeByCompany.set(fee.companyId, { id: fee.id })
    }
  }

  const overrideByWarehouse = new Map<
    number,
    {
      overrideFee: number | null
      overrideLocalFee: number | null
    }
  >()
  for (const override of overrides) {
    if (overrideByWarehouse.has(override.warehouseId)) {
      continue
    }
    overrideByWarehouse.set(override.warehouseId, {
      overrideFee: override.overrideFee,
      overrideLocalFee: override.overrideLocalFee,
    })
  }

  const cityLocalFee = isDefinedNumber(activeCityPolicy?.localFee)
    ? activeCityPolicy.localFee
    : null

  const candidates: CandidateWarehouse[] = []
  for (const warehouse of warehouses) {
    if (eligibleWarehouses && !eligibleWarehouses.has(warehouse.id)) {
      continue
    }

    const feeRef = isDefinedNumber(warehouse.deliveryCompanyId)
      ? deliveryFeeByCompany.get(warehouse.deliveryCompanyId)
      : null

    if (!feeRef) {
      continue
    }

    const override = overrideByWarehouse.get(warehouse.id)
    let pricingSource: "CITY_POLICY" | "CITY_WAREHOUSE_OVERRIDE"
    let amount: number
    let isLocal: boolean
    let deliveryType: "LOCAL" | "INTER_CITY"

    if (override && isDefinedNumber(override.overrideLocalFee)) {
      pricingSource = "CITY_WAREHOUSE_OVERRIDE"
      amount = override.overrideLocalFee
      isLocal = true
      deliveryType = "LOCAL"
    } else if (override && isDefinedNumber(override.overrideFee)) {
      pricingSource = "CITY_WAREHOUSE_OVERRIDE"
      amount = override.overrideFee
      isLocal = false
      deliveryType = "INTER_CITY"
    } else if (activeCityPolicy) {
      pricingSource = "CITY_POLICY"
      amount = activeCityPolicy.baseFee
      isLocal = false
      deliveryType = "INTER_CITY"

      const policy = cityPolicyMap.get(warehouse.id)
      const isLinkedWarehouse = policy
        ? policy.isVisible && policy.isEligible
        : false

      if (
        isLinkedWarehouse &&
        cityLocalFee !== null &&
        isWarehouseLocalToDestination(
          warehouse.city,
          destinationCity.normalizedName
        )
      ) {
        amount = cityLocalFee
        isLocal = true
        deliveryType = "LOCAL"
      }
    } else {
      continue
    }

    const cityPolicyPriority =
      cityPolicyMap.get(warehouse.id)?.priority ?? Number.POSITIVE_INFINITY

    candidates.push({
      id: warehouse.id,
      name: warehouse.name,
      routingPriority: warehouse.routingPriority,
      rank: [
        isLocal ? 0 : 1,
        cityPolicyPriority,
        warehouse.routingPriority,
        amount,
        warehouse.id,
      ],
      pricingPolicyId: activeCityPolicy?.id ?? null,
      pricingSource,
      deliveryFeeId: feeRef.id,
      deliveryFeeAmount: amount,
      deliveryType,
      isLocal,
    })
  }

  if (!candidates.length) {
    return {
      success: false,
      reason: "NO_ELIGIBLE_WAREHOUSES",
      destinationCityId: destinationCity.id,
      destinationCityName: destinationCity.name,
      message:
        "No eligible fulfillment warehouse can serve this city with current routing policy.",
    }
  }

  const candidateWarehouseIds = candidates.map((candidate) => candidate.id)
  const requestedVariantIds = requestedItems.map(
    (item) => item.variantAssignmentId
  )

  const stockRows = await db.warehouseStock.findMany({
    where: {
      warehouseId: {
        in: candidateWarehouseIds,
      },
      productVariantAssignmentId: {
        in: requestedVariantIds,
      },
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

  const stockByWarehouseAndVariant = new Map<string, StockRow>()
  for (const row of stockRows) {
    stockByWarehouseAndVariant.set(
      `${row.warehouseId}:${row.productVariantAssignmentId}`,
      row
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

  const candidateById = new Map(
    candidates.map((candidate) => [candidate.id, candidate])
  )

  const assignableLines = requestedItems.map((requested) => {
    const capableWarehouses = candidates
      .map((candidate) => {
        const stock = stockByWarehouseAndVariant.get(
          `${candidate.id}:${requested.variantAssignmentId}`
        )
        if (!stock) {
          return null
        }

        const stockCredit =
          stockCreditByWarehouseAndVariant.get(
            `${candidate.id}:${requested.variantAssignmentId}`
          ) ?? 0
        const availableQuantity =
          stock.quantity - stock.reservedQuantity + stockCredit
        if (availableQuantity < requested.quantity) {
          return null
        }

        return {
          warehouseId: candidate.id,
          stock,
          availableQuantity,
          rank: candidate.rank,
        }
      })
      .filter(
        (
          row
        ): row is {
          warehouseId: number
          stock: StockRow
          availableQuantity: number
          rank: [number, number, number, number, number]
        } => row !== null
      )
      .sort((a, b) => compareRank(a.rank, b.rank))

    return {
      ...requested,
      capableWarehouses,
    }
  })

  const unassignedItems = assignableLines
    .filter((line) => line.capableWarehouses.length === 0)
    .map((line) => ({
      variantAssignmentId: line.variantAssignmentId,
      quantity: line.quantity,
    }))

  if (unassignedItems.length) {
    return {
      success: false,
      reason: "INSUFFICIENT_STOCK",
      destinationCityId: destinationCity.id,
      destinationCityName: destinationCity.name,
      message:
        "Current stock cannot fulfill all cart items even when split across eligible warehouses.",
      unassignedItems,
    }
  }

  const linesSortedForAssignment = [...assignableLines].sort((a, b) => {
    if (a.capableWarehouses.length !== b.capableWarehouses.length) {
      return a.capableWarehouses.length - b.capableWarehouses.length
    }
    if (a.quantity !== b.quantity) {
      return b.quantity - a.quantity
    }
    return a.variantAssignmentId - b.variantAssignmentId
  })

  const selectedWarehouseIds = new Set<number>()
  const orderItemsByWarehouse = new Map<number, SplitOrderPlanOrderItem[]>()

  for (const line of linesSortedForAssignment) {
    const chosen =
      line.capableWarehouses.find((candidate) =>
        selectedWarehouseIds.has(candidate.warehouseId)
      ) ?? line.capableWarehouses[0]

    if (!chosen) {
      return {
        success: false,
        reason: "INSUFFICIENT_STOCK",
        destinationCityId: destinationCity.id,
        destinationCityName: destinationCity.name,
        message: "Unable to assign all items to eligible warehouses.",
      }
    }

    if (
      !selectedWarehouseIds.has(chosen.warehouseId) &&
      selectedWarehouseIds.size >= maxSplitOrders
    ) {
      return {
        success: false,
        reason: "SPLIT_LIMIT_EXCEEDED",
        destinationCityId: destinationCity.id,
        destinationCityName: destinationCity.name,
        message: `Split plan exceeds the maximum allowed number of warehouses (${maxSplitOrders}).`,
      }
    }

    selectedWarehouseIds.add(chosen.warehouseId)

    const lineTotal = isDefinedNumber(line.sellingPrice)
      ? line.sellingPrice * line.quantity
      : null

    const orderItems = orderItemsByWarehouse.get(chosen.warehouseId) ?? []
    orderItems.push({
      variantAssignmentId: line.variantAssignmentId,
      quantity: line.quantity,
      warehouseStockId: chosen.stock.id,
      productId: chosen.stock.productVariantAssignment.productId,
      costPrice: chosen.stock.productVariantAssignment.product.sellingPrice,
      availableQuantity: chosen.availableQuantity,
      sellingPrice: isDefinedNumber(line.sellingPrice)
        ? line.sellingPrice
        : null,
      lineTotal,
    })
    orderItemsByWarehouse.set(chosen.warehouseId, orderItems)
  }

  const orders = Array.from(orderItemsByWarehouse.entries())
    .map(([warehouseId, items]) => {
      const candidate = candidateById.get(warehouseId)
      if (!candidate) {
        return null
      }

      const itemCount = items.reduce((sum, item) => sum + item.quantity, 0)
      const hasAllLineTotals = items.every((item) =>
        isDefinedNumber(item.lineTotal)
      )
      const itemsSubtotal = hasAllLineTotals
        ? items.reduce((sum, item) => sum + (item.lineTotal ?? 0), 0)
        : null

      return {
        warehouseId: candidate.id,
        warehouseName: candidate.name,
        pricingPolicyId: candidate.pricingPolicyId,
        pricingSource: candidate.pricingSource,
        deliveryFeeId: candidate.deliveryFeeId,
        deliveryFeeAmount: candidate.deliveryFeeAmount,
        deliveryType: candidate.deliveryType,
        isLocal: candidate.isLocal,
        items,
        itemCount,
        itemsSubtotal,
        orderTotal:
          itemsSubtotal === null
            ? null
            : itemsSubtotal + candidate.deliveryFeeAmount,
      } satisfies SplitOrderPlanOrder
    })
    .filter((order): order is SplitOrderPlanOrder => order !== null)
    .sort((a, b) => {
      const left = candidateById.get(a.warehouseId)
      const right = candidateById.get(b.warehouseId)
      if (!left || !right) {
        return a.warehouseId - b.warehouseId
      }
      return compareRank(left.rank, right.rank)
    })

  if (!orders.length) {
    return {
      success: false,
      reason: "NO_ELIGIBLE_WAREHOUSES",
      destinationCityId: destinationCity.id,
      destinationCityName: destinationCity.name,
      message: "No split order plan could be generated.",
    }
  }

  const totalDeliveryFee = orders.reduce(
    (sum, order) => sum + order.deliveryFeeAmount,
    0
  )

  const hasAllSubtotals = orders.every((order) =>
    isDefinedNumber(order.itemsSubtotal)
  )
  const totalItemsSubtotal = hasAllSubtotals
    ? orders.reduce((sum, order) => sum + (order.itemsSubtotal ?? 0), 0)
    : null

  return {
    success: true,
    destinationCityId: destinationCity.id,
    destinationCityName: destinationCity.name,
    orders,
    splitCount: orders.length,
    totalDeliveryFee,
    totalItemsSubtotal,
    grandTotal:
      totalItemsSubtotal === null
        ? null
        : totalItemsSubtotal + totalDeliveryFee,
  }
}
