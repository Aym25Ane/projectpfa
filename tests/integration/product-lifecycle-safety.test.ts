import { beforeEach, describe, expect, it, vi } from "vitest"

const mocked = vi.hoisted(() => {
  const baseState = () => ({
    products: [
      {
        id: 101,
        name: "Product With History",
        code: "P-HIST",
        status: "AVAILABLE",
        isPublic: true,
      },
      {
        id: 102,
        name: "Product Empty",
        code: "P-EMPTY",
        status: "AVAILABLE",
        isPublic: true,
      },
    ],
    variantAssignments: [{ productId: 101, _count: { _all: 1 } }],
    sellerPrices: [{ productId: 101, _count: { _all: 1 } }],
    reactions: [{ productId: 101, _count: { _all: 1 } }],
    comments: [{ productId: 101, _count: { _all: 1 } }],
    trendingScores: [{ productId: 101, _count: { _all: 1 } }],
    barcodes: [{ productId: 101, _count: { _all: 1 } }],
    purchases: [{ productId: 101, _count: { _all: 1 } }],
    orderItems: [{ productId: 101, _count: { _all: 1 } }],
    posSaleItems: [{ productId: 101, _count: { _all: 1 } }],
    posCartHoldItems: [{ productId: 101, _count: { _all: 1 } }],
    reminderSelections: [{ productId: 101, _count: { _all: 1 } }],
  })

  const state = baseState()

  const reset = () => {
    const next = baseState()
    Object.assign(state, next)
  }

  const revalidateTag = vi.fn()
  const requirePermission = vi.fn(async () => {})

  const filterByProductIds = <T extends { productId: number }>(
    rows: T[],
    where: any
  ) => {
    const ids: number[] = where?.productId?.in ?? []
    return rows.filter((row) => ids.includes(row.productId))
  }

  const db = {
    product: {
      findMany: async ({ where }: any) => {
        const ids: number[] = where?.id?.in ?? []
        return state.products.filter((product) => ids.includes(product.id))
      },
      updateMany: async ({ where, data }: any) => {
        const ids: number[] = where?.id?.in ?? []
        let count = 0
        for (const product of state.products) {
          if (!ids.includes(product.id)) continue
          Object.assign(product, data)
          count += 1
        }
        return { count }
      },
      deleteMany: async ({ where }: any) => {
        const ids: number[] = where?.id?.in ?? []
        const before = state.products.length
        state.products = state.products.filter(
          (product) => !ids.includes(product.id)
        )
        return { count: before - state.products.length }
      },
    },
    productVariantAssignment: {
      groupBy: async ({ where }: any) =>
        filterByProductIds(state.variantAssignments, where),
    },
    productSellerPrice: {
      groupBy: async ({ where }: any) =>
        filterByProductIds(state.sellerPrices, where),
    },
    productReaction: {
      groupBy: async ({ where }: any) =>
        filterByProductIds(state.reactions, where),
    },
    productComment: {
      groupBy: async ({ where }: any) =>
        filterByProductIds(state.comments, where),
    },
    productTrendingScore: {
      groupBy: async ({ where }: any) =>
        filterByProductIds(state.trendingScores, where),
    },
    barcode: {
      groupBy: async ({ where }: any) =>
        filterByProductIds(state.barcodes, where),
    },
    purchase: {
      groupBy: async ({ where }: any) =>
        filterByProductIds(state.purchases, where),
    },
    orderItem: {
      groupBy: async ({ where }: any) =>
        filterByProductIds(state.orderItems, where),
    },
    pOSSaleItem: {
      groupBy: async ({ where }: any) =>
        filterByProductIds(state.posSaleItems, where),
    },
    pOSCartHoldItem: {
      groupBy: async ({ where }: any) =>
        filterByProductIds(state.posCartHoldItems, where),
    },
    automatedReminderProduct: {
      groupBy: async ({ where }: any) =>
        filterByProductIds(state.reminderSelections, where),
    },
  }

  return {
    state,
    reset,
    revalidateTag,
    requirePermission,
    db,
  }
})

vi.mock("@/lib/prisma", () => ({
  db: mocked.db,
}))

vi.mock("@/lib/authorize", () => ({
  requirePermission: mocked.requirePermission,
}))

vi.mock("next/cache", () => ({
  revalidateTag: mocked.revalidateTag,
}))

describe("product lifecycle safety", () => {
  beforeEach(() => {
    mocked.reset()
    vi.clearAllMocks()
  })

  it("returns dependency impact and blocks hard delete for non-empty products", async () => {
    const { getProductDeletionImpact, deleteProducts } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/products/_lib/actions")

    const impact = await getProductDeletionImpact({ ids: [101] })

    expect(impact.error).toBeNull()
    expect(impact.data?.[0]?.canHardDelete).toBe(false)
    expect(impact.data?.[0]?.blockingReasons.length).toBeGreaterThan(0)

    const deletion = await deleteProducts({ ids: [101] })
    expect(deletion.error).toContain("Hard delete is blocked")
    expect(mocked.state.products.some((product) => product.id === 101)).toBe(
      true
    )
  })

  it("archives products by drafting and hiding instead of deleting", async () => {
    const { archiveProducts } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/products/_lib/actions")

    const result = await archiveProducts({ ids: [101] })

    expect(result.error).toBeNull()
    const product = mocked.state.products.find((entry) => entry.id === 101)
    expect(product?.status).toBe("DRAFT")
    expect(product?.isPublic).toBe(false)
  })

  it("allows hard delete when dependency impact is empty", async () => {
    const { deleteProducts } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/products/_lib/actions")

    const result = await deleteProducts({ ids: [102] })

    expect(result.error).toBeNull()
    expect(result.success).toContain("Deleted 1 product")
    expect(mocked.state.products.some((entry) => entry.id === 102)).toBe(false)
  })
})
