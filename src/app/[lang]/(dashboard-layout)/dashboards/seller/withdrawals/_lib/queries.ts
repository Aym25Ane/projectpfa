"use server"

import { auth } from "@/auth"

import { requirePermission } from "@/lib/authorize"
import { getEffectiveSellerId } from "@/lib/data-scope"
import { getSellerPendingLiabilitySummary } from "@/lib/liability/service"
import { db } from "@/lib/prisma"

// ============================================================================
// Seller Benefit Queries
// ============================================================================

/**
 * Get seller's benefits summary for dashboard
 */
export async function getSellerBenefitsSummary() {
  await requirePermission("withdrawals:view")

  const session = await auth()
  if (!session?.user?.id) {
    return null
  }

  const effectiveSellerId = await getEffectiveSellerId(session.user.id)

  const [available, withdrawn, pending, voided, pendingLiability] =
    await Promise.all([
      // Available for withdrawal
      db.orderBenefit.aggregate({
        where: {
          sellerId: effectiveSellerId,
          withdrawalStatus: "AVAILABLE",
          isVoided: false,
        },
        _sum: { benefitAmount: true },
        _count: true,
      }),
      // Already withdrawn
      db.orderBenefit.aggregate({
        where: {
          sellerId: effectiveSellerId,
          withdrawalStatus: "WITHDRAWN",
          isVoided: false,
        },
        _sum: { benefitAmount: true },
        _count: true,
      }),
      // In pending withdrawals (requested/approved but not yet paid)
      db.orderBenefit.aggregate({
        where: {
          sellerId: effectiveSellerId,
          withdrawalStatus: { in: ["REQUESTED", "APPROVED"] },
          isVoided: false,
        },
        _sum: { benefitAmount: true },
        _count: true,
      }),
      // Voided benefits (returned orders)
      db.orderBenefit.aggregate({
        where: {
          sellerId: effectiveSellerId,
          isVoided: true,
        },
        _sum: { benefitAmount: true },
        _count: true,
      }),
      getSellerPendingLiabilitySummary(effectiveSellerId),
    ])

  const grossAvailableAmount = available._sum.benefitAmount ?? 0
  const liabilityAmount = pendingLiability.amount
  const netAvailableAmount = grossAvailableAmount - liabilityAmount

  return {
    availableAmount: netAvailableAmount,
    grossAvailableAmount,
    liabilityDeductionAmount: liabilityAmount,
    liabilityCount: pendingLiability.count,
    availableCount: available._count,
    withdrawnAmount: withdrawn._sum.benefitAmount ?? 0,
    withdrawnCount: withdrawn._count,
    pendingAmount: pending._sum.benefitAmount ?? 0,
    pendingCount: pending._count,
    voidedAmount: voided._sum.benefitAmount ?? 0,
    voidedCount: voided._count,
  }
}

/**
 * Get available benefits for withdrawal request
 */
export async function getAvailableBenefitsForWithdrawal(options?: {
  page?: number
  limit?: number
  startDate?: Date
  endDate?: Date
}) {
  await requirePermission("withdrawals:view")

  const session = await auth()
  if (!session?.user?.id) {
    return {
      benefits: [],
      pagination: { page: 1, limit: 50, total: 0, totalPages: 0 },
    }
  }

  const { page = 1, limit = 50, startDate, endDate } = options ?? {}
  const effectiveSellerId = await getEffectiveSellerId(session.user.id)

  const where: any = {
    sellerId: effectiveSellerId,
    withdrawalStatus: "AVAILABLE",
    isVoided: false,
  }

  if (startDate || endDate) {
    where.completedAt = {}
    if (startDate) where.completedAt.gte = startDate
    if (endDate) where.completedAt.lte = endDate
  }

  const [benefits, total] = await Promise.all([
    db.orderBenefit.findMany({
      where,
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            createdAt: true,
            totalPrice: true,
            deliveryFeeAmount: true,
            status: true,
            customer: {
              select: {
                name: true,
                phone: true,
              },
            },
            fulfillmentWarehouse: {
              select: {
                name: true,
                city: true,
              },
            },
          },
        },
      },
      orderBy: { completedAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.orderBenefit.count({ where }),
  ])

  return {
    benefits,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  }
}

/**
 * Get seller's withdrawal history
 */
export async function getSellerWithdrawalHistory(options?: {
  page?: number
  limit?: number
  status?: string
}) {
  await requirePermission("withdrawals:view")

  const session = await auth()
  if (!session?.user?.id) {
    return {
      withdrawals: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
    }
  }

  const { page = 1, limit = 20, status } = options ?? {}
  const effectiveSellerId = await getEffectiveSellerId(session.user.id)

  const where: any = {
    sellerId: effectiveSellerId,
  }

  if (status && status !== "all") {
    where.status = status.toUpperCase()
  }

  const [withdrawals, total] = await Promise.all([
    db.sellerWithdrawal.findMany({
      where,
      include: {
        _count: {
          select: { benefits: true },
        },
        liabilityCharges: {
          select: {
            id: true,
            amount: true,
            status: true,
            reason: true,
            order: {
              select: {
                orderNumber: true,
              },
            },
          },
        },
      },
      orderBy: { requestedAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.sellerWithdrawal.count({ where }),
  ])

  return {
    withdrawals,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  }
}

/**
 * Get recent completed orders for benefit preview (before formal benefit creation)
 * This is useful to show sellers their recent earnings
 */
export async function getRecentCompletedOrdersPreview(options?: {
  limit?: number
}) {
  await requirePermission("withdrawals:view")

  const session = await auth()
  if (!session?.user?.id) {
    return []
  }

  const { limit = 10 } = options ?? {}
  const effectiveSellerId = await getEffectiveSellerId(session.user.id)

  // Get recent completed orders that have benefits
  const recentBenefits = await db.orderBenefit.findMany({
    where: {
      sellerId: effectiveSellerId,
      isVoided: false,
    },
    include: {
      order: {
        select: {
          orderNumber: true,
          createdAt: true,
          status: true,
        },
      },
    },
    orderBy: { completedAt: "desc" },
    take: limit,
  })

  return recentBenefits.map((b) => ({
    orderId: b.orderId,
    orderNumber: b.order.orderNumber,
    orderDate: b.order.createdAt,
    completedAt: b.completedAt,
    benefitAmount: b.benefitAmount,
    status: b.withdrawalStatus,
    isVoided: b.isVoided,
  }))
}
