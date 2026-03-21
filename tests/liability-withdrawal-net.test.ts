import assert from "node:assert/strict"

function runTest(name: string, fn: () => void) {
  try {
    fn()
    console.log(`✓ ${name}`)
  } catch (error) {
    console.error(`✗ ${name}`)
    throw error
  }
}

function computeNetWithdrawalAmount(
  grossBenefitAmount: number,
  pendingLiabilityAmount: number
) {
  return grossBenefitAmount - pendingLiabilityAmount
}

console.log("\nLiability withdrawal net amount")

runTest("deducts pending liability from gross available amount", () => {
  const gross = 1200
  const pendingLiability = 180

  const net = computeNetWithdrawalAmount(gross, pendingLiability)
  assert.equal(net, 1020)
})

runTest("supports negative net amount when liabilities exceed benefits", () => {
  const gross = 90
  const pendingLiability = 140

  const net = computeNetWithdrawalAmount(gross, pendingLiability)
  assert.equal(net, -50)
})
