import { beforeEach, describe, expect, it, vi } from "vitest"

const mocked = vi.hoisted(() => {
  const baseState = () => ({
    users: [
      {
        id: "seller-1",
        firstName: "Seller",
        lastName: "One",
        email: "seller1@example.com",
        isTeamMemberAccount: false,
        isVerifiedByAdmin: true,
        emailVerified: new Date("2026-01-01"),
        mustChangePassword: false,
        sessionVersion: 1,
      },
      {
        id: "user-2",
        firstName: "User",
        lastName: "Two",
        email: "user2@example.com",
        isTeamMemberAccount: false,
        isVerifiedByAdmin: true,
        emailVerified: new Date("2026-01-01"),
        mustChangePassword: false,
        sessionVersion: 1,
      },
    ],
    userRoles: [{ userId: "seller-1", _count: { _all: 1 } }],
    orders: [{ sellerId: "seller-1", _count: { _all: 2 } }],
    teamRolesOwned: [{ sellerId: "seller-1", _count: { _all: 1 } }],
    teamMembersOwned: [{ sellerId: "seller-1", _count: { _all: 1 } }],
    teamMembership: [] as Array<{ userId: string; _count: { _all: number } }>,
    deliveryPersonnel: [] as Array<{
      userId: string
      _count: { _all: number }
    }>,
    sellerWithdrawals: [{ sellerId: "seller-1", _count: { _all: 1 } }],
    orderBenefits: [{ sellerId: "seller-1", _count: { _all: 1 } }],
    riskAssessments: [{ sellerId: "seller-1", _count: { _all: 1 } }],
    liabilityCharges: [{ sellerId: "seller-1", _count: { _all: 1 } }],
    supportTickets: [] as Array<{ userId: string; _count: { _all: number } }>,
    assignedTickets: [] as Array<{
      assignedToId: string | null
      _count: { _all: number }
    }>,
    ticketMessages: [] as Array<{ authorId: string; _count: { _all: number } }>,
    stockMovements: [] as Array<{ userId: string; _count: { _all: number } }>,
    purchaseBatches: [] as Array<{ adminId: string; _count: { _all: number } }>,
    returnBatches: [] as Array<{ adminId: string; _count: { _all: number } }>,
    affiliateSellers: [] as Array<{
      affiliateId: string | null
      _count: { _all: number }
    }>,
    sellerTeamMembers: [] as Array<Record<string, any>>,
    deliveryPersonnelRows: [] as Array<Record<string, any>>,
  })

  const state = baseState()

  const reset = () => {
    const next = baseState()
    Object.assign(state, next)
  }

  const requirePermission = vi.fn(async () => {})
  const revalidateTag = vi.fn()

  const filterByUserIds = <T extends Record<string, any>>(
    rows: T[],
    where: any,
    key: string
  ) => {
    const ids: string[] = where?.[key]?.in ?? []
    return rows.filter((row) => ids.includes(row[key]))
  }

  const db = {
    user: {
      findMany: async ({ where, select }: any) => {
        const ids: string[] = where?.id?.in ?? []
        return state.users
          .filter((user) => ids.includes(user.id))
          .map((user) => {
            if (!select) return { ...user }
            const out: Record<string, any> = {}
            for (const key of Object.keys(select)) {
              if (select[key]) {
                out[key] = (user as any)[key]
              }
            }
            return out
          })
      },
      updateMany: async ({ where, data }: any) => {
        const ids: string[] = where?.id?.in ?? []
        let count = 0
        for (const user of state.users) {
          if (!ids.includes(user.id)) continue
          count += 1
          if (data.isVerifiedByAdmin !== undefined) {
            user.isVerifiedByAdmin = data.isVerifiedByAdmin
          }
          if (data.emailVerified !== undefined) {
            user.emailVerified = data.emailVerified
          }
          if (data.mustChangePassword !== undefined) {
            user.mustChangePassword = data.mustChangePassword
          }
          if (data.sessionVersion?.increment) {
            user.sessionVersion += data.sessionVersion.increment
          }
        }
        return { count }
      },
      deleteMany: async ({ where }: any) => {
        const ids: string[] = where?.id?.in ?? []
        const before = state.users.length
        state.users = state.users.filter((user) => !ids.includes(user.id))
        return { count: before - state.users.length }
      },
      groupBy: async ({ where }: any) =>
        filterByUserIds(state.affiliateSellers as any, where, "affiliateId"),
    },
    userRole: {
      groupBy: async ({ where }: any) =>
        filterByUserIds(state.userRoles as any, where, "userId"),
    },
    order: {
      groupBy: async ({ where }: any) =>
        filterByUserIds(state.orders as any, where, "sellerId"),
    },
    sellerTeamRole: {
      groupBy: async ({ where }: any) =>
        filterByUserIds(state.teamRolesOwned as any, where, "sellerId"),
    },
    sellerTeamMember: {
      groupBy: async ({ where, by }: any) => {
        if (by.includes("sellerId")) {
          return filterByUserIds(
            state.teamMembersOwned as any,
            where,
            "sellerId"
          )
        }
        return filterByUserIds(state.teamMembership as any, where, "userId")
      },
      updateMany: async ({ where, data }: any) => {
        const ids: string[] = where?.userId?.in ?? []
        let count = 0
        for (const row of state.sellerTeamMembers) {
          if (!ids.includes(row.userId)) continue
          row.status = data.status
          row.suspendedAt = data.suspendedAt
          count += 1
        }
        return { count }
      },
    },
    deliveryPersonnel: {
      groupBy: async ({ where }: any) =>
        filterByUserIds(state.deliveryPersonnel as any, where, "userId"),
      updateMany: async ({ where, data }: any) => {
        const ids: string[] = where?.userId?.in ?? []
        let count = 0
        for (const row of state.deliveryPersonnelRows) {
          if (!ids.includes(row.userId)) continue
          Object.assign(row, data)
          count += 1
        }
        return { count }
      },
    },
    sellerWithdrawal: {
      groupBy: async ({ where }: any) =>
        filterByUserIds(state.sellerWithdrawals as any, where, "sellerId"),
    },
    orderBenefit: {
      groupBy: async ({ where }: any) =>
        filterByUserIds(state.orderBenefits as any, where, "sellerId"),
    },
    orderRiskAssessment: {
      groupBy: async ({ where }: any) =>
        filterByUserIds(state.riskAssessments as any, where, "sellerId"),
    },
    sellerLiabilityCharge: {
      groupBy: async ({ where }: any) =>
        filterByUserIds(state.liabilityCharges as any, where, "sellerId"),
    },
    supportTicket: {
      groupBy: async ({ where, by }: any) => {
        if (by.includes("userId")) {
          return filterByUserIds(state.supportTickets as any, where, "userId")
        }
        return filterByUserIds(
          state.assignedTickets as any,
          where,
          "assignedToId"
        )
      },
    },
    ticketMessage: {
      groupBy: async ({ where }: any) =>
        filterByUserIds(state.ticketMessages as any, where, "authorId"),
    },
    stockMovement: {
      groupBy: async ({ where }: any) =>
        filterByUserIds(state.stockMovements as any, where, "userId"),
    },
    purchaseBatch: {
      groupBy: async ({ where }: any) =>
        filterByUserIds(state.purchaseBatches as any, where, "adminId"),
    },
    returnBatch: {
      groupBy: async ({ where }: any) =>
        filterByUserIds(state.returnBatches as any, where, "adminId"),
    },
  }

  const auth = vi.fn(async () => ({
    user: { id: "admin-1" },
  }))

  return {
    state,
    reset,
    requirePermission,
    revalidateTag,
    db,
    auth,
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
  unstable_noStore: vi.fn(),
}))

vi.mock("@/auth", () => ({
  auth: mocked.auth,
}))

describe("user lifecycle safety", () => {
  beforeEach(() => {
    mocked.reset()
    vi.clearAllMocks()
  })

  it("returns dependency impact and blocks hard delete for non-empty users", async () => {
    const { getUserDeletionImpact, deleteUsers } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/users/_lib/actions")

    const impact = await getUserDeletionImpact({ ids: ["seller-1"] })
    expect(impact.error).toBeNull()
    expect(impact.data?.[0]?.canHardDelete).toBe(false)
    expect(impact.data?.[0]?.blockingReasons.length).toBeGreaterThan(0)

    const deletion = await deleteUsers({ ids: ["seller-1"] })
    expect(deletion.error).toContain("Hard delete is blocked")
    expect(mocked.state.users.some((user) => user.id === "seller-1")).toBe(true)
  })

  it("archives users by disabling verification and forcing credential refresh", async () => {
    const { archiveUsers } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/users/_lib/actions")

    const result = await archiveUsers({ ids: ["seller-1"] })
    expect(result.error).toBeNull()

    const user = mocked.state.users.find((entry) => entry.id === "seller-1")
    expect(user?.isVerifiedByAdmin).toBe(false)
    expect(user?.emailVerified).toBeNull()
    expect(user?.mustChangePassword).toBe(true)
    expect(user?.sessionVersion).toBe(2)
  })

  it("allows hard delete for empty users only", async () => {
    const { deleteUsers } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/users/_lib/actions")

    const result = await deleteUsers({ ids: ["user-2"] })

    expect(result.error).toBeNull()
    expect((result.data as any)?.deletedCount).toBe(1)
    expect(mocked.state.users.some((entry) => entry.id === "user-2")).toBe(
      false
    )
  })
})
