import { describe, expect, it, vi } from "vitest"

import { resolveOrderRoute } from "@/lib/fulfillment-routing/route-order"

describe("create-order routing contract", () => {
  it("provides warehouse and fee resolution for warehouse-agnostic payload", async () => {
    const db = {
      city: {
        findUnique: async () => ({ id: 77, name: "Rabat", isActive: true }),
      },
      warehouse: {
        findMany: async () => [
          { id: 9, name: "Main Warehouse", deliveryCompanyId: 1 },
        ],
      },
      warehouseStock: {
        findMany: async () => [
          {
            id: 501,
            warehouseId: 9,
            productVariantAssignmentId: 3001,
            quantity: 6,
            reservedQuantity: 1,
            productVariantAssignment: {
              productId: 42,
              product: { sellingPrice: 22 },
            },
          },
        ],
      },
      deliveryFee: {
        findMany: async () => [
          {
            id: 201,
            companyId: 1,
            deliveryType: "INTER_CITY",
            fee: 19,
            localFee: null,
            warehouses: [
              {
                warehouseId: 9,
                isVisible: true,
                isLocalFeeLink: false,
              },
            ],
          },
        ],
      },
      cityPricingPolicy: {
        findFirst: async () => ({
          id: 501,
          baseFee: 19,
          localFee: null,
        }),
      },
      cityWarehousePricingOverride: {
        findFirst: async () => null,
      },
      cityWarehousePolicy: {
        findMany: async () => [],
        findFirst: async () => null,
      },
    }

    const route = await resolveOrderRoute(db as any, {
      destinationCityId: 77,
      sellerScoped: true,
      items: [{ variantAssignmentId: 3001, quantity: 2 }],
    })

    expect(route).not.toBeNull()
    expect(route?.warehouseId).toBe(9)
    expect(route?.deliveryFeeId).toBe(201)
    expect(route?.pricingSource).toBe("CITY_POLICY")
    expect(route?.pricingPolicyId).toBe(501)
    expect(route?.items[0]?.warehouseStockId).toBe(501)
  })

  it("respects preferred warehouse when ranking tie exists", async () => {
    const findManyStock = vi.fn(async () => [
      {
        id: 601,
        warehouseId: 1,
        productVariantAssignmentId: 3001,
        quantity: 10,
        reservedQuantity: 0,
        productVariantAssignment: {
          productId: 42,
          product: { sellingPrice: 20 },
        },
      },
      {
        id: 602,
        warehouseId: 2,
        productVariantAssignmentId: 3001,
        quantity: 10,
        reservedQuantity: 0,
        productVariantAssignment: {
          productId: 42,
          product: { sellingPrice: 20 },
        },
      },
    ])

    const db = {
      city: {
        findUnique: async () => ({ id: 77, name: "Rabat", isActive: true }),
      },
      warehouse: {
        findMany: async () => [
          { id: 1, name: "W1", deliveryCompanyId: 1 },
          { id: 2, name: "W2", deliveryCompanyId: 1 },
        ],
      },
      warehouseStock: {
        findMany: findManyStock,
      },
      deliveryFee: {
        findMany: async () => [
          {
            id: 210,
            companyId: 1,
            deliveryType: "INTER_CITY",
            fee: 15,
            localFee: null,
            warehouses: [
              { warehouseId: 1, isVisible: true, isLocalFeeLink: false },
              { warehouseId: 2, isVisible: true, isLocalFeeLink: false },
            ],
          },
        ],
      },
      cityPricingPolicy: {
        findFirst: async () => ({
          id: 502,
          baseFee: 15,
          localFee: null,
        }),
      },
      cityWarehousePricingOverride: {
        findFirst: async () => null,
      },
      cityWarehousePolicy: {
        findMany: async () => [],
        findFirst: async () => null,
      },
    }

    const route = await resolveOrderRoute(db as any, {
      destinationCityId: 77,
      preferredWarehouseId: 2,
      items: [{ variantAssignmentId: 3001, quantity: 1 }],
    })

    expect(route?.warehouseId).toBe(2)
  })
})
