import { describe, expect, it } from "vitest"

import { planSplitOrderRoutes } from "@/lib/fulfillment-routing/plan-split-order"

function createMockDb(config: {
  cityActive?: boolean
  warehouses: Array<{
    id: number
    name: string
    city?: string
    deliveryCompanyId: number | null
    routingPriority?: number
    isVisibleToSeller?: boolean
  }>
  stocks: Array<{
    id: number
    warehouseId: number
    productVariantAssignmentId: number
    quantity: number
    reservedQuantity: number
    productId?: number
    sellingPrice?: number
  }>
  deliveryFees: Array<{
    id: number
    cityId: number
    companyId: number | null
    deliveryType: "LOCAL" | "INTER_CITY"
  }>
  cityPricingPolicy?: {
    id: number
    cityId: number
    baseFee: number
    localFee?: number | null
  } | null
  cityWarehousePolicies?: Array<{
    cityId: number
    warehouseId: number
    isVisible: boolean
    isEligible: boolean
    priority?: number
  }>
}) {
  return {
    city: {
      findUnique: async () => ({
        id: 77,
        name: "Rabat",
        normalizedName: "rabat",
        isActive: config.cityActive ?? true,
      }),
    },
    warehouse: {
      findMany: async ({ where }: any) =>
        config.warehouses
          .filter((warehouse) => {
            if (Array.isArray(where?.OR) && where.OR.length > 0) {
              return where.OR.some((condition: any) => {
                if (condition.isVisibleToSeller !== undefined) {
                  return (
                    (warehouse.isVisibleToSeller ?? true) ===
                    condition.isVisibleToSeller
                  )
                }

                if (condition.id?.in) {
                  return condition.id.in.includes(warehouse.id)
                }

                return false
              })
            }

            if (where?.isVisibleToSeller !== undefined) {
              return (
                (warehouse.isVisibleToSeller ?? true) ===
                where.isVisibleToSeller
              )
            }
            return true
          })
          .map((warehouse) => ({
            id: warehouse.id,
            name: warehouse.name,
            city: warehouse.city ?? "Remote",
            deliveryCompanyId: warehouse.deliveryCompanyId,
            routingPriority: warehouse.routingPriority ?? 0,
          })),
    },
    warehouseStock: {
      findMany: async ({ where }: any) => {
        const warehouseIds: number[] = where?.warehouseId?.in ?? []
        const assignmentIds: number[] =
          where?.productVariantAssignmentId?.in ?? []
        return config.stocks
          .filter(
            (stock) =>
              warehouseIds.includes(stock.warehouseId) &&
              assignmentIds.includes(stock.productVariantAssignmentId)
          )
          .map((stock) => ({
            id: stock.id,
            warehouseId: stock.warehouseId,
            productVariantAssignmentId: stock.productVariantAssignmentId,
            quantity: stock.quantity,
            reservedQuantity: stock.reservedQuantity,
            productVariantAssignment: {
              productId: stock.productId ?? 500,
              product: {
                sellingPrice: stock.sellingPrice ?? 30,
              },
            },
          }))
      },
    },
    deliveryFee: {
      findMany: async ({ where }: any) => {
        const companyIds: number[] = where?.companyId?.in ?? []
        return config.deliveryFees
          .filter(
            (fee) =>
              fee.cityId === where.cityId &&
              fee.companyId !== null &&
              companyIds.includes(fee.companyId)
          )
          .map((fee) => ({
            id: fee.id,
            companyId: fee.companyId,
            deliveryType: fee.deliveryType,
          }))
      },
    },
    cityPricingPolicy: {
      findFirst: async () =>
        config.cityPricingPolicy
          ? {
              id: config.cityPricingPolicy.id,
              baseFee: config.cityPricingPolicy.baseFee,
              localFee: config.cityPricingPolicy.localFee ?? null,
            }
          : null,
    },
    cityWarehousePolicy: {
      findMany: async ({ where }: any) =>
        (config.cityWarehousePolicies ?? [])
          .filter((policy) => {
            if (policy.cityId !== where.cityId) return false
            if (
              where?.warehouseId?.in &&
              !where.warehouseId.in.includes(policy.warehouseId)
            ) {
              return false
            }
            return true
          })
          .map((policy) => ({
            warehouseId: policy.warehouseId,
            isVisible: policy.isVisible,
            isEligible: policy.isEligible,
            priority: policy.priority ?? 0,
          })),
    },
    cityWarehousePricingOverride: {
      findMany: async () => [],
    },
  }
}

describe("planSplitOrderRoutes", () => {
  it("returns split plan when cart can be fulfilled across multiple warehouses", async () => {
    const db = createMockDb({
      warehouses: [
        {
          id: 1,
          name: "W1",
          city: "Rabat",
          deliveryCompanyId: 101,
          routingPriority: 0,
          isVisibleToSeller: true,
        },
        {
          id: 2,
          name: "W2",
          city: "Casablanca",
          deliveryCompanyId: 102,
          routingPriority: 1,
          isVisibleToSeller: true,
        },
      ],
      stocks: [
        {
          id: 1001,
          warehouseId: 1,
          productVariantAssignmentId: 3001,
          quantity: 4,
          reservedQuantity: 0,
        },
        {
          id: 1002,
          warehouseId: 2,
          productVariantAssignmentId: 3002,
          quantity: 5,
          reservedQuantity: 0,
        },
      ],
      deliveryFees: [
        {
          id: 5001,
          cityId: 77,
          companyId: 101,
          deliveryType: "INTER_CITY",
        },
        {
          id: 5002,
          cityId: 77,
          companyId: 102,
          deliveryType: "INTER_CITY",
        },
      ],
      cityPricingPolicy: {
        id: 9001,
        cityId: 77,
        baseFee: 20,
      },
      cityWarehousePolicies: [
        {
          cityId: 77,
          warehouseId: 1,
          isVisible: true,
          isEligible: true,
          priority: 0,
        },
        {
          cityId: 77,
          warehouseId: 2,
          isVisible: true,
          isEligible: true,
          priority: 1,
        },
      ],
    }) as any

    const result = await planSplitOrderRoutes(db, {
      destinationCityId: 77,
      sellerScoped: true,
      items: [
        { variantAssignmentId: 3001, quantity: 2, sellingPrice: 45 },
        { variantAssignmentId: 3002, quantity: 3, sellingPrice: 55 },
      ],
      maxSplitOrders: 3,
    })

    expect(result.success).toBe(true)
    if (!result.success) return
    expect(result.splitCount).toBe(2)
    expect(result.orders).toHaveLength(2)
    expect(
      result.orders.map((order) => order.warehouseId).sort((a, b) => a - b)
    ).toEqual([1, 2])
  })

  it("fails when split exceeds max split order cap", async () => {
    const db = createMockDb({
      warehouses: [
        {
          id: 1,
          name: "W1",
          deliveryCompanyId: 101,
          routingPriority: 0,
          isVisibleToSeller: true,
        },
        {
          id: 2,
          name: "W2",
          deliveryCompanyId: 102,
          routingPriority: 1,
          isVisibleToSeller: true,
        },
        {
          id: 3,
          name: "W3",
          deliveryCompanyId: 103,
          routingPriority: 2,
          isVisibleToSeller: true,
        },
      ],
      stocks: [
        {
          id: 1101,
          warehouseId: 1,
          productVariantAssignmentId: 3101,
          quantity: 2,
          reservedQuantity: 0,
        },
        {
          id: 1102,
          warehouseId: 2,
          productVariantAssignmentId: 3102,
          quantity: 2,
          reservedQuantity: 0,
        },
        {
          id: 1103,
          warehouseId: 3,
          productVariantAssignmentId: 3103,
          quantity: 2,
          reservedQuantity: 0,
        },
      ],
      deliveryFees: [
        { id: 5101, cityId: 77, companyId: 101, deliveryType: "INTER_CITY" },
        { id: 5102, cityId: 77, companyId: 102, deliveryType: "INTER_CITY" },
        { id: 5103, cityId: 77, companyId: 103, deliveryType: "INTER_CITY" },
      ],
      cityPricingPolicy: {
        id: 9101,
        cityId: 77,
        baseFee: 20,
      },
      cityWarehousePolicies: [
        {
          cityId: 77,
          warehouseId: 1,
          isVisible: true,
          isEligible: true,
          priority: 0,
        },
        {
          cityId: 77,
          warehouseId: 2,
          isVisible: true,
          isEligible: true,
          priority: 1,
        },
        {
          cityId: 77,
          warehouseId: 3,
          isVisible: true,
          isEligible: true,
          priority: 2,
        },
      ],
    }) as any

    const result = await planSplitOrderRoutes(db, {
      destinationCityId: 77,
      sellerScoped: true,
      items: [
        { variantAssignmentId: 3101, quantity: 1 },
        { variantAssignmentId: 3102, quantity: 1 },
        { variantAssignmentId: 3103, quantity: 1 },
      ],
      maxSplitOrders: 2,
    })

    expect(result.success).toBe(false)
    if (result.success) return
    expect(result.reason).toBe("SPLIT_LIMIT_EXCEEDED")
  })

  it("allows edit-mode split planning to reuse hidden original warehouse stock", async () => {
    const db = createMockDb({
      warehouses: [
        {
          id: 1,
          name: "Hidden Warehouse",
          city: "Rabat",
          deliveryCompanyId: 101,
          routingPriority: 0,
          isVisibleToSeller: false,
        },
        {
          id: 2,
          name: "Visible Warehouse",
          city: "Casablanca",
          deliveryCompanyId: 102,
          routingPriority: 1,
          isVisibleToSeller: true,
        },
      ],
      stocks: [
        {
          id: 1201,
          warehouseId: 1,
          productVariantAssignmentId: 3201,
          quantity: 0,
          reservedQuantity: 0,
        },
        {
          id: 1202,
          warehouseId: 2,
          productVariantAssignmentId: 3202,
          quantity: 2,
          reservedQuantity: 0,
        },
      ],
      deliveryFees: [
        { id: 5201, cityId: 77, companyId: 101, deliveryType: "INTER_CITY" },
        { id: 5202, cityId: 77, companyId: 102, deliveryType: "INTER_CITY" },
      ],
      cityPricingPolicy: {
        id: 9202,
        cityId: 77,
        baseFee: 20,
      },
      cityWarehousePolicies: [
        {
          cityId: 77,
          warehouseId: 1,
          isVisible: true,
          isEligible: true,
          priority: 0,
        },
        {
          cityId: 77,
          warehouseId: 2,
          isVisible: true,
          isEligible: true,
          priority: 1,
        },
      ],
    }) as any

    const result = await planSplitOrderRoutes(db, {
      destinationCityId: 77,
      sellerScoped: true,
      allowedWarehouseIds: [1],
      stockCredits: [
        {
          warehouseId: 1,
          variantAssignmentId: 3201,
          quantity: 1,
        },
      ],
      items: [
        { variantAssignmentId: 3201, quantity: 1 },
        { variantAssignmentId: 3202, quantity: 1 },
      ],
      maxSplitOrders: 3,
    })

    expect(result.success).toBe(true)
    if (!result.success) return
    expect(
      result.orders.map((order) => order.warehouseId).sort((a, b) => a - b)
    ).toEqual([1, 2])
  })

  it("fails when policy excludes warehouse needed to fulfill a line", async () => {
    const db = createMockDb({
      warehouses: [
        {
          id: 1,
          name: "W1",
          deliveryCompanyId: 101,
          routingPriority: 0,
          isVisibleToSeller: true,
        },
        {
          id: 2,
          name: "W2",
          deliveryCompanyId: 102,
          routingPriority: 1,
          isVisibleToSeller: true,
        },
      ],
      stocks: [
        {
          id: 1201,
          warehouseId: 1,
          productVariantAssignmentId: 3201,
          quantity: 3,
          reservedQuantity: 0,
        },
        {
          id: 1202,
          warehouseId: 2,
          productVariantAssignmentId: 3202,
          quantity: 3,
          reservedQuantity: 0,
        },
      ],
      deliveryFees: [
        { id: 5201, cityId: 77, companyId: 101, deliveryType: "INTER_CITY" },
        { id: 5202, cityId: 77, companyId: 102, deliveryType: "INTER_CITY" },
      ],
      cityPricingPolicy: {
        id: 9201,
        cityId: 77,
        baseFee: 20,
      },
      cityWarehousePolicies: [
        {
          cityId: 77,
          warehouseId: 1,
          isVisible: true,
          isEligible: true,
          priority: 0,
        },
        {
          cityId: 77,
          warehouseId: 2,
          isVisible: true,
          isEligible: false,
          priority: 1,
        },
      ],
    }) as any

    const result = await planSplitOrderRoutes(db, {
      destinationCityId: 77,
      sellerScoped: true,
      items: [
        { variantAssignmentId: 3201, quantity: 1 },
        { variantAssignmentId: 3202, quantity: 1 },
      ],
      maxSplitOrders: 3,
    })

    expect(result.success).toBe(false)
    if (result.success) return
    expect(result.reason).toBe("INSUFFICIENT_STOCK")
  })

  it("does not apply local fee to a linked warehouse whose city differs from the destination", async () => {
    const db = createMockDb({
      warehouses: [
        {
          id: 3,
          name: "Main Warehouse",
          city: "System",
          deliveryCompanyId: 101,
          routingPriority: 0,
          isVisibleToSeller: true,
        },
      ],
      stocks: [
        {
          id: 1301,
          warehouseId: 3,
          productVariantAssignmentId: 3301,
          quantity: 3,
          reservedQuantity: 0,
        },
      ],
      deliveryFees: [
        { id: 5301, cityId: 77, companyId: 101, deliveryType: "INTER_CITY" },
      ],
      cityPricingPolicy: {
        id: 9301,
        cityId: 77,
        baseFee: 25,
        localFee: 0,
      },
      cityWarehousePolicies: [
        {
          cityId: 77,
          warehouseId: 3,
          isVisible: true,
          isEligible: true,
          priority: 0,
        },
      ],
    }) as any

    const result = await planSplitOrderRoutes(db, {
      destinationCityId: 77,
      sellerScoped: true,
      items: [{ variantAssignmentId: 3301, quantity: 1 }],
      maxSplitOrders: 3,
    })

    expect(result.success).toBe(true)
    if (!result.success) return
    expect(result.orders[0]?.deliveryFeeAmount).toBe(25)
    expect(result.orders[0]?.isLocal).toBe(false)
    expect(result.orders[0]?.deliveryType).toBe("INTER_CITY")
  })
})
