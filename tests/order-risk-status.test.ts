import assert from "node:assert/strict"

import { resolveOrderStatusFromRisk } from "@/lib/order-risk/order-status"

function runTest(name: string, fn: () => void) {
  try {
    fn()
    console.log(`✓ ${name}`)
  } catch (error) {
    console.error(`✗ ${name}`)
    throw error
  }
}

console.log("\nOrder risk status resolution")

runTest("keeps confirmed input as CONFIRMED regardless of risk", () => {
  const result = resolveOrderStatusFromRisk("CONFIRMED", "FORCE_CONFIRMED")
  assert.equal(result, "CONFIRMED")
})

runTest("returns FORCE_CONFIRMED when pending input and risk forces", () => {
  const result = resolveOrderStatusFromRisk("NOT_CONFIRMED", "FORCE_CONFIRMED")
  assert.equal(result, "FORCE_CONFIRMED")
})

runTest("returns NOT_CONFIRMED when pending input and risk normal", () => {
  const result = resolveOrderStatusFromRisk("NOT_CONFIRMED", "NORMAL")
  assert.equal(result, "NOT_CONFIRMED")
})
