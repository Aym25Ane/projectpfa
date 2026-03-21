import assert from "node:assert/strict"

import { isSellerEditableOrderStatus } from "@/lib/order-risk/order-status"

function runTest(name: string, fn: () => void) {
  try {
    fn()
    console.log(`✓ ${name}`)
  } catch (error) {
    console.error(`✗ ${name}`)
    throw error
  }
}

console.log("\nSeller order edit status access")

runTest("allows seller edit for NOT_CONFIRMED", () => {
  assert.equal(isSellerEditableOrderStatus("NOT_CONFIRMED"), true)
})

runTest("allows seller edit for FORCE_CONFIRMED", () => {
  assert.equal(isSellerEditableOrderStatus("FORCE_CONFIRMED"), true)
})

runTest("allows seller edit for CONFIRMED", () => {
  assert.equal(isSellerEditableOrderStatus("CONFIRMED"), true)
})

runTest("denies seller edit for RETURNED", () => {
  assert.equal(isSellerEditableOrderStatus("RETURNED"), false)
})

runTest("denies seller edit for IN_DELIVERY", () => {
  assert.equal(isSellerEditableOrderStatus("IN_DELIVERY"), false)
})
