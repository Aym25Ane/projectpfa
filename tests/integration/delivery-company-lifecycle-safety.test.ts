import { beforeEach, describe, expect, it, vi } from "vitest"

const mocked = vi.hoisted(() => {
  const baseState = () => ({
    companies: [
      {
        id: 1,
        name: "Atlas Express",
        code: "ATX",
        isActive: true,
        isInternal: false,
        _count: {
          warehouses: 1,
          cities: 2,
          deliveryFees: 2,
          statuses: 1,
          deliveryOrders: 0,
          webhookLogs: 1,
        },
      },
      {
        id: 2,
        name: "Empty Carrier",
        code: "EMP",
        isActive: true,
        isInternal: false,
        _count: {
          warehouses: 0,
          cities: 0,
          deliveryFees: 0,
          statuses: 0,
          deliveryOrders: 0,
          webhookLogs: 0,
        },
      },
    ],
  })

  const state = baseState()

  const reset = () => {
    const next = baseState()
    Object.assign(state, next)
  }

  const revalidatePath = vi.fn()
  const requirePermission = vi.fn(async () => {})

  const db = {
    deliveryCompany: {
      findMany: async ({ where }: any) => {
        const ids = where?.id?.in
        return state.companies
          .filter((company) => (ids ? ids.includes(company.id) : true))
          .map((company) => ({ ...company }))
      },
      findUnique: async ({ where }: any) =>
        state.companies.find((company) => company.id === where.id) ?? null,
      updateMany: async ({ where, data }: any) => {
        const ids: number[] = where?.id?.in ?? []
        let count = 0

        for (const company of state.companies) {
          if (!ids.includes(company.id)) continue
          Object.assign(company, data)
          count += 1
        }

        return { count }
      },
      deleteMany: async ({ where }: any) => {
        const ids: number[] = where?.id?.in ?? []
        const before = state.companies.length
        state.companies = state.companies.filter(
          (company) => !ids.includes(company.id)
        )
        return { count: before - state.companies.length }
      },
    },
  }

  return {
    state,
    reset,
    revalidatePath,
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
  revalidatePath: mocked.revalidatePath,
}))

describe("delivery company lifecycle safety", () => {
  beforeEach(() => {
    mocked.reset()
    vi.clearAllMocks()
  })

  it("returns dependency impact and blocks hard delete for non-empty companies", async () => {
    const { getDeliveryCompanyDeletionImpact, deleteDeliveryCompany } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/actions")

    const impact = await getDeliveryCompanyDeletionImpact({ ids: [1] })
    expect(impact.success).toBe(true)
    expect(impact.data?.[0]?.canHardDelete).toBe(false)
    expect(impact.data?.[0]?.blockingReasons.length).toBeGreaterThan(0)

    const deletion = await deleteDeliveryCompany({ id: 1 })
    expect(deletion.success).toBe(false)
    expect(deletion.error).toContain("Hard delete blocked")
    expect(mocked.state.companies.some((c) => c.id === 1)).toBe(true)
  })

  it("archives delivery companies instead of deleting historical records", async () => {
    const { archiveDeliveryCompany } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/actions")

    const result = await archiveDeliveryCompany({ id: 1 })

    expect(result.success).toBe(true)
    const updated = mocked.state.companies.find((entry) => entry.id === 1)
    expect(updated?.isActive).toBe(false)
  })

  it("allows hard delete only when dependency impact is empty", async () => {
    const { deleteDeliveryCompany } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/actions")

    const result = await deleteDeliveryCompany({ id: 2 })

    expect(result.success).toBe(true)
    expect(mocked.state.companies.some((entry) => entry.id === 2)).toBe(false)
  })
})
