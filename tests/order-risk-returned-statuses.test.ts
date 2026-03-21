import assert from "node:assert/strict"

function runTest(name: string, fn: () => Promise<void>) {
  return fn()
    .then(() => {
      console.log(`✓ ${name}`)
    })
    .catch((error) => {
      console.error(`✗ ${name}`)
      throw error
    })
}

console.log("\nOrder risk returned-status filtering")

async function main() {
  if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL =
      "postgresql://test:test@127.0.0.1:5432/test?schema=public"
  }

  const { evaluateForceConfirmRisk } = await import("@/lib/order-risk/engine")

  await runTest("counts only configured returned statuses", async () => {
    const customerId = 900001
    const sellerId = "seller-risk-test-1"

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

    const result = await evaluateForceConfirmRisk({ customerId, sellerId }, tx)

    assert.equal(result.decision, "FORCE_CONFIRMED")
    assert.equal(result.triggeredRules.length, 1)
    assert.equal(result.score, 5)

    assert.equal(orderCountCalls.length, 0)
    assert.equal(deliveryOrderCountCalls.length, 1)

    const firstDeliveryCountCall = deliveryOrderCountCalls[0] as any
    const inFilter = firstDeliveryCountCall?.where?.currentInternalStatus?.in
    assert.deepEqual(inFilter, ["RETURNED", "REFUSED"])
  })
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
