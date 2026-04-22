import type { City } from "@prisma/client"

export type ActiveCityPricingPolicy = {
  id: number
  baseFee: number
  localFee: number | null
  returnFee: number
  currency: string
  effectiveFrom: Date
  effectiveTo: Date | null
}

export type CityWarehousePricingOverrideWithWarehouse = {
  warehouseId: number
  overrideFee: number | null
  overrideLocalFee: number | null
  warehouse: {
    name: string
    city: string
  }
}

export type CityWithRelations = City & {
  pricingPolicies: ActiveCityPricingPolicy[]
  warehousePricingOverrides: CityWarehousePricingOverrideWithWarehouse[]
  _count: {
    deliveryFees: number
    companyCities: number
    warehousePolicies: number
    pricingPolicies: number
    warehousePricingOverrides: number
    orders: number
  }
}

export type CityRow = CityWithRelations
