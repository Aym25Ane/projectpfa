import { describe, expect, it } from "vitest"

import { resolveOrderRoute } from "@/lib/fulfillment-routing/route-order"

function createMockDb(config: {
  cityActive?: boolean
  warehouses: Array<{
    id: number
    name: string
    city?: string
    deliveryCompanyId: number | null
    isVisibleToSeller?: boolean
    isSystem?: boolean
    routingPriority?: number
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
  fees: Array<{
    id: number
    companyId: number | null
    deliveryType: "LOCAL" | "INTER_CITY"
    fee: number
    localFee?: number | null
    warehouses?: Array<{
      warehouseId: number
      isVisible: boolean
      isLocalFeeLink: boolean
    }>
  }>
  cityWarehousePolicies?: Array<{
    cityId: number
    warehouseId: number
    isVisible: boolean
    isEligible: boolean
    priority?: number
  }>
  cityPricingPolicies?: Array<{
    id: number
    cityId: number
    baseFee: number
    localFee?: number | null
    isActive?: boolean
    effectiveFrom?: Date
    effectiveTo?: Date | null
  }>
  cityWarehousePricingOverrides?: Array<{
    cityId: number
    warehouseId: number
    overrideFee?: number | null
    overrideLocalFee?: number | null
    isActive?: boolean
  }>
}) {
  return {
    city: {
      findUnique: async () => ({
        id: 100,
        name: "Casablanca",
        normalizedName: "casablanca",
        isActive: config.cityActive ?? true,
      }),
    },
    warehouse: {
      findMany: async ({ where }: any) =>
        config.warehouses
          .filter((warehouse) => {
            if (!where) {
              return true
            }

            if (
              Array.isArray(where.OR) &&
              where.OR.length > 0
            ) {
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

            if (where.isVisibleToSeller !== undefined) {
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
      findMany: async () =>
        config.stocks.map((stock) => ({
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
        })),
    },
    deliveryFee: {
      findMany: async () =>
        config.fees.map((fee) => ({
          id: fee.id,
          companyId: fee.companyId,
          deliveryType: fee.deliveryType,
          fee: fee.fee,
          localFee: fee.localFee ?? null,
          warehouses: fee.warehouses ?? [],
        })),
    },
    cityWarehousePolicy: {
      findMany: async ({ where }: any) =>
        (config.cityWarehousePolicies ?? [])
          .filter((row) => {
            if (where?.cityId && row.cityId !== where.cityId) return false
            if (
              where?.warehouseId?.in &&
              !where.warehouseId.in.includes(row.warehouseId)
            )
              return false
            if (
              where?.isEligible !== undefined &&
              row.isEligible !== where.isEligible
            )
              return false
            if (
              where?.isVisible !== undefined &&
              row.isVisible !== where.isVisible
            )
              return false
            return true
          })
          .map((row) => ({
            cityId: row.cityId,
            warehouseId: row.warehouseId,
            isVisible: row.isVisible,
            isEligible: row.isEligible,
            priority: row.priority ?? 0,
          })),
      findFirst: async ({ where }: any) => {
        const selected = (config.cityWarehousePolicies ?? []).find((row) => {
          if (where?.cityId !== undefined && row.cityId !== where.cityId)
            return false
          if (
            where?.warehouseId !== undefined &&
            row.warehouseId !== where.warehouseId
          ) {
            return false
          }
          if (
            where?.isEligible !== undefined &&
            row.isEligible !== where.isEligible
          ) {
            return false
          }
          if (
            where?.isVisible !== undefined &&
            row.isVisible !== where.isVisible
          ) {
            return false
          }
          return true
        })

        if (!selected) return null

        return {
          id: 1,
          cityId: selected.cityId,
          warehouseId: selected.warehouseId,
          isVisible: selected.isVisible,
          isEligible: selected.isEligible,
          priority: selected.priority ?? 0,
        }
      },
    },
    cityPricingPolicy: {
      findFirst: async ({ where }: any) => {
        const candidates = (config.cityPricingPolicies ?? [])
          .filter((row) => {
            if (where?.cityId && row.cityId !== where.cityId) return false
            if (
              where?.isActive !== undefined &&
              (row.isActive ?? true) !== where.isActive
            )
              return false
            return true
          })
          .sort((a, b) => {
            const aTime = (a.effectiveFrom ?? new Date(0)).getTime()
            const bTime = (b.effectiveFrom ?? new Date(0)).getTime()
            return bTime - aTime
          })

        const selected = candidates[0]
        if (!selected) return null
        return {
          id: selected.id,
          baseFee: selected.baseFee,
          localFee: selected.localFee ?? null,
        }
      },
    },
    cityWarehousePricingOverride: {
      findFirst: async ({ where }: any) => {
        const selected = (config.cityWarehousePricingOverrides ?? []).find(
          (row) => {
            if (where?.cityId && row.cityId !== where.cityId) return false
            if (where?.warehouseId && row.warehouseId !== where.warehouseId)
              return false
            if (
              where?.isActive !== undefined &&
              (row.isActive ?? true) !== where.isActive
            )
              return false
            return true
          }
        )
        if (!selected) return null
        return {
          overrideFee: selected.overrideFee ?? null,
          overrideLocalFee: selected.overrideLocalFee ?? null,
        }
      },
    },
  }
}

describe("resolveOrderRoute", () => {
  it("chooses local fee candidate when available", async () => {
    const db = createMockDb({
      warehouses: [
        { id: 1, name: "W1", city: "Casablanca", deliveryCompanyId: 10 },
        { id: 2, name: "W2", city: "Rabat", deliveryCompanyId: 11 },
      ],
      stocks: [
        {
          id: 101,
          warehouseId: 1,
          productVariantAssignmentId: 1000,
          quantity: 10,
          reservedQuantity: 0,
        },
        {
          id: 102,
          warehouseId: 2,
          productVariantAssignmentId: 1000,
          quantity: 10,
          reservedQuantity: 0,
        },
      ],
      fees: [
        {
          id: 201,
          companyId: 10,
          deliveryType: "LOCAL",
          fee: 30,
          localFee: 12,
          warehouses: [
            {
              warehouseId: 1,
              isVisible: true,
              isLocalFeeLink: true,
            },
          ],
        },
        {
          id: 202,
          companyId: 11,
          deliveryType: "INTER_CITY",
          fee: 8,
          warehouses: [
            {
              warehouseId: 2,
              isVisible: true,
              isLocalFeeLink: false,
            },
          ],
        },
      ],
      cityPricingPolicies: [
        {
          id: 9001,
          cityId: 100,
          baseFee: 30,
          localFee: 12,
          isActive: true,
        },
      ],
      cityWarehousePolicies: [
        {
          cityId: 100,
          warehouseId: 1,
          isVisible: true,
          isEligible: true,
          priority: 5,
        },
      ],
    }) as any

    const result = await resolveOrderRoute(db, {
      destinationCityId: 100,
      items: [{ variantAssignmentId: 1000, quantity: 1 }],
      sellerScoped: true,
    })

    expect(result?.warehouseId).toBe(1)
    expect(result?.isLocal).toBe(true)
    expect(result?.deliveryFeeAmount).toBe(12)
  })

  it("allows edit-mode routing to reuse stock from a hidden original warehouse", async () => {
    const db = createMockDb({
      warehouses: [
        {
          id: 1,
          name: "Hidden Warehouse",
          city: "Casablanca",
          deliveryCompanyId: 10,
          isVisibleToSeller: false,
        },
        {
          id: 2,
          name: "Visible Warehouse",
          city: "Rabat",
          deliveryCompanyId: 11,
          isVisibleToSeller: true,
        },
      ],
      stocks: [
        {
          id: 101,
          warehouseId: 1,
          productVariantAssignmentId: 1000,
          quantity: 0,
          reservedQuantity: 0,
        },
        {
          id: 102,
          warehouseId: 2,
          productVariantAssignmentId: 1000,
          quantity: 0,
          reservedQuantity: 0,
        },
      ],
      fees: [
        { id: 201, companyId: 10, deliveryType: "INTER_CITY", fee: 15 },
        { id: 202, companyId: 11, deliveryType: "INTER_CITY", fee: 20 },
      ],
      cityPricingPolicies: [
        {
          id: 9007,
          cityId: 100,
          baseFee: 15,
          isActive: true,
        },
      ],
      cityWarehousePolicies: [
        {
          cityId: 100,
          warehouseId: 1,
          isVisible: true,
          isEligible: true,
          priority: 0,
        },
        {
          cityId: 100,
          warehouseId: 2,
          isVisible: true,
          isEligible: true,
          priority: 1,
        },
      ],
    }) as any

    const result = await resolveOrderRoute(db, {
      destinationCityId: 100,
      items: [{ variantAssignmentId: 1000, quantity: 2 }],
      sellerScoped: true,
      allowedWarehouseIds: [1],
      stockCredits: [
        {
          warehouseId: 1,
          variantAssignmentId: 1000,
          quantity: 2,
        },
      ],
    })

    expect(result?.warehouseId).toBe(1)
    expect(result?.items[0]?.availableQuantity).toBe(2)
  })

  it("keeps local fee precedence over better non-local priority", async () => {
    const db = createMockDb({
      warehouses: [
        {
          id: 1,
          name: "W1",
          city: "Casablanca",
          deliveryCompanyId: 10,
          routingPriority: 9,
        },
        {
          id: 2,
          name: "W2",
          city: "Rabat",
          deliveryCompanyId: 11,
          routingPriority: 0,
        },
      ],
      stocks: [
        {
          id: 101,
          warehouseId: 1,
          productVariantAssignmentId: 1000,
          quantity: 10,
          reservedQuantity: 0,
        },
        {
          id: 102,
          warehouseId: 2,
          productVariantAssignmentId: 1000,
          quantity: 10,
          reservedQuantity: 0,
        },
      ],
      fees: [
        { id: 201, companyId: 10, deliveryType: "INTER_CITY", fee: 50 },
        { id: 202, companyId: 11, deliveryType: "INTER_CITY", fee: 5 },
      ],
      cityPricingPolicies: [
        {
          id: 9006,
          cityId: 100,
          baseFee: 40,
          localFee: 12,
          isActive: true,
        },
      ],
      cityWarehousePricingOverrides: [
        {
          cityId: 100,
          warehouseId: 2,
          overrideFee: 5,
          isActive: true,
        },
      ],
      cityWarehousePolicies: [
        {
          cityId: 100,
          warehouseId: 1,
          isVisible: true,
          isEligible: true,
          priority: 99,
        },
        {
          cityId: 100,
          warehouseId: 2,
          isVisible: true,
          isEligible: true,
          priority: 0,
        },
      ],
    }) as any

    const result = await resolveOrderRoute(db, {
      destinationCityId: 100,
      items: [{ variantAssignmentId: 1000, quantity: 1 }],
      sellerScoped: true,
    })

    expect(result?.warehouseId).toBe(1)
    expect(result?.isLocal).toBe(true)
    expect(result?.deliveryFeeAmount).toBe(12)
  })

  it("filters out warehouse when city visibility is disabled", async () => {
    const db = createMockDb({
      warehouses: [
        { id: 1, name: "W1", deliveryCompanyId: 10 },
        { id: 2, name: "W2", deliveryCompanyId: 11 },
      ],
      stocks: [
        {
          id: 101,
          warehouseId: 1,
          productVariantAssignmentId: 1000,
          quantity: 10,
          reservedQuantity: 0,
        },
        {
          id: 102,
          warehouseId: 2,
          productVariantAssignmentId: 1000,
          quantity: 10,
          reservedQuantity: 0,
        },
      ],
      fees: [
        {
          id: 201,
          companyId: 10,
          deliveryType: "INTER_CITY",
          fee: 15,
          warehouses: [
            {
              warehouseId: 1,
              isVisible: false,
              isLocalFeeLink: false,
            },
          ],
        },
        {
          id: 202,
          companyId: 11,
          deliveryType: "INTER_CITY",
          fee: 18,
          warehouses: [
            {
              warehouseId: 2,
              isVisible: true,
              isLocalFeeLink: false,
            },
          ],
        },
      ],
      cityPricingPolicies: [
        {
          id: 9002,
          cityId: 100,
          baseFee: 18,
          localFee: null,
          isActive: true,
        },
      ],
      cityWarehousePolicies: [
        {
          cityId: 100,
          warehouseId: 1,
          isVisible: false,
          isEligible: false,
        },
        {
          cityId: 100,
          warehouseId: 2,
          isVisible: true,
          isEligible: true,
        },
      ],
    }) as any

    const result = await resolveOrderRoute(db, {
      destinationCityId: 100,
      items: [{ variantAssignmentId: 1000, quantity: 1 }],
      sellerScoped: true,
    })

    expect(result?.warehouseId).toBe(2)
  })

  it("returns null when no candidate can fulfill requested quantity", async () => {
    const db = createMockDb({
      warehouses: [{ id: 1, name: "W1", deliveryCompanyId: 10 }],
      stocks: [
        {
          id: 101,
          warehouseId: 1,
          productVariantAssignmentId: 1000,
          quantity: 1,
          reservedQuantity: 1,
        },
      ],
      fees: [
        {
          id: 201,
          companyId: 10,
          deliveryType: "INTER_CITY",
          fee: 20,
          warehouses: [
            {
              warehouseId: 1,
              isVisible: true,
              isLocalFeeLink: false,
            },
          ],
        },
      ],
      cityPricingPolicies: [
        {
          id: 9003,
          cityId: 100,
          baseFee: 20,
          localFee: null,
          isActive: true,
        },
      ],
    }) as any

    const result = await resolveOrderRoute(db, {
      destinationCityId: 100,
      items: [{ variantAssignmentId: 1000, quantity: 1 }],
      sellerScoped: true,
    })

    expect(result).toBeNull()
  })

  it("uses city-owned pricing policy when available", async () => {
    const db = createMockDb({
      warehouses: [{ id: 1, name: "W1", deliveryCompanyId: 10 }],
      stocks: [
        {
          id: 101,
          warehouseId: 1,
          productVariantAssignmentId: 1000,
          quantity: 10,
          reservedQuantity: 0,
        },
      ],
      fees: [
        {
          id: 201,
          companyId: 10,
          deliveryType: "INTER_CITY",
          fee: 35,
          warehouses: [
            {
              warehouseId: 1,
              isVisible: true,
              isLocalFeeLink: false,
            },
          ],
        },
      ],
      cityPricingPolicies: [
        {
          id: 9001,
          cityId: 100,
          baseFee: 14,
          localFee: null,
          isActive: true,
        },
      ],
    }) as any

    const result = await resolveOrderRoute(db, {
      destinationCityId: 100,
      items: [{ variantAssignmentId: 1000, quantity: 1 }],
      sellerScoped: true,
    })

    expect(result?.pricingSource).toBe("CITY_POLICY")
    expect(result?.pricingPolicyId).toBe(9001)
    expect(result?.deliveryFeeAmount).toBe(14)
    expect(result?.deliveryFeeId).toBe(201)
  })

  it("uses city-warehouse override over city default", async () => {
    const db = createMockDb({
      warehouses: [{ id: 1, name: "W1", deliveryCompanyId: 10 }],
      stocks: [
        {
          id: 101,
          warehouseId: 1,
          productVariantAssignmentId: 1000,
          quantity: 10,
          reservedQuantity: 0,
        },
      ],
      fees: [
        {
          id: 201,
          companyId: 10,
          deliveryType: "INTER_CITY",
          fee: 35,
          warehouses: [
            {
              warehouseId: 1,
              isVisible: true,
              isLocalFeeLink: false,
            },
          ],
        },
      ],
      cityPricingPolicies: [
        {
          id: 9001,
          cityId: 100,
          baseFee: 14,
          localFee: null,
          isActive: true,
        },
      ],
      cityWarehousePricingOverrides: [
        {
          cityId: 100,
          warehouseId: 1,
          overrideFee: 9,
          isActive: true,
        },
      ],
    }) as any

    const result = await resolveOrderRoute(db, {
      destinationCityId: 100,
      items: [{ variantAssignmentId: 1000, quantity: 1 }],
      sellerScoped: true,
    })

    expect(result?.pricingSource).toBe("CITY_WAREHOUSE_OVERRIDE")
    expect(result?.deliveryFeeAmount).toBe(9)
    expect(result?.pricingPolicyId).toBe(9001)
  })

  it("returns null when no city-owned policy exists even with legacy fees", async () => {
    const db = createMockDb({
      warehouses: [{ id: 1, name: "W1", deliveryCompanyId: 10 }],
      stocks: [
        {
          id: 101,
          warehouseId: 1,
          productVariantAssignmentId: 1000,
          quantity: 10,
          reservedQuantity: 0,
        },
      ],
      fees: [
        {
          id: 201,
          companyId: 10,
          deliveryType: "INTER_CITY",
          fee: 20,
          warehouses: [
            {
              warehouseId: 1,
              isVisible: true,
              isLocalFeeLink: false,
            },
          ],
        },
      ],
      cityPricingPolicies: [],
      cityWarehousePricingOverrides: [],
    }) as any

    const result = await resolveOrderRoute(db, {
      destinationCityId: 100,
      items: [{ variantAssignmentId: 1000, quantity: 1 }],
      sellerScoped: true,
    })

    expect(result).toBeNull()
  })

  it("applies city local fee for linked preferred warehouse", async () => {
    const db = createMockDb({
      warehouses: [
        { id: 1, name: "W1", city: "Rabat", deliveryCompanyId: 10 },
        { id: 2, name: "W2", city: "Casablanca", deliveryCompanyId: 10 },
      ],
      stocks: [
        {
          id: 101,
          warehouseId: 1,
          productVariantAssignmentId: 1000,
          quantity: 10,
          reservedQuantity: 0,
        },
        {
          id: 102,
          warehouseId: 2,
          productVariantAssignmentId: 1000,
          quantity: 10,
          reservedQuantity: 0,
        },
      ],
      fees: [
        {
          id: 201,
          companyId: 10,
          deliveryType: "INTER_CITY",
          fee: 18,
          warehouses: [
            {
              warehouseId: 1,
              isVisible: true,
              isLocalFeeLink: true,
            },
            {
              warehouseId: 2,
              isVisible: true,
              isLocalFeeLink: false,
            },
          ],
        },
      ],
      cityPricingPolicies: [
        {
          id: 9004,
          cityId: 100,
          baseFee: 18,
          localFee: 5,
          isActive: true,
        },
      ],
      cityWarehousePolicies: [
        {
          cityId: 100,
          warehouseId: 1,
          isVisible: true,
          isEligible: true,
        },
        {
          cityId: 100,
          warehouseId: 2,
          isVisible: true,
          isEligible: true,
        },
      ],
      cityWarehousePricingOverrides: [],
    }) as any

    const result = await resolveOrderRoute(db, {
      destinationCityId: 100,
      items: [{ variantAssignmentId: 1000, quantity: 1 }],
      preferredWarehouseId: 2,
      sellerScoped: true,
    })

    expect(result?.warehouseId).toBe(2)
    expect(result?.deliveryFeeAmount).toBe(5)
    expect(result?.isLocal).toBe(true)
    expect(result?.deliveryType).toBe("LOCAL")
  })

  it("falls back to base fee when no warehouse has local link", async () => {
    const db = createMockDb({
      warehouses: [{ id: 2, name: "W2", deliveryCompanyId: 10 }],
      stocks: [
        {
          id: 102,
          warehouseId: 2,
          productVariantAssignmentId: 1000,
          quantity: 10,
          reservedQuantity: 0,
        },
      ],
      fees: [
        {
          id: 202,
          companyId: 10,
          deliveryType: "INTER_CITY",
          fee: 18,
        },
      ],
      cityPricingPolicies: [
        {
          id: 9005,
          cityId: 100,
          baseFee: 18,
          localFee: 5,
          isActive: true,
        },
      ],
      cityWarehousePricingOverrides: [],
    }) as any

    const result = await resolveOrderRoute(db, {
      destinationCityId: 100,
      items: [{ variantAssignmentId: 1000, quantity: 1 }],
      sellerScoped: true,
    })

    expect(result?.warehouseId).toBe(2)
    expect(result?.deliveryFeeAmount).toBe(18)
    expect(result?.isLocal).toBe(false)
    expect(result?.deliveryType).toBe("INTER_CITY")
  })

  it("does not apply city local fee to a linked warehouse in a different city", async () => {
    const db = createMockDb({
      warehouses: [
        {
          id: 3,
          name: "Main Warehouse",
          city: "System",
          deliveryCompanyId: 10,
        },
      ],
      stocks: [
        {
          id: 103,
          warehouseId: 3,
          productVariantAssignmentId: 1000,
          quantity: 10,
          reservedQuantity: 0,
        },
      ],
      fees: [
        {
          id: 203,
          companyId: 10,
          deliveryType: "INTER_CITY",
          fee: 25,
        },
      ],
      cityPricingPolicies: [
        {
          id: 9007,
          cityId: 100,
          baseFee: 25,
          localFee: 0,
          isActive: true,
        },
      ],
      cityWarehousePolicies: [
        {
          cityId: 100,
          warehouseId: 3,
          isVisible: true,
          isEligible: true,
          priority: 0,
        },
      ],
    }) as any

    const result = await resolveOrderRoute(db, {
      destinationCityId: 100,
      items: [{ variantAssignmentId: 1000, quantity: 1 }],
      sellerScoped: true,
    })

    expect(result?.warehouseId).toBe(3)
    expect(result?.deliveryFeeAmount).toBe(25)
    expect(result?.isLocal).toBe(false)
    expect(result?.deliveryType).toBe("INTER_CITY")
  })

  it("routes multi-item orders to warehouse that can fulfill all variants", async () => {
    const db = createMockDb({
      warehouses: [
        { id: 1, name: "W1", deliveryCompanyId: 10 },
        { id: 2, name: "W2", deliveryCompanyId: 11 },
      ],
      stocks: [
        {
          id: 101,
          warehouseId: 1,
          productVariantAssignmentId: 1000,
          quantity: 6,
          reservedQuantity: 1,
        },
        {
          id: 102,
          warehouseId: 1,
          productVariantAssignmentId: 1001,
          quantity: 7,
          reservedQuantity: 0,
        },
        {
          id: 201,
          warehouseId: 2,
          productVariantAssignmentId: 1000,
          quantity: 12,
          reservedQuantity: 0,
        },
      ],
      fees: [
        {
          id: 301,
          companyId: 10,
          deliveryType: "INTER_CITY",
          fee: 20,
        },
        {
          id: 302,
          companyId: 11,
          deliveryType: "INTER_CITY",
          fee: 5,
        },
      ],
      cityPricingPolicies: [
        {
          id: 9010,
          cityId: 100,
          baseFee: 20,
          localFee: null,
          isActive: true,
        },
      ],
      cityWarehousePolicies: [
        {
          cityId: 100,
          warehouseId: 1,
          isVisible: true,
          isEligible: true,
        },
        {
          cityId: 100,
          warehouseId: 2,
          isVisible: true,
          isEligible: true,
        },
      ],
    }) as any

    const result = await resolveOrderRoute(db, {
      destinationCityId: 100,
      items: [
        { variantAssignmentId: 1000, quantity: 4 },
        { variantAssignmentId: 1001, quantity: 2 },
      ],
      sellerScoped: true,
    })

    expect(result).not.toBeNull()
    expect(result?.warehouseId).toBe(1)
    expect(result?.items).toHaveLength(2)
    expect(
      result?.items.find((item) => item.variantAssignmentId === 1001)
    ).toMatchObject({
      warehouseStockId: 102,
      availableQuantity: 7,
    })
  })

  it("aggregates duplicate item requests when checking stock", async () => {
    const db = createMockDb({
      warehouses: [{ id: 1, name: "W1", deliveryCompanyId: 10 }],
      stocks: [
        {
          id: 101,
          warehouseId: 1,
          productVariantAssignmentId: 1000,
          quantity: 5,
          reservedQuantity: 0,
        },
      ],
      fees: [
        {
          id: 301,
          companyId: 10,
          deliveryType: "INTER_CITY",
          fee: 20,
        },
      ],
      cityPricingPolicies: [
        {
          id: 9011,
          cityId: 100,
          baseFee: 20,
          localFee: null,
          isActive: true,
        },
      ],
      cityWarehousePolicies: [
        {
          cityId: 100,
          warehouseId: 1,
          isVisible: true,
          isEligible: true,
        },
      ],
    }) as any

    const result = await resolveOrderRoute(db, {
      destinationCityId: 100,
      items: [
        { variantAssignmentId: 1000, quantity: 3 },
        { variantAssignmentId: 1000, quantity: 3 },
      ],
      sellerScoped: true,
    })

    expect(result).toBeNull()
  })

  it("prefers lower city policy priority over lower fee", async () => {
    const db = createMockDb({
      warehouses: [
        { id: 1, name: "W1", deliveryCompanyId: 10, routingPriority: 5 },
        { id: 2, name: "W2", deliveryCompanyId: 11, routingPriority: 1 },
      ],
      stocks: [
        {
          id: 101,
          warehouseId: 1,
          productVariantAssignmentId: 1000,
          quantity: 20,
          reservedQuantity: 0,
        },
        {
          id: 102,
          warehouseId: 2,
          productVariantAssignmentId: 1000,
          quantity: 20,
          reservedQuantity: 0,
        },
      ],
      fees: [
        { id: 301, companyId: 10, deliveryType: "INTER_CITY", fee: 50 },
        { id: 302, companyId: 11, deliveryType: "INTER_CITY", fee: 5 },
      ],
      cityPricingPolicies: [
        {
          id: 9012,
          cityId: 100,
          baseFee: 40,
          localFee: null,
          isActive: true,
        },
      ],
      cityWarehousePolicies: [
        {
          cityId: 100,
          warehouseId: 1,
          isVisible: true,
          isEligible: true,
          priority: 0,
        },
        {
          cityId: 100,
          warehouseId: 2,
          isVisible: true,
          isEligible: true,
          priority: 10,
        },
      ],
    }) as any

    const result = await resolveOrderRoute(db, {
      destinationCityId: 100,
      items: [{ variantAssignmentId: 1000, quantity: 1 }],
      sellerScoped: true,
    })

    expect(result?.warehouseId).toBe(1)
  })

  it("uses global warehouse priority only when city priorities tie", async () => {
    const db = createMockDb({
      warehouses: [
        { id: 1, name: "W1", deliveryCompanyId: 10, routingPriority: 9 },
        { id: 2, name: "W2", deliveryCompanyId: 11, routingPriority: 1 },
      ],
      stocks: [
        {
          id: 101,
          warehouseId: 1,
          productVariantAssignmentId: 1000,
          quantity: 20,
          reservedQuantity: 0,
        },
        {
          id: 102,
          warehouseId: 2,
          productVariantAssignmentId: 1000,
          quantity: 20,
          reservedQuantity: 0,
        },
      ],
      fees: [
        { id: 301, companyId: 10, deliveryType: "INTER_CITY", fee: 50 },
        { id: 302, companyId: 11, deliveryType: "INTER_CITY", fee: 50 },
      ],
      cityPricingPolicies: [
        {
          id: 9013,
          cityId: 100,
          baseFee: 50,
          localFee: null,
          isActive: true,
        },
      ],
      cityWarehousePolicies: [
        {
          cityId: 100,
          warehouseId: 1,
          isVisible: true,
          isEligible: true,
          priority: 0,
        },
        {
          cityId: 100,
          warehouseId: 2,
          isVisible: true,
          isEligible: true,
          priority: 0,
        },
      ],
    }) as any

    const result = await resolveOrderRoute(db, {
      destinationCityId: 100,
      items: [{ variantAssignmentId: 1000, quantity: 1 }],
      sellerScoped: true,
    })

    expect(result?.warehouseId).toBe(2)
  })

  it("allows all warehouses as fallback when city policy rows are missing", async () => {
    const db = createMockDb({
      warehouses: [
        { id: 1, name: "W1", deliveryCompanyId: 10, routingPriority: 4 },
        { id: 2, name: "W2", deliveryCompanyId: 11, routingPriority: 1 },
      ],
      stocks: [
        {
          id: 101,
          warehouseId: 1,
          productVariantAssignmentId: 1000,
          quantity: 20,
          reservedQuantity: 0,
        },
        {
          id: 102,
          warehouseId: 2,
          productVariantAssignmentId: 1000,
          quantity: 20,
          reservedQuantity: 0,
        },
      ],
      fees: [
        { id: 301, companyId: 10, deliveryType: "INTER_CITY", fee: 30 },
        { id: 302, companyId: 11, deliveryType: "INTER_CITY", fee: 30 },
      ],
      cityPricingPolicies: [
        {
          id: 9014,
          cityId: 100,
          baseFee: 30,
          localFee: null,
          isActive: true,
        },
      ],
      cityWarehousePolicies: [],
    }) as any

    const result = await resolveOrderRoute(db, {
      destinationCityId: 100,
      items: [{ variantAssignmentId: 1000, quantity: 1 }],
      sellerScoped: true,
    })

    expect(result?.warehouseId).toBe(2)
  })

  it("returns null when policy rows exist but none are eligible", async () => {
    const db = createMockDb({
      warehouses: [
        { id: 1, name: "W1", deliveryCompanyId: 10, routingPriority: 0 },
        { id: 2, name: "W2", deliveryCompanyId: 11, routingPriority: 0 },
      ],
      stocks: [
        {
          id: 101,
          warehouseId: 1,
          productVariantAssignmentId: 1000,
          quantity: 20,
          reservedQuantity: 0,
        },
        {
          id: 102,
          warehouseId: 2,
          productVariantAssignmentId: 1000,
          quantity: 20,
          reservedQuantity: 0,
        },
      ],
      fees: [
        { id: 301, companyId: 10, deliveryType: "INTER_CITY", fee: 30 },
        { id: 302, companyId: 11, deliveryType: "INTER_CITY", fee: 30 },
      ],
      cityPricingPolicies: [
        {
          id: 9015,
          cityId: 100,
          baseFee: 30,
          localFee: null,
          isActive: true,
        },
      ],
      cityWarehousePolicies: [
        {
          cityId: 100,
          warehouseId: 1,
          isVisible: false,
          isEligible: false,
          priority: 0,
        },
        {
          cityId: 100,
          warehouseId: 2,
          isVisible: true,
          isEligible: false,
          priority: 1,
        },
      ],
    }) as any

    const result = await resolveOrderRoute(db, {
      destinationCityId: 100,
      items: [{ variantAssignmentId: 1000, quantity: 1 }],
      sellerScoped: true,
    })

    expect(result).toBeNull()
  })
})
