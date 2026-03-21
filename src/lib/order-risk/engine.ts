import type {
  ForceConfirmOperator,
  ForceConfirmRuleType,
  Prisma,
} from "@prisma/client"

import { db } from "@/lib/prisma"

type PrismaLike = Prisma.TransactionClient | typeof db

export interface RiskEvaluationResult {
  decision: "NORMAL" | "FORCE_CONFIRMED"
  reasons: string[]
  score: number
  policyId?: string
  policyVersion?: number
  triggeredRules: Array<{
    policyId: string
    ruleId: string
    scope: "GLOBAL" | "SELLER"
    ruleType: ForceConfirmRuleType
    operator: ForceConfirmOperator
    threshold: number
    windowDays: number | null
    actual: number
  }>
  metricsSnapshot: {
    global: {
      NOT_CONFIRMED: number
      FORCE_CONFIRMED: number
      CONFIRMED: number
      IN_DELIVERY: number
      COMPLETED: number
      RETURNED: number
      CANCELLED: number
    }
    seller: {
      NOT_CONFIRMED: number
      FORCE_CONFIRMED: number
      CONFIRMED: number
      IN_DELIVERY: number
      COMPLETED: number
      RETURNED: number
      CANCELLED: number
    }
    returnedBreakdown: Array<{ status: string; count: number }>
  }
}

function evaluateOperator(
  actual: number,
  operator: ForceConfirmOperator,
  threshold: number
) {
  switch (operator) {
    case "GTE":
      return actual >= threshold
    case "GT":
      return actual > threshold
    case "LTE":
      return actual <= threshold
    case "LT":
      return actual < threshold
    case "EQ":
      return actual === threshold
    default:
      return false
  }
}

function createEmptyStatusCounts() {
  return {
    NOT_CONFIRMED: 0,
    FORCE_CONFIRMED: 0,
    CONFIRMED: 0,
    IN_DELIVERY: 0,
    COMPLETED: 0,
    RETURNED: 0,
    CANCELLED: 0,
  }
}

function applyStatusRows(
  base: ReturnType<typeof createEmptyStatusCounts>,
  rows: Array<{ status: string; _count: { status: number } }>
) {
  const next = { ...base }
  for (const row of rows) {
    if (row.status in next) {
      next[row.status as keyof typeof next] = row._count.status
    }
  }
  return next
}

async function countMetricForRule(
  prisma: PrismaLike,
  input: {
    customerId: number
    sellerId: string
    scope: "GLOBAL" | "SELLER"
    ruleType: ForceConfirmRuleType
    windowDays: number | null
    returnedStatuses?: string[]
  }
) {
  const dateWhere =
    input.windowDays && input.windowDays > 0
      ? { gte: new Date(Date.now() - input.windowDays * 24 * 60 * 60 * 1000) }
      : undefined

  const whereBase = {
    customerId: input.customerId,
    ...(input.scope === "SELLER" ? { sellerId: input.sellerId } : {}),
    ...(dateWhere ? { createdAt: dateWhere } : {}),
  }

  if (input.ruleType === "PENDING_ORDERS") {
    return prisma.order.count({
      where: {
        ...whereBase,
        status: { in: ["NOT_CONFIRMED", "FORCE_CONFIRMED"] },
      },
    })
  }

  if (input.ruleType === "IN_DELIVERY_ORDERS") {
    return prisma.order.count({
      where: {
        ...whereBase,
        status: "IN_DELIVERY",
      },
    })
  }

  if (input.ruleType === "RETURNED_ORDERS") {
    if (input.returnedStatuses && input.returnedStatuses.length > 0) {
      return prisma.deliveryOrder.count({
        where: {
          order: {
            ...whereBase,
            status: "RETURNED",
          },
          currentInternalStatus: {
            in: input.returnedStatuses as any,
          },
        },
      })
    }

    return prisma.order.count({
      where: {
        ...whereBase,
        status: "RETURNED",
      },
    })
  }

  if (input.ruleType === "REFUSED_DELIVERIES") {
    return prisma.deliveryOrder.count({
      where: {
        order: {
          customerId: input.customerId,
          ...(input.scope === "SELLER" ? { sellerId: input.sellerId } : {}),
          ...(dateWhere ? { createdAt: dateWhere } : {}),
        },
        currentInternalStatus: "REFUSED",
      },
    })
  }

  return 0
}

export async function evaluateForceConfirmRisk(
  input: {
    customerId: number
    sellerId: string
  },
  tx?: Prisma.TransactionClient
): Promise<RiskEvaluationResult> {
  const prisma = tx ?? db

  const [globalRows, sellerRows, returnedBreakdownRows, policies] =
    await Promise.all([
      prisma.order.groupBy({
        by: ["status"],
        where: { customerId: input.customerId },
        _count: { status: true },
      }),
      prisma.order.groupBy({
        by: ["status"],
        where: {
          customerId: input.customerId,
          sellerId: input.sellerId,
        },
        _count: { status: true },
      }),
      prisma.deliveryOrder.groupBy({
        by: ["currentInternalStatus"],
        where: {
          order: {
            customerId: input.customerId,
            status: "RETURNED",
          },
          currentInternalStatus: {
            in: ["RETURNED", "REFUSED", "CANCELLED", "DAMAGED", "BAM_SEIZED"],
          },
        },
        _count: { currentInternalStatus: true },
      }),
      prisma.forceConfirmPolicy.findMany({
        where: {
          isActive: true,
          OR: [
            { scope: "GLOBAL" },
            { scope: "SELLER", sellerId: input.sellerId },
          ],
        },
        include: {
          rules: {
            where: { enabled: true },
          },
        },
        orderBy: [{ version: "desc" }, { updatedAt: "desc" }],
      }),
    ])

  const globalCounts = applyStatusRows(createEmptyStatusCounts(), globalRows)
  const sellerCounts = applyStatusRows(createEmptyStatusCounts(), sellerRows)
  const returnedBreakdown = returnedBreakdownRows.map((row) => ({
    status: row.currentInternalStatus,
    count: row._count.currentInternalStatus,
  }))

  const triggeredRules: RiskEvaluationResult["triggeredRules"] = []
  const reasons: string[] = []
  let score = 0
  let hardTriggered = false
  let matchedPolicyId: string | undefined
  let matchedPolicyVersion: number | undefined

  for (const policy of policies) {
    const policyScope = policy.scope

    for (const rule of policy.rules) {
      const actual = await countMetricForRule(prisma, {
        customerId: input.customerId,
        sellerId: input.sellerId,
        scope: policyScope,
        ruleType: rule.ruleType,
        windowDays: rule.windowDays ?? null,
        returnedStatuses: rule.returnedStatuses as unknown as
          | string[]
          | undefined,
      })

      const passed = evaluateOperator(actual, rule.operator, rule.threshold)
      if (!passed) continue

      matchedPolicyId = matchedPolicyId ?? policy.id
      matchedPolicyVersion = matchedPolicyVersion ?? policy.version

      triggeredRules.push({
        policyId: policy.id,
        ruleId: rule.id,
        scope: policyScope,
        ruleType: rule.ruleType,
        operator: rule.operator,
        threshold: rule.threshold,
        windowDays: rule.windowDays,
        actual,
      })

      if (rule.isHardTrigger) {
        hardTriggered = true
      }

      if (rule.weight > 0) {
        score += rule.weight
      }

      const metricLabel =
        rule.ruleType === "PENDING_ORDERS"
          ? "pending orders"
          : rule.ruleType === "IN_DELIVERY_ORDERS"
            ? "orders in delivery"
            : rule.ruleType === "RETURNED_ORDERS"
              ? "returned orders"
              : "refused deliveries"
      reasons.push(
        `${policyScope === "GLOBAL" ? "Global" : "Seller"}: ${actual} ${metricLabel}`
      )
    }
  }

  const decision: "NORMAL" | "FORCE_CONFIRMED" =
    hardTriggered || triggeredRules.length > 0 ? "FORCE_CONFIRMED" : "NORMAL"

  return {
    decision,
    reasons,
    score,
    policyId: matchedPolicyId,
    policyVersion: matchedPolicyVersion,
    triggeredRules,
    metricsSnapshot: {
      global: globalCounts,
      seller: sellerCounts,
      returnedBreakdown,
    },
  }
}
