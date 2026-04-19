import { beforeEach, describe, expect, it, vi } from "vitest"

const mocked = vi.hoisted(() => {
  const baseState = () => ({
    warehouses: [
      {
        id: 10,
        deliveryCompanyId: 101,
        deliveryCompany: {
          name: "FastShip",
          isInternal: false,
        },
      },
    ],
    cities: [
      { id: 77, name: "Rabat", isActive: true },
      { id: 78, name: "Sale", isActive: true },
      { id: 79, name: "Temara", isActive: true },
    ],
    deliveryCompanyCities: [
      { companyId: 101, cityId: 77, isActive: true },
      { companyId: 101, cityId: 78, isActive: true },
    ],
    cityWarehousePolicies: [
      {
        cityId: 77,
        warehouseId: 10,
        isVisible: true,
        isEligible: true,
        priority: 1,
      },
    ],
  })

  const state = baseState()

  const reset = () => {
    const next = baseState()
    Object.assign(state, next)
  }

  const requireAnyPermission = vi.fn(async () => {})
  const revalidateTag = vi.fn()

  const db = {
    warehouse: {
      findUnique: async ({ where }: any) =>
        state.warehouses.find((warehouse) => warehouse.id === where.id) ?? null,
    },
    deliveryCompanyCity: {
      findMany: async ({ where }: any) =>
        state.deliveryCompanyCities
          .filter((mapping) => {
            if (
              where?.companyId !== undefined &&
              mapping.companyId !== where.companyId
            ) {
              return false
            }
            if (
              where?.isActive !== undefined &&
              mapping.isActive !== where.isActive
            ) {
              return false
            }
            return true
          })
          .map((mapping) => ({
            ...mapping,
            city: {
              name:
                state.cities.find((city) => city.id === mapping.cityId)?.name ??
                "Unknown",
            },
          })),
    },
    cityWarehousePolicy: {
      findMany: async ({ where }: any) =>
        state.cityWarehousePolicies.filter((policy) => {
          if (
            where?.warehouseId !== undefined &&
            policy.warehouseId !== where.warehouseId
          ) {
            return false
          }
          if (where?.cityId?.in && !where.cityId.in.includes(policy.cityId)) {
            return false
          }
          return true
        }),
      upsert: async ({ where, create, update }: any) => {
        const key = where.cityId_warehouseId
        const existingIndex = state.cityWarehousePolicies.findIndex(
          (policy) =>
            policy.cityId === key.cityId &&
            policy.warehouseId === key.warehouseId
        )

        if (existingIndex >= 0) {
          state.cityWarehousePolicies[existingIndex] = {
            ...state.cityWarehousePolicies[existingIndex],
            ...update,
          }
        } else {
          state.cityWarehousePolicies.push({ ...create })
        }

        return null
      },
    },
    $transaction: async (arg: any) => {
      if (typeof arg === "function") {
        return arg({
          cityWarehousePolicy: {
            upsert: db.cityWarehousePolicy.upsert,
          },
        })
      }

      return Promise.all(arg)
    },
  }

  return {
    state,
    reset,
    db,
    requireAnyPermission,
    revalidateTag,
  }
})

vi.mock("@/lib/prisma", () => ({
  db: mocked.db,
}))

vi.mock("@/lib/authorize", () => ({
  requireAnyPermission: mocked.requireAnyPermission,
  requirePermission: vi.fn(async () => {}),
}))

vi.mock("next/cache", () => ({
  revalidateTag: mocked.revalidateTag,
  unstable_noStore: vi.fn(),
}))

describe("warehouse routing policy admin actions", () => {
  beforeEach(() => {
    mocked.reset()
    vi.clearAllMocks()
  })

  it("returns default unmapped=false state when policy does not exist", async () => {
    const { getWarehouseCityVisibility } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions")

    const result = await getWarehouseCityVisibility(10)

    expect(result.error).toBeNull()
    expect(result.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          cityId: 78,
          mapped: false,
          isVisible: true,
          isEligible: true,
          priority: 0,
        }),
      ])
    )
  })

  it("saves mapped and unmapped rows in one payload", async () => {
    const { saveWarehouseCityRoutingPolicies } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions")

    const result = await saveWarehouseCityRoutingPolicies({
      warehouseId: 10,
      policies: [
        {
          cityId: 77,
          mapped: true,
          isVisible: true,
          isEligible: true,
          priority: 5.8,
        },
        {
          cityId: 78,
          mapped: false,
          isVisible: true,
          isEligible: true,
          priority: 9,
        },
        {
          cityId: 79,
          mapped: true,
          isVisible: true,
          isEligible: true,
          priority: 1,
        },
      ],
    })

    expect(result.error).toBeNull()
    expect(result.data).toEqual({ updated: 1, removed: 1 })

    expect(mocked.state.cityWarehousePolicies).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          cityId: 77,
          warehouseId: 10,
          isVisible: true,
          isEligible: true,
          priority: 5,
        }),
        expect.objectContaining({
          cityId: 78,
          warehouseId: 10,
          isVisible: false,
          isEligible: false,
          priority: 0,
        }),
      ])
    )

    expect(
      mocked.state.cityWarehousePolicies.some(
        (policy) => policy.cityId === 79 && policy.warehouseId === 10
      )
    ).toBe(false)

    expect(mocked.revalidateTag).toHaveBeenCalledWith("warehouses")
    expect(mocked.revalidateTag).toHaveBeenCalledWith("cities")
  })
})
