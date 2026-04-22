import { describe, expect, it } from "vitest"

import {
  resolveCityPricingForWarehouse,
  resolveLegacyDeliveryFeeReference,
} from "@/lib/city-routing-policy/resolve-city-pricing"

describe("city pricing source resolution", () => {
  it("prefers city-warehouse override when available", async () => {
    const db = {
      cityWarehousePolicy: {
        findFirst: async () => ({ id: 88 }),
      },
      cityWarehousePricingOverride: {
        findFirst: async () => ({
          overrideFee: 18,
          overrideLocalFee: 7,
        }),
      },
      cityPricingPolicy: {
        findFirst: async () => ({
          id: 11,
          baseFee: 22,
          localFee: 10,
        }),
      },
    } as any

    const resolved = await resolveCityPricingForWarehouse(db, {
      cityId: 1,
      warehouseId: 2,
    })

    expect(resolved).toEqual({
      amount: 7,
      pricingSource: "CITY_WAREHOUSE_OVERRIDE",
      pricingPolicyId: 11,
      isLocal: true,
      deliveryType: "LOCAL",
    })
  })

  it("falls back to city policy when override is absent", async () => {
    const db = {
      cityWarehousePolicy: {
        findFirst: async () => null,
      },
      cityWarehousePricingOverride: {
        findFirst: async () => null,
      },
      cityPricingPolicy: {
        findFirst: async () => ({
          id: 91,
          baseFee: 26,
          localFee: null,
        }),
      },
    } as any

    const resolved = await resolveCityPricingForWarehouse(db, {
      cityId: 1,
      warehouseId: 2,
    })

    expect(resolved).toEqual({
      amount: 26,
      pricingSource: "CITY_POLICY",
      pricingPolicyId: 91,
      isLocal: false,
      deliveryType: "INTER_CITY",
    })
  })

  it("uses base fee even when city policy has localFee", async () => {
    const db = {
      cityWarehousePolicy: {
        findFirst: async () => null,
      },
      cityWarehousePricingOverride: {
        findFirst: async () => null,
      },
      cityPricingPolicy: {
        findFirst: async () => ({
          id: 92,
          baseFee: 34,
          localFee: 12,
        }),
      },
    } as any

    const resolved = await resolveCityPricingForWarehouse(db, {
      cityId: 1,
      warehouseId: 2,
    })

    expect(resolved).toEqual({
      amount: 34,
      pricingSource: "CITY_POLICY",
      pricingPolicyId: 92,
      isLocal: false,
      deliveryType: "INTER_CITY",
    })
  })

  it("keeps city policy at base fee (local applied in route layer)", async () => {
    const db = {
      cityWarehousePolicy: {
        findFirst: async () => ({ id: 99 }),
      },
      cityWarehousePricingOverride: {
        findFirst: async () => null,
      },
      cityPricingPolicy: {
        findFirst: async () => ({
          id: 93,
          baseFee: 34,
          localFee: 12,
        }),
      },
    } as any

    const resolved = await resolveCityPricingForWarehouse(db, {
      cityId: 1,
      warehouseId: 2,
    })

    expect(resolved).toEqual({
      amount: 34,
      pricingSource: "CITY_POLICY",
      pricingPolicyId: 93,
      isLocal: false,
      deliveryType: "INTER_CITY",
    })
  })

  it("prefers inter-city legacy reference when both types exist", async () => {
    const db = {
      deliveryFee: {
        findMany: async () => [
          { id: 101, deliveryType: "LOCAL" },
          { id: 102, deliveryType: "INTER_CITY" },
        ],
      },
    } as any

    const resolved = await resolveLegacyDeliveryFeeReference(db, {
      cityId: 1,
      deliveryCompanyId: 77,
    })

    expect(resolved).toEqual({ id: 102 })
  })
})
