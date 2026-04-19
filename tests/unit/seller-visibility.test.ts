import { SellerType } from "@prisma/client"
import { describe, expect, it } from "vitest"

import {
  buildProductVisibilityWhere,
  canSellerViewProduct,
  isSellerTierEligible,
  resolveSellerTypeFromSources,
} from "@/lib/seller-visibility"

describe("seller visibility", () => {
  it("prefers explicit tier over status and roles", () => {
    const result = resolveSellerTypeFromSources({
      explicitTier: "vip",
      status: "pro",
      roleNames: ["Seller"],
    })

    expect(result).toBe(SellerType.VIP)
  })

  it("evaluates tier eligibility correctly", () => {
    expect(isSellerTierEligible(SellerType.PRO, SellerType.NORMAL)).toBe(true)
    expect(isSellerTierEligible(SellerType.PRO, SellerType.PRO)).toBe(true)
    expect(isSellerTierEligible(SellerType.PRO, SellerType.VIP)).toBe(false)
  })

  it("allows private product only for allowed seller", () => {
    const canView = canSellerViewProduct(
      {
        isPublic: false,
        minimumSellerType: SellerType.NORMAL,
        allowedSellerIds: ["seller-1"],
      },
      {
        sellerId: "seller-1",
        sellerType: SellerType.PRO,
      }
    )

    expect(canView).toBe(true)
  })

  it("builds seller-scoped where filter", () => {
    const where = buildProductVisibilityWhere({
      sellerId: "seller-123",
      sellerType: SellerType.PRO,
    })

    expect(where).toEqual({
      OR: [
        {
          isPublic: true,
          minimumSellerType: { in: [SellerType.NORMAL, SellerType.PRO] },
        },
        {
          isPublic: false,
          allowedSellerIds: { has: "seller-123" },
        },
      ],
    })
  })
})
