import { describe, expect, it } from "vitest"

import {
  buildPurchaseBatchTransferPayload,
  computePurchaseRemainingQuantity,
  getPurchaseTransferMovement,
  isPurchaseBatchTransferred,
  isPurchaseTransferred,
} from "@/lib/purchase-transfer"

describe("purchase transfer helpers", () => {
  it("detects transferred purchase lines and batches", () => {
    const transferredPurchase = {
      id: 1,
      quantity: 4,
      stockMovements: [
        {
          quantity: 4,
          createdAt: new Date("2026-04-30T10:00:00Z"),
          toWarehouse: { id: 5, name: "Rabat", city: "Rabat" },
        },
      ],
      productVariantAssignment: { id: 101 },
    }

    const pendingPurchase = {
      id: 2,
      quantity: 2,
      stockMovements: [],
      productVariantAssignment: { id: 102 },
    }

    expect(isPurchaseTransferred(transferredPurchase)).toBe(true)
    expect(isPurchaseTransferred(pendingPurchase)).toBe(false)
    expect(getPurchaseTransferMovement(transferredPurchase)?.toWarehouse?.name).toBe(
      "Rabat"
    )
    expect(
      isPurchaseBatchTransferred({
        purchases: [transferredPurchase],
      })
    ).toBe(true)
    expect(
      isPurchaseBatchTransferred({
        purchases: [transferredPurchase, pendingPurchase],
      })
    ).toBe(false)
  })

  it("builds grouped transfer payload from purchase batch lines", () => {
    const payload = buildPurchaseBatchTransferPayload({
      purchases: [
        {
          id: 11,
          quantity: 3,
          stockMovements: [],
          productVariantAssignment: { id: 2001 },
        },
        {
          id: 12,
          quantity: 2,
          stockMovements: [],
          productVariantAssignment: { id: 2001 },
        },
        {
          id: 13,
          quantity: 1,
          stockMovements: [],
          productVariantAssignment: { id: 2002 },
        },
      ],
    })

    expect(payload.items).toEqual([
      { variantAssignmentId: 2001, quantity: 5 },
      { variantAssignmentId: 2002, quantity: 1 },
    ])
    expect(payload.purchaseLinks).toEqual([
      { purchaseId: 11, variantAssignmentId: 2001, quantity: 3 },
      { purchaseId: 12, variantAssignmentId: 2001, quantity: 2 },
      { purchaseId: 13, variantAssignmentId: 2002, quantity: 1 },
    ])
  })

  it("computes remaining quantity from transfer history", () => {
    expect(computePurchaseRemainingQuantity(8, [])).toBe(8)
    expect(computePurchaseRemainingQuantity(8, [3])).toBe(5)
    expect(computePurchaseRemainingQuantity(8, [3, 5])).toBe(0)
    expect(computePurchaseRemainingQuantity(8, [12])).toBe(0)
  })
})
