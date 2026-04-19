import { describe, expect, it } from "vitest"

function computeNetWithdrawalAmount(
  grossBenefitAmount: number,
  pendingLiabilityAmount: number
) {
  return grossBenefitAmount - pendingLiabilityAmount
}

describe("liability withdrawal net amount", () => {
  it("deducts pending liability from gross amount", () => {
    const net = computeNetWithdrawalAmount(1200, 180)
    expect(net).toBe(1020)
  })

  it("supports negative net when liability exceeds gross", () => {
    const net = computeNetWithdrawalAmount(90, 140)
    expect(net).toBe(-50)
  })
})
