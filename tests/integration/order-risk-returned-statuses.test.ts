import { beforeAll, describe, expect, it } from "vitest"

beforeAll(() => {
  if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL =
      "postgresql://test:test@127.0.0.1:5432/test?schema=public"
  }
})

describe("order risk returned-status filtering", () => {
  it("counts only configured returned statuses", async () => {
    const { evaluateForceConfirmRisk } = await import("@/lib/order-risk/engine")

    const orderCountCalls: Array<Record<string, unknown>> = []
    const deliveryOrderCountCalls: Array<Record<string, unknown>> = []

    const tx = {
      order: {
        groupBy: async ({ where }: any) => {
          if (where?.sellerId) {
            return [{ status: "RETURNED", _count: { status: 2 } }]
          }
          return [{ status: "RETURNED", _count: { status: 4 } }]
        },
        count: async (args: any) => {
          orderCountCalls.push(args)
          return 99
        },
      },
      deliveryOrder: {
        groupBy: async () => [
          {
            currentInternalStatus: "RETURNED",
            _count: { currentInternalStatus: 2 },
          },
          {
            currentInternalStatus: "CANCELLED_TEAM",
            _count: { currentInternalStatus: 3 },
          },
        ],
        count: async (args: any) => {
          deliveryOrderCountCalls.push(args)
          if (args?.where?.currentInternalStatus?.in?.includes("RETURNED")) {
            return 2
          }
          return 0
        },
      },
      forceConfirmPolicy: {
        findMany: async () => [
          {
            id: "policy-returned-filter",
            scope: "GLOBAL",
            version: 1,
            rules: [
              {
                id: "rule-returned-filter",
                ruleType: "RETURNED_ORDERS",
                operator: "GTE",
                threshold: 2,
                windowDays: 30,
                isHardTrigger: false,
                weight: 5,
                enabled: true,
                returnedStatuses: ["RETURNED", "REFUSED"],
              },
            ],
          },
        ],
      },
    } as any

    const result = await evaluateForceConfirmRisk(
      { customerId: 900001, sellerId: "seller-risk-test-1" },
      tx
    )

    expect(result.decision).toBe("FORCE_CONFIRMED")
    expect(result.triggeredRules).toHaveLength(1)
    expect(result.score).toBe(5)

    expect(orderCountCalls).toHaveLength(0)
    expect(deliveryOrderCountCalls).toHaveLength(1)

    const firstDeliveryCountCall = deliveryOrderCountCalls[0] as any
    const inFilter = firstDeliveryCountCall?.where?.currentInternalStatus?.in
    expect(inFilter).toEqual(["RETURNED", "REFUSED"])
  })
})
