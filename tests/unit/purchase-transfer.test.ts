import { describe, expect, it } from "vitest"

import {
  buildPurchaseBatchTransferPayload,
  computePurchaseRemainingQuantity,
  getPurchaseRemainingQuantity,
  getPurchaseTransferredQuantity,
  getPurchaseTransferMovement,
  isPurchaseBatchPartiallyTransferred,
  isPurchaseFullyTransferred,
  isPurchasePartiallyTransferred,
  isPurchaseBatchTransferred,
  isPurchaseTransferred,
} from "@/lib/purchase-transfer"

describe("purchase transfer helpers", () => {
  it("detects transferred, partial, and completed purchase lines and batches", () => {
    const transferredPurchase = {
      id: 1,
      quantity: 4,
      remainingQuantity: 0,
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
      remainingQuantity: 2,
      stockMovements: [],
      productVariantAssignment: { id: 102 },
    }

    const partialPurchase = {
      id: 3,
      quantity: 6,
      remainingQuantity: 2,
      stockMovements: [
        {
          quantity: 2,
          createdAt: new Date("2026-04-29T10:00:00Z"),
          toWarehouse: { id: 2, name: "Casa", city: "Casablanca" },
        },
        {
          quantity: 2,
          createdAt: new Date("2026-04-30T10:00:00Z"),
          toWarehouse: { id: 3, name: "Fes", city: "Fes" },
        },
      ],
      productVariantAssignment: { id: 103 },
    }

    expect(isPurchaseTransferred(transferredPurchase)).toBe(true)
    expect(isPurchaseTransferred(pendingPurchase)).toBe(false)
    expect(isPurchaseTransferred(partialPurchase)).toBe(true)
    expect(isPurchaseFullyTransferred(transferredPurchase)).toBe(true)
    expect(isPurchasePartiallyTransferred(partialPurchase)).toBe(true)
    expect(getPurchaseRemainingQuantity(partialPurchase)).toBe(2)
    expect(getPurchaseTransferredQuantity(partialPurchase)).toBe(4)
    expect(getPurchaseTransferMovement(transferredPurchase)?.toWarehouse?.name).toBe(
      "Rabat"
    )
    expect(getPurchaseTransferMovement(partialPurchase)?.toWarehouse?.name).toBe(
      "Fes"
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
    expect(
      isPurchaseBatchPartiallyTransferred({
        purchases: [partialPurchase, pendingPurchase],
      })
    ).toBe(true)
  })

  it("builds grouped transfer payload from selected purchase quantities", () => {
    const payload = buildPurchaseBatchTransferPayload(
      {
      purchases: [
        {
          id: 11,
          quantity: 3,
          remainingQuantity: 3,
          stockMovements: [],
          productVariantAssignment: { id: 2001 },
        },
        {
          id: 12,
          quantity: 5,
          remainingQuantity: 2,
          stockMovements: [],
          productVariantAssignment: { id: 2001 },
        },
        {
          id: 13,
          quantity: 4,
          remainingQuantity: 4,
          stockMovements: [],
          productVariantAssignment: { id: 2002 },
        },
        {
          id: 14,
          quantity: 7,
          remainingQuantity: 7,
          stockMovements: [],
          productVariantAssignment: { id: 2003 },
        },
      ],
      },
      [
        { purchaseId: 11, quantity: 2 },
        { purchaseId: 12, quantity: 1 },
        { purchaseId: 13, quantity: 4 },
      ]
    )

    expect(payload.items).toEqual([
      { variantAssignmentId: 2001, quantity: 3 },
      { variantAssignmentId: 2002, quantity: 4 },
    ])
    expect(payload.purchaseLinks).toEqual([
      { purchaseId: 11, variantAssignmentId: 2001, quantity: 2 },
      { purchaseId: 12, variantAssignmentId: 2001, quantity: 1 },
      { purchaseId: 13, variantAssignmentId: 2002, quantity: 4 },
    ])
  })

  it("computes remaining quantity from transfer history", () => {
    expect(computePurchaseRemainingQuantity(8, [])).toBe(8)
    expect(computePurchaseRemainingQuantity(8, [3])).toBe(5)
    expect(computePurchaseRemainingQuantity(8, [3, 5])).toBe(0)
    expect(computePurchaseRemainingQuantity(8, [12])).toBe(0)
  })
})
