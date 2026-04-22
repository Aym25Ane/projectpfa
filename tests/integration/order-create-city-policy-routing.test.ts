import { beforeEach, describe, expect, it, vi } from "vitest"

const mocked = vi.hoisted(() => {
  const baseState = () => ({
    cities: [
      { id: 77, name: "Rabat", normalizedName: "rabat", isActive: true },
    ],
    deliveryCompanyCities: [
      { companyId: 102, cityId: 77, isActive: true },
      { companyId: 101, cityId: 77, isActive: true },
    ],
    warehouses: [
      {
        id: 1,
        name: "W1",
        deliveryCompanyId: 101,
        isActive: true,
        isVisibleToSeller: true,
        isSystem: false,
        routingPriority: 0,
      },
      {
        id: 2,
        name: "W2",
        deliveryCompanyId: 102,
        isActive: true,
        isVisibleToSeller: true,
        isSystem: false,
        routingPriority: 0,
      },
    ],
    warehouseStocks: [
      {
        id: 1001,
        warehouseId: 1,
        productVariantAssignmentId: 3001,
        quantity: 10,
        reservedQuantity: 0,
        productId: 501,
        productName: "Widget",
        productCode: "WGT-001",
        sellingPrice: 40,
      },
      {
        id: 1002,
        warehouseId: 2,
        productVariantAssignmentId: 3001,
        quantity: 10,
        reservedQuantity: 0,
        productId: 501,
        productName: "Widget",
        productCode: "WGT-001",
        sellingPrice: 40,
      },
    ],
    deliveryFees: [
      {
        id: 5001,
        cityId: 77,
        city: "Rabat",
        companyId: 101,
        deliveryType: "INTER_CITY" as const,
        fee: 60,
        localFee: null,
      },
      {
        id: 5002,
        cityId: 77,
        city: "Rabat",
        companyId: 102,
        deliveryType: "INTER_CITY" as const,
        fee: 30,
        localFee: null,
      },
    ],
    cityWarehousePolicies: [
      {
        cityId: 77,
        warehouseId: 1,
        isVisible: false,
        isEligible: false,
        priority: 10,
      },
      {
        cityId: 77,
        warehouseId: 2,
        isVisible: true,
        isEligible: true,
        priority: 0,
      },
    ],
    cityPricingPolicies: [
      {
        id: 9001,
        cityId: 77,
        baseFee: 25,
        localFee: null,
        isActive: true,
        effectiveFrom: new Date("2020-01-01T00:00:00.000Z"),
        effectiveTo: null as Date | null,
      },
    ],
    customers: [] as Array<{ id: number; phone: string; name: string }>,
    createdOrders: [] as Array<Record<string, any>>,
    createdOrderItems: [] as Array<Record<string, any>>,
    stockMovements: [] as Array<Record<string, any>>,
    orderRiskAssessments: [] as Array<Record<string, any>>,
    splitGroups: [] as Array<Record<string, any>>,
  })

  const state = baseState()

  const reset = () => {
    const next = baseState()
    Object.assign(state, next)
  }

  const findStockById = (id: number) =>
    state.warehouseStocks.find((row) => row.id === id)

  function filterCities(where: any) {
    const searchText = where?.name?.contains?.toLowerCase?.() ?? null

    return state.cities.filter((city) => {
      if (where?.isActive !== undefined && city.isActive !== where.isActive)
        return false
      if (searchText && !city.name.toLowerCase().includes(searchText))
        return false

      const companyId = where?.companyCities?.some?.companyId
      if (companyId) {
        const hasCompanyCity = state.deliveryCompanyCities.some(
          (mapping) =>
            mapping.cityId === city.id &&
            mapping.companyId === companyId &&
            mapping.isActive
        )
        if (!hasCompanyCity) return false
      }

      const policyOr = where?.OR
      if (Array.isArray(policyOr) && policyOr.length > 0) {
        const passesOr = policyOr.some((rule: any) => {
          const noneWid = rule?.warehousePolicies?.none?.warehouseId
          if (noneWid != null) {
            return !state.cityWarehousePolicies.some(
              (policy) =>
                policy.cityId === city.id && policy.warehouseId === noneWid
            )
          }
          const someWid = rule?.warehousePolicies?.some?.warehouseId
          if (someWid != null) {
            return state.cityWarehousePolicies.some(
              (policy) =>
                policy.cityId === city.id &&
                policy.warehouseId === someWid &&
                policy.isVisible &&
                policy.isEligible
            )
          }
          return false
        })
        if (!passesOr) return false
      }

      return true
    })
  }

  const tx = {
    city: {
      findUnique: async ({ where }: any) =>
        state.cities.find((city) => city.id === where.id) ?? null,
      findFirst: async ({ where }: any) => {
        if (!where?.normalizedName) return null
        return (
          state.cities.find(
            (city) =>
              city.normalizedName === where.normalizedName && city.isActive
          ) ?? null
        )
      },
      count: async ({ where }: any) => {
        return filterCities(where).length
      },
      findMany: async ({ where, skip = 0, take = 30, orderBy }: any) => {
        const rows = filterCities(where)
        return rows.slice(skip, skip + take).map((city) => ({
          id: city.id,
          name: city.name,
        }))
      },
    },
    deliveryCompanyCity: {
      findMany: async ({ where }: any) =>
        state.deliveryCompanyCities.filter((mapping) => {
          if (
            where?.companyId !== undefined &&
            mapping.companyId !== where.companyId
          )
            return false
          if (
            where?.isActive !== undefined &&
            mapping.isActive !== where.isActive
          )
            return false
          if (where?.city?.isActive !== undefined) {
            const city = state.cities.find((c) => c.id === mapping.cityId)
            if (!city || city.isActive !== where.city.isActive) return false
          }
          return true
        }),
    },
    warehouse: {
      findMany: async ({ where }: any) =>
        state.warehouses
          .filter((warehouse) => {
            if (
              where?.isActive !== undefined &&
              warehouse.isActive !== where.isActive
            ) {
              return false
            }
            if (
              where?.isVisibleToSeller !== undefined &&
              warehouse.isVisibleToSeller !== where.isVisibleToSeller
            ) {
              return false
            }
            if (where?.id?.in && !where.id.in.includes(warehouse.id)) {
              return false
            }
            if (where?.OR?.length) {
              const matchVisible = where.OR.some((rule: any) => {
                if (rule.isVisibleToSeller !== undefined) {
                  return warehouse.isVisibleToSeller === rule.isVisibleToSeller
                }
                if (rule.isSystem !== undefined) {
                  return warehouse.isSystem === rule.isSystem
                }
                return false
              })
              if (!matchVisible) return false
            }
            return true
          })
          .map((warehouse) => ({
            id: warehouse.id,
            name: warehouse.name,
            deliveryCompanyId: warehouse.deliveryCompanyId,
            routingPriority: warehouse.routingPriority ?? 0,
          })),
      findUnique: async ({ where }: any) => {
        const warehouse =
          state.warehouses.find((row) => row.id === where.id) ?? null
        if (!warehouse) return null
        return {
          id: warehouse.id,
          deliveryCompanyId: warehouse.deliveryCompanyId,
        }
      },
    },
    warehouseStock: {
      findMany: async ({ where }: any) => {
        const stockIds: number[] | undefined = where?.id?.in
        const warehouseIds: number[] | undefined = where?.warehouseId?.in
        const assignmentIds: number[] | undefined =
          where?.productVariantAssignmentId?.in
        return state.warehouseStocks
          .filter((stock) => {
            if (stockIds && !stockIds.includes(stock.id)) return false
            if (warehouseIds && !warehouseIds.includes(stock.warehouseId))
              return false
            if (
              assignmentIds &&
              !assignmentIds.includes(stock.productVariantAssignmentId)
            ) {
              return false
            }
            return true
          })
          .map((stock) => ({
            id: stock.id,
            warehouseId: stock.warehouseId,
            productVariantAssignmentId: stock.productVariantAssignmentId,
            quantity: stock.quantity,
            reservedQuantity: stock.reservedQuantity,
            productVariantAssignment: {
              productId: stock.productId,
              product: {
                sellingPrice: stock.sellingPrice,
              },
            },
          }))
      },
      findUnique: async ({ where }: any) => {
        const stock = findStockById(where.id)
        if (!stock) return null
        return {
          id: stock.id,
          warehouseId: stock.warehouseId,
          quantity: stock.quantity,
          reservedQuantity: stock.reservedQuantity,
          productVariantAssignment: {
            product: {
              name: stock.productName,
              code: stock.productCode,
              sellingPrice: stock.sellingPrice,
            },
          },
        }
      },
      update: async ({ where, data }: any) => {
        const stock = findStockById(where.id)
        if (!stock) throw new Error("Stock row not found")

        if (data?.reservedQuantity?.increment) {
          stock.reservedQuantity += data.reservedQuantity.increment
        }
        if (data?.reservedQuantity?.decrement) {
          stock.reservedQuantity -= data.reservedQuantity.decrement
        }
        if (data?.quantity?.increment) {
          stock.quantity += data.quantity.increment
        }
        if (data?.quantity?.decrement) {
          stock.quantity -= data.quantity.decrement
        }

        return stock
      },
    },
    deliveryFee: {
      findMany: async ({ where }: any) =>
        state.deliveryFees
          .filter((fee) => {
            if (where?.cityId !== undefined && fee.cityId !== where.cityId)
              return false
            if (where?.companyId !== undefined) {
              const companyFilter = where.companyId
              if (
                companyFilter &&
                typeof companyFilter === "object" &&
                Array.isArray(companyFilter.in)
              ) {
                if (!companyFilter.in.includes(fee.companyId)) {
                  return false
                }
              } else if (fee.companyId !== companyFilter) {
                return false
              }
            }
            return true
          })
          .map((fee) => ({
            id: fee.id,
            companyId: fee.companyId,
            deliveryType: fee.deliveryType,
            fee: fee.fee,
            localFee: fee.localFee,
          })),
      findUnique: async ({ where }: any) => {
        const fee =
          state.deliveryFees.find((row) => row.id === where.id) ?? null
        if (!fee) return null
        return {
          id: fee.id,
          city: fee.city,
          cityId: fee.cityId,
          companyId: fee.companyId,
          fee: fee.fee,
        }
      },
    },
    cityWarehousePolicy: {
      findMany: async ({ where }: any) =>
        state.cityWarehousePolicies
          .filter((row) => {
            if (where?.cityId !== undefined && row.cityId !== where.cityId)
              return false
            if (
              where?.warehouseId?.in &&
              !where.warehouseId.in.includes(row.warehouseId)
            ) {
              return false
            }
            if (
              where?.isEligible !== undefined &&
              row.isEligible !== where.isEligible
            ) {
              return false
            }
            if (
              where?.isVisible !== undefined &&
              row.isVisible !== where.isVisible
            ) {
              return false
            }
            return true
          })
          .map((row) => ({
            cityId: row.cityId,
            warehouseId: row.warehouseId,
            isVisible: row.isVisible,
            isEligible: row.isEligible,
            priority: row.priority ?? 0,
          })),
      findFirst: async ({ where }: any) => {
        const selected = state.cityWarehousePolicies.find((row) => {
          if (where?.cityId !== undefined && row.cityId !== where.cityId)
            return false
          if (
            where?.warehouseId !== undefined &&
            row.warehouseId !== where.warehouseId
          ) {
            return false
          }
          if (
            where?.isVisible !== undefined &&
            row.isVisible !== where.isVisible
          ) {
            return false
          }
          if (
            where?.isEligible !== undefined &&
            row.isEligible !== where.isEligible
          ) {
            return false
          }
          return true
        })

        if (!selected) return null

        return {
          id: 1,
          cityId: selected.cityId,
          warehouseId: selected.warehouseId,
          isVisible: selected.isVisible,
          isEligible: selected.isEligible,
          priority: selected.priority ?? 0,
        }
      },
    },
    cityPricingPolicy: {
      findFirst: async ({ where }: any) => {
        const now = new Date()
        const active = state.cityPricingPolicies.filter((policy) => {
          if (where?.cityId !== undefined && policy.cityId !== where.cityId)
            return false
          if (
            where?.isActive !== undefined &&
            policy.isActive !== where.isActive
          ) {
            return false
          }
          if (policy.effectiveFrom > now) return false
          if (policy.effectiveTo && policy.effectiveTo <= now) return false
          return true
        })
        if (!active.length) return null
        const selected = [...active].sort(
          (a, b) => b.effectiveFrom.getTime() - a.effectiveFrom.getTime()
        )[0]
        return {
          id: selected.id,
          baseFee: selected.baseFee,
          localFee: selected.localFee,
        }
      },
    },
    cityWarehousePricingOverride: {
      findMany: async ({ where }: any) => [] as any,
      findFirst: async () => null,
    },
    customer: {
      findUnique: async ({ where }: any) =>
        state.customers.find((row) => row.phone === where.phone) ?? null,
      create: async ({ data }: any) => {
        const customer = {
          id: 8000 + state.customers.length + 1,
          phone: data.phone,
          name: data.name,
        }
        state.customers.push(customer)
        return customer
      },
    },
    order: {
      create: async ({ data }: any) => {
        const order = {
          id: 9000 + state.createdOrders.length + 1,
          ...data,
        }
        state.createdOrders.push(order)
        return order
      },
    },
    orderRiskAssessment: {
      create: async ({ data }: any) => {
        state.orderRiskAssessments.push(data)
        return data
      },
    },
    orderSplitGroup: {
      create: async ({ data }: any) => {
        const group = {
          id: `split-group-${state.splitGroups.length + 1}`,
          ...data,
        }
        state.splitGroups.push(group)
        return group
      },
    },
    orderItem: {
      create: async ({ data }: any) => {
        state.createdOrderItems.push(data)
        return data
      },
    },
    stockMovement: {
      create: async ({ data }: any) => {
        state.stockMovements.push(data)
        return data
      },
    },
  }

  const db = {
    ...tx,
    user: {
      findUnique: async ({ where }: any) => {
        if (where.id !== "seller-1") return null
        return {
          firstName: "Seller",
          lastName: "One",
          storeName: "StoreOne",
        }
      },
    },
    $transaction: async (fn: any) => fn(tx),
  }

  return {
    state,
    reset,
    db,
    revalidatePath: vi.fn(),
    revalidateTag: vi.fn(),
    requirePermission: vi.fn(async () => {}),
    auth: vi.fn(async () => ({ user: { id: "user-1" } })),
    getEffectiveSellerId: vi.fn(async () => "seller-1"),
    evaluateForceConfirmRisk: vi.fn(async () => ({
      policyId: "risk-policy-1",
      policyVersion: 1,
      decision: "NORMAL",
      score: 0,
      triggeredRules: [],
      metricsSnapshot: {},
      reasons: [],
    })),
    resolveOrderStatusFromRisk: vi.fn((status: string) => status),
    notifyNewOrder: vi.fn(async () => {}),
    logTeamMemberActivity: vi.fn(async () => {}),
    isSplitOrderSuggestionEnabled: vi.fn(() => true),
  }
})

vi.mock("next/cache", () => ({
  revalidatePath: mocked.revalidatePath,
  revalidateTag: mocked.revalidateTag,
}))

vi.mock("@/lib/prisma", () => ({
  db: mocked.db,
}))

vi.mock("@/lib/authorize", () => ({
  requirePermission: mocked.requirePermission,
}))

vi.mock("@/auth", () => ({
  auth: mocked.auth,
}))

vi.mock("@/lib/data-scope", () => ({
  getEffectiveSellerId: mocked.getEffectiveSellerId,
}))

vi.mock("@/lib/order-risk/engine", () => ({
  evaluateForceConfirmRisk: mocked.evaluateForceConfirmRisk,
}))

vi.mock("@/lib/order-risk/order-status", () => ({
  resolveOrderStatusFromRisk: mocked.resolveOrderStatusFromRisk,
}))

vi.mock("@/lib/notifications", () => ({
  notifyNewOrder: mocked.notifyNewOrder,
}))

vi.mock("@/actions/seller-team/activity", () => ({
  logTeamMemberActivity: mocked.logTeamMemberActivity,
}))

vi.mock("@/lib/feature-flags", () => ({
  isSplitOrderSuggestionEnabled: mocked.isSplitOrderSuggestionEnabled,
}))

describe("warehouse-agnostic create-order integration", () => {
  beforeEach(() => {
    mocked.reset()
    vi.clearAllMocks()
    mocked.isSplitOrderSuggestionEnabled.mockReturnValue(true)
  })

  it("uses city-owned routing policy from preview through transactional create", async () => {
    const { createOrder, previewOrderRoute, searchDeliveryCities } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions")

    const searchable = await searchDeliveryCities(2, "rab", 0, 30)
    expect(searchable.total).toBe(1)
    expect(searchable.cities).toEqual([{ city: "Rabat", cityId: 77 }])

    const preview = await previewOrderRoute({
      destinationCityId: 77,
      preferredWarehouseId: 1,
      sellerScoped: true,
      items: [{ variantAssignmentId: 3001, quantity: 2 }],
    })

    expect(preview.success).toBe(true)
    expect(preview.route?.warehouseId).toBe(2)
    expect(preview.route?.deliveryFeeId).toBe(5002)
    expect(preview.route?.pricingSource).toBe("CITY_POLICY")
    expect(preview.route?.deliveryFeeAmount).toBe(25)

    const result = await createOrder({
      warehouseId: 1,
      destinationCityId: 77,
      customerInfo: {
        name: "Test Customer",
        phone: "0612345678",
        address: "Rabat center",
        city: "Rabat",
      },
      items: [
        {
          productId: 501,
          variantAssignmentId: 3001,
          warehouseStockId: 1001,
          quantity: 2,
          sellingPrice: 55,
        },
      ],
      deliveryFeeId: 5001,
      deliveryFeeAmount: 999,
      paymentMethod: "CASH_ON_DELIVERY",
      status: "NOT_CONFIRMED",
      notes: "",
    })

    expect(result.success).toBe(true)
    expect(result.deliveryFeeAmount).toBe(25)

    expect(mocked.state.createdOrders).toHaveLength(1)
    const createdOrder = mocked.state.createdOrders[0]
    expect(createdOrder.fulfillmentWarehouseId).toBe(2)
    expect(createdOrder.deliveryFeeId).toBe(5002)
    expect(createdOrder.deliveryFeeAmount).toBe(25)
    expect(createdOrder.pricingPolicyId).toBe(9001)
    expect(createdOrder.pricingSource).toBe("CITY_POLICY")
    expect(createdOrder.destinationCityId).toBe(77)

    expect(mocked.state.createdOrderItems).toHaveLength(1)
    expect(mocked.state.createdOrderItems[0]?.warehouseStockId).toBe(1002)

    const routedStock = mocked.state.warehouseStocks.find(
      (row) => row.id === 1002
    )
    expect(routedStock?.reservedQuantity).toBe(2)
  })

  it("creates a large multi-product order using one routed warehouse for all items", async () => {
    mocked.state.warehouseStocks.push(
      {
        id: 1102,
        warehouseId: 1,
        productVariantAssignmentId: 3002,
        quantity: 30,
        reservedQuantity: 0,
        productId: 502,
        productName: "Shirt",
        productCode: "SHT-001",
        sellingPrice: 50,
      },
      {
        id: 1103,
        warehouseId: 1,
        productVariantAssignmentId: 3003,
        quantity: 30,
        reservedQuantity: 0,
        productId: 503,
        productName: "Pants",
        productCode: "PNT-001",
        sellingPrice: 70,
      },
      {
        id: 1202,
        warehouseId: 2,
        productVariantAssignmentId: 3002,
        quantity: 40,
        reservedQuantity: 1,
        productId: 502,
        productName: "Shirt",
        productCode: "SHT-001",
        sellingPrice: 50,
      },
      {
        id: 1203,
        warehouseId: 2,
        productVariantAssignmentId: 3003,
        quantity: 60,
        reservedQuantity: 4,
        productId: 503,
        productName: "Pants",
        productCode: "PNT-001",
        sellingPrice: 70,
      },
      {
        id: 1204,
        warehouseId: 2,
        productVariantAssignmentId: 3004,
        quantity: 20,
        reservedQuantity: 0,
        productId: 504,
        productName: "Jacket",
        productCode: "JKT-001",
        sellingPrice: 90,
      },
      {
        id: 1205,
        warehouseId: 2,
        productVariantAssignmentId: 3005,
        quantity: 15,
        reservedQuantity: 0,
        productId: 505,
        productName: "Hat",
        productCode: "HAT-001",
        sellingPrice: 30,
      },
      {
        id: 1206,
        warehouseId: 2,
        productVariantAssignmentId: 3006,
        quantity: 25,
        reservedQuantity: 3,
        productId: 506,
        productName: "Shoes",
        productCode: "SHO-001",
        sellingPrice: 110,
      }
    )

    const { createOrder, previewOrderRoute } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions")

    const cartItems = [
      { variantAssignmentId: 3001, quantity: 3 },
      { variantAssignmentId: 3002, quantity: 5 },
      { variantAssignmentId: 3003, quantity: 7 },
      { variantAssignmentId: 3004, quantity: 2 },
      { variantAssignmentId: 3005, quantity: 4 },
      { variantAssignmentId: 3006, quantity: 6 },
    ]

    const preview = await previewOrderRoute({
      destinationCityId: 77,
      preferredWarehouseId: 1,
      sellerScoped: true,
      items: cartItems,
    })

    expect(preview.success).toBe(true)
    expect(preview.route?.warehouseId).toBe(2)
    expect(preview.route?.items).toHaveLength(6)

    const result = await createOrder({
      warehouseId: 1,
      destinationCityId: 77,
      customerInfo: {
        name: "Bulk Customer",
        phone: "0612345000",
        address: "Rabat agdal",
        city: "Rabat",
      },
      items: [
        {
          productId: 501,
          variantAssignmentId: 3001,
          warehouseStockId: 1001,
          quantity: 3,
          sellingPrice: 45,
        },
        {
          productId: 502,
          variantAssignmentId: 3002,
          warehouseStockId: 1102,
          quantity: 5,
          sellingPrice: 55,
        },
        {
          productId: 503,
          variantAssignmentId: 3003,
          warehouseStockId: 1103,
          quantity: 7,
          sellingPrice: 75,
        },
        {
          productId: 504,
          variantAssignmentId: 3004,
          warehouseStockId: 1204,
          quantity: 2,
          sellingPrice: 95,
        },
        {
          productId: 505,
          variantAssignmentId: 3005,
          warehouseStockId: 1205,
          quantity: 4,
          sellingPrice: 35,
        },
        {
          productId: 506,
          variantAssignmentId: 3006,
          warehouseStockId: 1206,
          quantity: 6,
          sellingPrice: 120,
        },
      ],
      deliveryFeeId: 5001,
      deliveryFeeAmount: 999,
      paymentMethod: "CASH_ON_DELIVERY",
      status: "NOT_CONFIRMED",
      notes: "large mixed order",
    })

    expect(result.success).toBe(true)
    expect(result.deliveryFeeAmount).toBe(25)

    expect(mocked.state.createdOrders).toHaveLength(1)
    const createdOrder = mocked.state.createdOrders[0]
    expect(createdOrder.fulfillmentWarehouseId).toBe(2)
    expect(createdOrder.deliveryFeeId).toBe(5002)
    expect(createdOrder.pricingPolicyId).toBe(9001)

    expect(mocked.state.createdOrderItems).toHaveLength(6)
    const createdStockIds = mocked.state.createdOrderItems.map(
      (item) => item.warehouseStockId
    )
    expect(createdStockIds).toEqual([1002, 1202, 1203, 1204, 1205, 1206])

    const w1Stock3002 = mocked.state.warehouseStocks.find(
      (row) => row.id === 1102
    )
    const w2Stock3002 = mocked.state.warehouseStocks.find(
      (row) => row.id === 1202
    )
    const w2Stock3003 = mocked.state.warehouseStocks.find(
      (row) => row.id === 1203
    )
    const w2Stock3006 = mocked.state.warehouseStocks.find(
      (row) => row.id === 1206
    )

    expect(w1Stock3002?.reservedQuantity).toBe(0)
    expect(w2Stock3002?.reservedQuantity).toBe(6)
    expect(w2Stock3003?.reservedQuantity).toBe(11)
    expect(w2Stock3006?.reservedQuantity).toBe(9)
    expect(mocked.state.stockMovements).toHaveLength(6)
  })

  it("creates confirmed multi-item order and decrements stock quantities", async () => {
    mocked.state.warehouseStocks.push(
      {
        id: 1202,
        warehouseId: 2,
        productVariantAssignmentId: 3002,
        quantity: 25,
        reservedQuantity: 0,
        productId: 502,
        productName: "Shirt",
        productCode: "SHT-001",
        sellingPrice: 50,
      },
      {
        id: 1203,
        warehouseId: 2,
        productVariantAssignmentId: 3003,
        quantity: 40,
        reservedQuantity: 2,
        productId: 503,
        productName: "Pants",
        productCode: "PNT-001",
        sellingPrice: 70,
      },
      {
        id: 1204,
        warehouseId: 2,
        productVariantAssignmentId: 3004,
        quantity: 10,
        reservedQuantity: 0,
        productId: 504,
        productName: "Jacket",
        productCode: "JKT-001",
        sellingPrice: 90,
      }
    )

    const { createOrder } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions")

    const result = await createOrder({
      warehouseId: 1,
      destinationCityId: 77,
      customerInfo: {
        name: "Confirmed Customer",
        phone: "0612345002",
        address: "Rabat ocean",
        city: "Rabat",
      },
      items: [
        {
          productId: 501,
          variantAssignmentId: 3001,
          warehouseStockId: 1001,
          quantity: 3,
          sellingPrice: 45,
        },
        {
          productId: 502,
          variantAssignmentId: 3002,
          warehouseStockId: 1202,
          quantity: 5,
          sellingPrice: 55,
        },
        {
          productId: 503,
          variantAssignmentId: 3003,
          warehouseStockId: 1203,
          quantity: 7,
          sellingPrice: 75,
        },
        {
          productId: 504,
          variantAssignmentId: 3004,
          warehouseStockId: 1204,
          quantity: 2,
          sellingPrice: 95,
        },
      ],
      deliveryFeeId: 5001,
      deliveryFeeAmount: 999,
      paymentMethod: "CASH_ON_DELIVERY",
      status: "CONFIRMED",
      notes: "confirmed mixed order",
    })

    expect(result.success).toBe(true)
    expect(mocked.state.createdOrders).toHaveLength(1)
    expect(mocked.state.createdOrderItems).toHaveLength(4)
    expect(mocked.state.stockMovements).toHaveLength(4)
    expect(
      mocked.state.stockMovements.every(
        (movement) => movement.type === "SALE" && movement.quantity < 0
      )
    ).toBe(true)

    const stock3001 = mocked.state.warehouseStocks.find(
      (row) => row.id === 1002
    )
    const stock3002 = mocked.state.warehouseStocks.find(
      (row) => row.id === 1202
    )
    const stock3003 = mocked.state.warehouseStocks.find(
      (row) => row.id === 1203
    )
    const stock3004 = mocked.state.warehouseStocks.find(
      (row) => row.id === 1204
    )

    expect(stock3001?.quantity).toBe(7)
    expect(stock3001?.reservedQuantity).toBe(0)
    expect(stock3002?.quantity).toBe(20)
    expect(stock3002?.reservedQuantity).toBe(0)
    expect(stock3003?.quantity).toBe(33)
    expect(stock3003?.reservedQuantity).toBe(2)
    expect(stock3004?.quantity).toBe(8)
    expect(stock3004?.reservedQuantity).toBe(0)
  })

  it("rejects large multi-item order when one variant becomes insufficient", async () => {
    mocked.state.warehouseStocks.push(
      {
        id: 1202,
        warehouseId: 2,
        productVariantAssignmentId: 3002,
        quantity: 3,
        reservedQuantity: 2,
        productId: 502,
        productName: "Shirt",
        productCode: "SHT-001",
        sellingPrice: 50,
      },
      {
        id: 1203,
        warehouseId: 2,
        productVariantAssignmentId: 3003,
        quantity: 20,
        reservedQuantity: 0,
        productId: 503,
        productName: "Pants",
        productCode: "PNT-001",
        sellingPrice: 70,
      }
    )

    const { createOrder } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions")

    const result = await createOrder({
      warehouseId: 1,
      destinationCityId: 77,
      customerInfo: {
        name: "Failing Customer",
        phone: "0612345001",
        address: "Rabat hay riad",
        city: "Rabat",
      },
      items: [
        {
          productId: 501,
          variantAssignmentId: 3001,
          warehouseStockId: 1001,
          quantity: 2,
          sellingPrice: 45,
        },
        {
          productId: 502,
          variantAssignmentId: 3002,
          warehouseStockId: 1202,
          quantity: 2,
          sellingPrice: 55,
        },
        {
          productId: 503,
          variantAssignmentId: 3003,
          warehouseStockId: 1203,
          quantity: 2,
          sellingPrice: 75,
        },
      ],
      deliveryFeeId: 5001,
      deliveryFeeAmount: 999,
      paymentMethod: "CASH_ON_DELIVERY",
      status: "NOT_CONFIRMED",
      notes: "should fail",
    })

    expect(result.success).toBe(false)
    expect(result.error).toContain("requested stock")
    expect(mocked.state.createdOrders).toHaveLength(0)
    expect(mocked.state.createdOrderItems).toHaveLength(0)
    expect(mocked.state.stockMovements).toHaveLength(0)
  })

  it("prefers city policy priority over lower fee when both are non-local", async () => {
    mocked.state.warehouses[0]!.routingPriority = 10
    mocked.state.warehouses[1]!.routingPriority = 10
    mocked.state.cityWarehousePolicies = [
      {
        cityId: 77,
        warehouseId: 1,
        isVisible: true,
        isEligible: true,
        priority: 0,
      },
      {
        cityId: 77,
        warehouseId: 2,
        isVisible: true,
        isEligible: true,
        priority: 5,
      },
    ]
    mocked.state.deliveryFees = [
      {
        id: 5001,
        cityId: 77,
        city: "Rabat",
        companyId: 101,
        deliveryType: "INTER_CITY",
        fee: 50,
        localFee: null,
      },
      {
        id: 5002,
        cityId: 77,
        city: "Rabat",
        companyId: 102,
        deliveryType: "INTER_CITY",
        fee: 10,
        localFee: null,
      },
    ]

    const { previewOrderRoute } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions")

    const preview = await previewOrderRoute({
      destinationCityId: 77,
      sellerScoped: true,
      items: [{ variantAssignmentId: 3001, quantity: 1 }],
    })

    expect(preview.success).toBe(true)
    expect(preview.route?.warehouseId).toBe(1)
  })

  it("uses global warehouse routing priority when city priorities tie", async () => {
    mocked.state.warehouses[0]!.routingPriority = 4
    mocked.state.warehouses[1]!.routingPriority = 1
    mocked.state.cityWarehousePolicies = [
      {
        cityId: 77,
        warehouseId: 1,
        isVisible: true,
        isEligible: true,
        priority: 0,
      },
      {
        cityId: 77,
        warehouseId: 2,
        isVisible: true,
        isEligible: true,
        priority: 0,
      },
    ]
    mocked.state.deliveryFees = [
      {
        id: 5001,
        cityId: 77,
        city: "Rabat",
        companyId: 101,
        deliveryType: "INTER_CITY",
        fee: 50,
        localFee: null,
      },
      {
        id: 5002,
        cityId: 77,
        city: "Rabat",
        companyId: 102,
        deliveryType: "INTER_CITY",
        fee: 50,
        localFee: null,
      },
    ]

    const { previewOrderRoute } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions")

    const preview = await previewOrderRoute({
      destinationCityId: 77,
      sellerScoped: true,
      items: [{ variantAssignmentId: 3001, quantity: 1 }],
    })

    expect(preview.success).toBe(true)
    expect(preview.route?.warehouseId).toBe(2)
  })

  it("allows routing fallback when city has no explicit policy rows", async () => {
    mocked.state.warehouses[0]!.routingPriority = 6
    mocked.state.warehouses[1]!.routingPriority = 0
    mocked.state.cityWarehousePolicies = []
    mocked.state.deliveryFees = [
      {
        id: 5001,
        cityId: 77,
        city: "Rabat",
        companyId: 101,
        deliveryType: "INTER_CITY",
        fee: 50,
        localFee: null,
      },
      {
        id: 5002,
        cityId: 77,
        city: "Rabat",
        companyId: 102,
        deliveryType: "INTER_CITY",
        fee: 50,
        localFee: null,
      },
    ]

    const { previewOrderRoute } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions")

    const preview = await previewOrderRoute({
      destinationCityId: 77,
      sellerScoped: true,
      items: [{ variantAssignmentId: 3001, quantity: 1 }],
    })

    expect(preview.success).toBe(true)
    expect(preview.route?.warehouseId).toBe(2)
  })

  it("re-resolves route at create time when policies change after preview", async () => {
    const { createOrder, previewOrderRoute } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions")

    const preview = await previewOrderRoute({
      destinationCityId: 77,
      preferredWarehouseId: 2,
      sellerScoped: true,
      items: [{ variantAssignmentId: 3001, quantity: 2 }],
    })

    expect(preview.success).toBe(true)
    expect(preview.route?.warehouseId).toBe(2)

    mocked.state.cityWarehousePolicies = [
      {
        cityId: 77,
        warehouseId: 1,
        isVisible: true,
        isEligible: true,
        priority: 0,
      },
      {
        cityId: 77,
        warehouseId: 2,
        isVisible: true,
        isEligible: false,
        priority: 0,
      },
    ]

    const result = await createOrder({
      warehouseId: 2,
      destinationCityId: 77,
      customerInfo: {
        name: "Policy Drift Customer",
        phone: "0612345010",
        address: "Rabat medina",
        city: "Rabat",
      },
      items: [
        {
          productId: 501,
          variantAssignmentId: 3001,
          warehouseStockId: 1002,
          quantity: 2,
          sellingPrice: 55,
        },
      ],
      deliveryFeeId: 5002,
      deliveryFeeAmount: 999,
      paymentMethod: "CASH_ON_DELIVERY",
      status: "NOT_CONFIRMED",
      notes: "policy changed after preview",
    })

    expect(result.success).toBe(true)
    expect(result.deliveryFeeAmount).toBe(25)

    expect(mocked.state.createdOrders).toHaveLength(1)
    const createdOrder = mocked.state.createdOrders[0]
    expect(createdOrder.fulfillmentWarehouseId).toBe(1)
    expect(createdOrder.deliveryFeeId).toBe(5001)

    expect(mocked.state.createdOrderItems).toHaveLength(1)
    expect(mocked.state.createdOrderItems[0]?.warehouseStockId).toBe(1001)

    const w1Stock = mocked.state.warehouseStocks.find((row) => row.id === 1001)
    const w2Stock = mocked.state.warehouseStocks.find((row) => row.id === 1002)
    expect(w1Stock?.reservedQuantity).toBe(2)
    expect(w2Stock?.reservedQuantity).toBe(0)
  })

  it("fails create when city policies make all warehouses ineligible after preview", async () => {
    const { createOrder, previewOrderRoute } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions")

    const preview = await previewOrderRoute({
      destinationCityId: 77,
      sellerScoped: true,
      items: [{ variantAssignmentId: 3001, quantity: 1 }],
    })

    expect(preview.success).toBe(true)
    expect(preview.route?.warehouseId).toBe(2)

    mocked.state.cityWarehousePolicies = [
      {
        cityId: 77,
        warehouseId: 1,
        isVisible: true,
        isEligible: false,
        priority: 0,
      },
      {
        cityId: 77,
        warehouseId: 2,
        isVisible: true,
        isEligible: false,
        priority: 0,
      },
    ]

    const result = await createOrder({
      warehouseId: 2,
      destinationCityId: 77,
      customerInfo: {
        name: "Now Ineligible",
        phone: "0612345011",
        address: "Rabat center",
        city: "Rabat",
      },
      items: [
        {
          productId: 501,
          variantAssignmentId: 3001,
          warehouseStockId: 1002,
          quantity: 1,
          sellingPrice: 55,
        },
      ],
      deliveryFeeId: 5002,
      deliveryFeeAmount: 999,
      paymentMethod: "CASH_ON_DELIVERY",
      status: "NOT_CONFIRMED",
      notes: "should fail after policy change",
    })

    expect(result.success).toBe(false)
    expect(result.error).toContain(
      "No eligible fulfillment warehouse can serve this city"
    )
    expect(mocked.state.createdOrders).toHaveLength(0)
    expect(mocked.state.createdOrderItems).toHaveLength(0)
  })

  it("searchDeliveryCities excludes city when warehouse policy exists but is ineligible", async () => {
    mocked.state.cityWarehousePolicies = [
      {
        cityId: 77,
        warehouseId: 2,
        isVisible: true,
        isEligible: false,
        priority: 0,
      },
    ]

    const { searchDeliveryCities } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions")

    const result = await searchDeliveryCities(2, "rab", 0, 30)

    expect(result.total).toBe(0)
    expect(result.cities).toEqual([])
  })

  it("searchDeliveryCities allows city fallback when no policy rows exist", async () => {
    mocked.state.cityWarehousePolicies = []

    const { searchDeliveryCities } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions")

    const result = await searchDeliveryCities(2, "rab", 0, 30)

    expect(result.total).toBe(1)
    expect(result.cities).toEqual([{ city: "Rabat", cityId: 77 }])
  })

  it("re-routes on create when previewed warehouse loses stock but fallback warehouse can fulfill", async () => {
    mocked.state.cityWarehousePolicies = [
      {
        cityId: 77,
        warehouseId: 1,
        isVisible: true,
        isEligible: true,
        priority: 0,
      },
      {
        cityId: 77,
        warehouseId: 2,
        isVisible: true,
        isEligible: true,
        priority: 0,
      },
    ]
    mocked.state.warehouses[0]!.routingPriority = 5
    mocked.state.warehouses[1]!.routingPriority = 0

    const { createOrder, previewOrderRoute } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions")

    const preview = await previewOrderRoute({
      destinationCityId: 77,
      sellerScoped: true,
      items: [{ variantAssignmentId: 3001, quantity: 3 }],
    })

    expect(preview.success).toBe(true)
    expect(preview.route?.warehouseId).toBe(2)

    const stockInPreviewWarehouse = mocked.state.warehouseStocks.find(
      (row) => row.id === 1002
    )
    expect(stockInPreviewWarehouse).toBeTruthy()
    stockInPreviewWarehouse!.reservedQuantity = 10

    const result = await createOrder({
      warehouseId: 2,
      destinationCityId: 77,
      customerInfo: {
        name: "Stock Drift Reroute",
        phone: "0612345012",
        address: "Rabat route switch",
        city: "Rabat",
      },
      items: [
        {
          productId: 501,
          variantAssignmentId: 3001,
          warehouseStockId: 1002,
          quantity: 3,
          sellingPrice: 60,
        },
      ],
      deliveryFeeId: 5002,
      deliveryFeeAmount: 999,
      paymentMethod: "CASH_ON_DELIVERY",
      status: "NOT_CONFIRMED",
      notes: "reroute after preview stock drift",
    })

    expect(result.success).toBe(true)
    expect(result.deliveryFeeAmount).toBe(25)

    expect(mocked.state.createdOrders).toHaveLength(1)
    const createdOrder = mocked.state.createdOrders[0]
    expect(createdOrder.fulfillmentWarehouseId).toBe(1)
    expect(createdOrder.deliveryFeeId).toBe(5001)

    expect(mocked.state.createdOrderItems).toHaveLength(1)
    expect(mocked.state.createdOrderItems[0]?.warehouseStockId).toBe(1001)

    const w1Stock = mocked.state.warehouseStocks.find((row) => row.id === 1001)
    const w2Stock = mocked.state.warehouseStocks.find((row) => row.id === 1002)
    expect(w1Stock?.reservedQuantity).toBe(3)
    expect(w2Stock?.reservedQuantity).toBe(10)
  })

  it("fails create when stock drifts after preview and no warehouse can fulfill", async () => {
    mocked.state.cityWarehousePolicies = []

    const { createOrder, previewOrderRoute } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions")

    const preview = await previewOrderRoute({
      destinationCityId: 77,
      sellerScoped: true,
      items: [{ variantAssignmentId: 3001, quantity: 2 }],
    })

    expect(preview.success).toBe(true)

    const w1Stock = mocked.state.warehouseStocks.find((row) => row.id === 1001)
    const w2Stock = mocked.state.warehouseStocks.find((row) => row.id === 1002)
    expect(w1Stock).toBeTruthy()
    expect(w2Stock).toBeTruthy()
    w1Stock!.reservedQuantity = 10
    w2Stock!.reservedQuantity = 10

    const result = await createOrder({
      warehouseId: 2,
      destinationCityId: 77,
      customerInfo: {
        name: "Stock Drift Failure",
        phone: "0612345013",
        address: "Rabat no stock",
        city: "Rabat",
      },
      items: [
        {
          productId: 501,
          variantAssignmentId: 3001,
          warehouseStockId: 1002,
          quantity: 2,
          sellingPrice: 60,
        },
      ],
      deliveryFeeId: 5002,
      deliveryFeeAmount: 999,
      paymentMethod: "CASH_ON_DELIVERY",
      status: "NOT_CONFIRMED",
      notes: "fail after preview stock drift",
    })

    expect(result.success).toBe(false)
    expect(result.error).toContain(
      "No eligible fulfillment warehouse can serve this city"
    )
    expect(mocked.state.createdOrders).toHaveLength(0)
    expect(mocked.state.createdOrderItems).toHaveLength(0)
    expect(mocked.state.stockMovements).toHaveLength(0)
  })

  it("suggests split plan when no single warehouse can fulfill full cart", async () => {
    mocked.state.cityWarehousePolicies = [
      {
        cityId: 77,
        warehouseId: 1,
        isVisible: true,
        isEligible: true,
        priority: 0,
      },
      {
        cityId: 77,
        warehouseId: 2,
        isVisible: true,
        isEligible: true,
        priority: 1,
      },
    ]

    mocked.state.warehouseStocks = [
      {
        id: 2001,
        warehouseId: 1,
        productVariantAssignmentId: 4101,
        quantity: 5,
        reservedQuantity: 0,
        productId: 801,
        productName: "Alpha",
        productCode: "ALP-001",
        sellingPrice: 20,
      },
      {
        id: 2002,
        warehouseId: 2,
        productVariantAssignmentId: 4102,
        quantity: 6,
        reservedQuantity: 0,
        productId: 802,
        productName: "Beta",
        productCode: "BET-001",
        sellingPrice: 30,
      },
    ]

    const { previewOrderRoute, previewSplitOrderPlan } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions")

    const singlePreview = await previewOrderRoute({
      destinationCityId: 77,
      sellerScoped: true,
      items: [
        { variantAssignmentId: 4101, quantity: 2 },
        { variantAssignmentId: 4102, quantity: 3 },
      ],
    })

    expect(singlePreview.success).toBe(false)

    const splitPreview = await previewSplitOrderPlan({
      destinationCityId: 77,
      sellerScoped: true,
      maxSplitOrders: 3,
      items: [
        { variantAssignmentId: 4101, quantity: 2, sellingPrice: 45 },
        { variantAssignmentId: 4102, quantity: 3, sellingPrice: 55 },
      ],
    })

    expect(splitPreview.success).toBe(true)
    expect(splitPreview.plan?.splitCount).toBe(2)
    expect(splitPreview.plan?.orders).toHaveLength(2)
    const warehouseIds = splitPreview.plan?.orders.map(
      (order) => order.warehouseId
    )
    expect(warehouseIds?.sort((a, b) => a - b)).toEqual([1, 2])
  })

  it("creates split orders transactionally from split plan", async () => {
    mocked.state.cityWarehousePolicies = [
      {
        cityId: 77,
        warehouseId: 1,
        isVisible: true,
        isEligible: true,
        priority: 0,
      },
      {
        cityId: 77,
        warehouseId: 2,
        isVisible: true,
        isEligible: true,
        priority: 1,
      },
    ]

    mocked.state.warehouseStocks = [
      {
        id: 2101,
        warehouseId: 1,
        productVariantAssignmentId: 4201,
        quantity: 7,
        reservedQuantity: 0,
        productId: 901,
        productName: "Gamma",
        productCode: "GAM-001",
        sellingPrice: 25,
      },
      {
        id: 2102,
        warehouseId: 2,
        productVariantAssignmentId: 4202,
        quantity: 9,
        reservedQuantity: 1,
        productId: 902,
        productName: "Delta",
        productCode: "DEL-001",
        sellingPrice: 35,
      },
    ]

    const { createSplitOrders } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions")

    const result = await createSplitOrders({
      destinationCityId: 77,
      customerInfo: {
        name: "Split Customer",
        phone: "0612390001",
        address: "Rabat split street",
        city: "Rabat",
      },
      items: [
        {
          productId: 901,
          variantAssignmentId: 4201,
          quantity: 3,
          sellingPrice: 40,
        },
        {
          productId: 902,
          variantAssignmentId: 4202,
          quantity: 4,
          sellingPrice: 60,
        },
      ],
      paymentMethod: "CASH_ON_DELIVERY",
      status: "NOT_CONFIRMED",
      notes: "split order create",
      maxSplitOrders: 3,
    })

    expect(result.success).toBe(true)
    expect(result.splitCount).toBe(2)
    expect(result.splitGroupId).toBeDefined()
    expect(mocked.state.splitGroups).toHaveLength(1)
    expect(mocked.state.createdOrders).toHaveLength(2)
    expect(mocked.state.createdOrderItems).toHaveLength(2)
    expect(mocked.state.stockMovements).toHaveLength(2)

    const splitGroupId = mocked.state.splitGroups[0]?.id
    expect(
      mocked.state.createdOrders.every(
        (order) => order.splitGroupId === splitGroupId
      )
    ).toBe(true)

    const warehouseIds = mocked.state.createdOrders.map(
      (order) => order.fulfillmentWarehouseId
    )
    expect(warehouseIds.sort((a, b) => a - b)).toEqual([1, 2])

    const stock4201 = mocked.state.warehouseStocks.find(
      (row) => row.id === 2101
    )
    const stock4202 = mocked.state.warehouseStocks.find(
      (row) => row.id === 2102
    )
    expect(stock4201?.reservedQuantity).toBe(3)
    expect(stock4202?.reservedQuantity).toBe(5)
  })

  it("fails split order creation when stock drift makes split plan impossible", async () => {
    mocked.state.cityWarehousePolicies = [
      {
        cityId: 77,
        warehouseId: 1,
        isVisible: true,
        isEligible: true,
        priority: 0,
      },
      {
        cityId: 77,
        warehouseId: 2,
        isVisible: true,
        isEligible: true,
        priority: 1,
      },
    ]

    mocked.state.warehouseStocks = [
      {
        id: 2201,
        warehouseId: 1,
        productVariantAssignmentId: 4301,
        quantity: 2,
        reservedQuantity: 0,
        productId: 951,
        productName: "Theta",
        productCode: "THA-001",
        sellingPrice: 15,
      },
      {
        id: 2202,
        warehouseId: 2,
        productVariantAssignmentId: 4302,
        quantity: 2,
        reservedQuantity: 0,
        productId: 952,
        productName: "Lambda",
        productCode: "LMB-001",
        sellingPrice: 16,
      },
    ]

    const { createSplitOrders, previewSplitOrderPlan } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions")

    const preview = await previewSplitOrderPlan({
      destinationCityId: 77,
      sellerScoped: true,
      maxSplitOrders: 3,
      items: [
        { variantAssignmentId: 4301, quantity: 2, sellingPrice: 20 },
        { variantAssignmentId: 4302, quantity: 2, sellingPrice: 21 },
      ],
    })
    expect(preview.success).toBe(true)

    mocked.state.warehouseStocks.find(
      (row) => row.id === 2202
    )!.reservedQuantity = 2

    const result = await createSplitOrders({
      destinationCityId: 77,
      customerInfo: {
        name: "Split Drift",
        phone: "0612390002",
        address: "Rabat split fail",
        city: "Rabat",
      },
      items: [
        {
          productId: 951,
          variantAssignmentId: 4301,
          quantity: 2,
          sellingPrice: 20,
        },
        {
          productId: 952,
          variantAssignmentId: 4302,
          quantity: 2,
          sellingPrice: 21,
        },
      ],
      paymentMethod: "CASH_ON_DELIVERY",
      status: "NOT_CONFIRMED",
      maxSplitOrders: 3,
    })

    expect(result.success).toBe(false)
    expect(result.error).toContain(
      "Current stock cannot fulfill all cart items"
    )
    expect(mocked.state.splitGroups).toHaveLength(0)
    expect(mocked.state.createdOrders).toHaveLength(0)
    expect(mocked.state.createdOrderItems).toHaveLength(0)
    expect(mocked.state.stockMovements).toHaveLength(0)
  })

  it("returns feature disabled when split preview is turned off", async () => {
    mocked.isSplitOrderSuggestionEnabled.mockReturnValue(false)

    const { previewSplitOrderPlan } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions")

    const result = await previewSplitOrderPlan({
      destinationCityId: 77,
      sellerScoped: true,
      items: [{ variantAssignmentId: 3001, quantity: 1, sellingPrice: 40 }],
    })

    expect(result.success).toBe(false)
    expect(result.reason).toBe("FEATURE_DISABLED")
  })

  it("blocks split order creation when split feature is disabled", async () => {
    mocked.isSplitOrderSuggestionEnabled.mockReturnValue(false)

    const { createSplitOrders } =
      await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions")

    const result = await createSplitOrders({
      destinationCityId: 77,
      customerInfo: {
        name: "Disabled Feature",
        phone: "0612399999",
        address: "Rabat",
        city: "Rabat",
      },
      items: [
        {
          productId: 501,
          variantAssignmentId: 3001,
          quantity: 1,
          sellingPrice: 40,
        },
      ],
      paymentMethod: "CASH_ON_DELIVERY",
      status: "NOT_CONFIRMED",
      maxSplitOrders: 3,
    })

    expect(result.success).toBe(false)
    expect(result.error).toContain("disabled")
    expect(mocked.state.splitGroups).toHaveLength(0)
    expect(mocked.state.createdOrders).toHaveLength(0)
  })
})
