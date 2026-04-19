import {
  aggregateHoldQuantities,
  computeHoldAvailability,
} from "@/app/[lang]/(dashboard-layout)/dashboards/warehouse/pos/_lib/cart-hold-helpers"
import { describe, expect, it } from "vitest"

describe("POS cart hold helpers", () => {
  it("aggregates duplicate stock rows", () => {
    const result = aggregateHoldQuantities([
      { warehouseStockId: 1, quantity: 2 },
      { warehouseStockId: 2, quantity: 3 },
      { warehouseStockId: 1, quantity: 4 },
    ])

    expect(result.get(1)).toBe(6)
    expect(result.get(2)).toBe(3)
  })

  it("ignores negative hold quantities", () => {
    const result = aggregateHoldQuantities([
      { warehouseStockId: 5, quantity: -10 },
      { warehouseStockId: 5, quantity: 4 },
    ])

    expect(result.get(5)).toBe(4)
  })

  it("never returns less than hold quantity", () => {
    const availability = computeHoldAvailability({
      stockQuantity: 20,
      stockReserved: 15,
      holdQuantity: 3,
    })

    expect(availability).toBe(8)
  })
})
