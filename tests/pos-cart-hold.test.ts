import assert from "node:assert/strict"

import {
  aggregateHoldQuantities,
  computeHoldAvailability,
} from "../src/app/[lang]/(dashboard-layout)/dashboards/warehouse/pos/_lib/cart-hold-helpers"

;+".ts"

function runTest(name: string, fn: () => void) {
  try {
    fn()
    console.log(`✓ ${name}`)
  } catch (error) {
    console.error(`✗ ${name}`)
    throw error
  }
}

console.log("\nPOS cart hold helpers")

runTest("aggregateHoldQuantities merges duplicate stock rows", () => {
  const result = aggregateHoldQuantities([
    { warehouseStockId: 1, quantity: 2 },
    { warehouseStockId: 2, quantity: 3 },
    { warehouseStockId: 1, quantity: 4 },
  ])

  assert.equal(result.get(1), 6)
  assert.equal(result.get(2), 3)
})

runTest("aggregateHoldQuantities ignores negative adjustments", () => {
  const result = aggregateHoldQuantities([
    { warehouseStockId: 5, quantity: -10 },
    { warehouseStockId: 5, quantity: 4 },
  ])

  assert.equal(result.get(5), 4)
})

runTest(
  "computeHoldAvailability never returns less than reserved quantity",
  () => {
    const availability = computeHoldAvailability({
      stockQuantity: 20,
      stockReserved: 15,
      holdQuantity: 3,
    })

    assert.equal(availability, 8)
  }
)

runTest(
  "computeHoldAvailability falls back to hold quantity when stock missing",
  () => {
    const availability = computeHoldAvailability({
      stockQuantity: 5,
      stockReserved: 5,
      holdQuantity: 2,
    })

    assert.equal(availability, 2)
  }
)
