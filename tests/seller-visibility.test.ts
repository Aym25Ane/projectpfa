import assert from "node:assert/strict"

import { SellerType } from "@prisma/client"

import type { SellerVisibilityContext } from "@/lib/seller-visibility"

import {
  buildProductVisibilityWhere,
  canSellerViewProduct,
  isSellerTierEligible,
  resolveSellerTypeFromSources,
} from "@/lib/seller-visibility"

type TestCase = {
  name: string
  fn: () => void | Promise<void>
}

function runTest({ name, fn }: TestCase): void {
  try {
    fn()
    console.log(`✓ ${name}`)
  } catch (error) {
    console.error(`✗ ${name}`)
    throw error
  }
}

function runSuite(name: string, tests: TestCase[]): void {
  console.log(`\n${name}`)
  tests.forEach(runTest)
}

runSuite("resolveSellerTypeFromSources", [
  {
    name: "prefers explicit tier over other sources",
    fn: () => {
      const result = resolveSellerTypeFromSources({
        explicitTier: "vip",
        status: "pro",
        roleNames: ["Seller"],
      })

      assert.equal(result, SellerType.VIP)
    },
  },
  {
    name: "falls back to status when explicit tier missing",
    fn: () => {
      const result = resolveSellerTypeFromSources({
        status: "pro",
        roleNames: ["basic"],
      })

      assert.equal(result, SellerType.PRO)
    },
  },
  {
    name: "derives tier from roles when other sources absent",
    fn: () => {
      const result = resolveSellerTypeFromSources({
        roleNames: ["vip-partner"],
      })

      assert.equal(result, SellerType.VIP)
    },
  },
])

runSuite("isSellerTierEligible", [
  {
    name: "requires seller to be equal or higher tier",
    fn: () => {
      assert.equal(
        isSellerTierEligible(SellerType.PRO, SellerType.NORMAL),
        true
      )
      assert.equal(isSellerTierEligible(SellerType.PRO, SellerType.PRO), true)
      assert.equal(isSellerTierEligible(SellerType.PRO, SellerType.VIP), false)
    },
  },
])

const context: SellerVisibilityContext = {
  sellerId: "seller-1",
  sellerType: SellerType.PRO,
}

runSuite("canSellerViewProduct", [
  {
    name: "allows viewing public product when tier requirement satisfied",
    fn: () => {
      const canView = canSellerViewProduct(
        {
          isPublic: true,
          minimumSellerType: SellerType.PRO,
          allowedSellerIds: [],
        },
        context
      )

      assert.equal(canView, true)
    },
  },
  {
    name: "blocks public product when tier requirement not met",
    fn: () => {
      const canView = canSellerViewProduct(
        {
          isPublic: true,
          minimumSellerType: SellerType.VIP,
          allowedSellerIds: [],
        },
        context
      )

      assert.equal(canView, false)
    },
  },
  {
    name: "restricts private product to allowed sellers",
    fn: () => {
      const canView = canSellerViewProduct(
        {
          isPublic: false,
          minimumSellerType: SellerType.NORMAL,
          allowedSellerIds: ["seller-1"],
        },
        context
      )

      assert.equal(canView, true)
    },
  },
  {
    name: "denies private product when seller not in allow list",
    fn: () => {
      const canView = canSellerViewProduct(
        {
          isPublic: false,
          minimumSellerType: SellerType.NORMAL,
          allowedSellerIds: ["seller-2"],
        },
        context
      )

      assert.equal(canView, false)
    },
  },
])

runSuite("buildProductVisibilityWhere", [
  {
    name: "builds tier aware OR filter for public products",
    fn: () => {
      const where = buildProductVisibilityWhere({
        sellerId: "seller-123",
        sellerType: SellerType.PRO,
      })

      assert.deepEqual(where, {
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
    },
  },
])
