"use server"

import { auth } from "@/auth"
import { unstable_cache } from "next/cache"

import { db } from "@/lib/prisma"
import { getErrorMessage } from "@/lib/handle-error"

// ============================================================================
// Admin Withdrawal Queries (Optimized for Performance)
// ============================================================================

/**
 * Get withdrawal summary stats - cached for 30 seconds
 */
export async function getWithdrawalSummary() {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized", data: null }
    }

    const getCachedSummary = unstable_cache(
      async () => {
        const [statusCounts, pendingAmount, processingAmount, totalPaid] =
          await Promise.all([
            // Count by status
            db.sellerWithdrawal.groupBy({
              by: ["status"],
              _count: { status: true },
            }),
            // Pending withdrawal amount
            db.sellerWithdrawal.aggregate({
              where: { status: "PENDING" },
              _sum: { requestedAmount: true },
            }),
            // In-review/approved amount (processing)
            db.sellerWithdrawal.aggregate({
              where: { status: { in: ["REVIEWING", "APPROVED", "PROCESSING"] } },
              _sum: { approvedAmount: true, requestedAmount: true },
            }),
            // Total paid all time
            db.sellerWithdrawal.aggregate({
              where: { status: "PAID" },
              _sum: { approvedAmount: true },
            }),
          ])

        const counts: Record<string, number> = {}
        for (const { status, _count } of statusCounts) {
          counts[status.toLowerCase()] = _count.status
        }

        return {
          counts,
          pendingAmount: pendingAmount._sum.requestedAmount ?? 0,
          processingAmount:
            (processingAmount._sum.approvedAmount ?? 0) ||
            (processingAmount._sum.requestedAmount ?? 0),
          totalPaidAmount: totalPaid._sum.approvedAmount ?? 0,
        }
      },
      ["withdrawal-summary"],
      { revalidate: 30, tags: ["withdrawals"] }
    )

    const data = await getCachedSummary()
    return { success: true, data }
  } catch (error) {
    console.error("[Admin Queries] Error fetching summary:", error)
    return { success: false, error: getErrorMessage(error), data: null }
  }
}

/**
 * Get sellers with pending benefits (for proactive admin outreach)
 */
export async function getSellersWithUnclaimedBenefits(options?: {
  minAmount?: number
  limit?: number
}) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized", data: null }
    }

    const { minAmount = 500, limit = 20 } = options ?? {}

    // Get sellers with available benefits above threshold
    const sellers = await db.orderBenefit.groupBy({
      by: ["sellerId"],
      where: {
        withdrawalStatus: "AVAILABLE",
        isVoided: false,
      },
      _sum: {
        benefitAmount: true,
      },
      _count: {
        id: true,
      },
      having: {
        benefitAmount: {
          _sum: {
            gte: minAmount,
          },
        },
      },
      orderBy: {
        _sum: {
          benefitAmount: "desc",
        },
      },
      take: limit,
    })

    // Fetch seller details
    const sellerIds = sellers.map((s) => s.sellerId)
    const sellerDetails = await db.user.findMany({
      where: { id: { in: sellerIds } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        storeName: true,
        phone: true,
        email: true,
      },
    })

    const sellerMap = new Map(sellerDetails.map((s) => [s.id, s]))

    const data = sellers.map((s) => ({
      seller: sellerMap.get(s.sellerId),
      availableAmount: s._sum.benefitAmount ?? 0,
      orderCount: s._count.id,
    }))

    return { success: true, data }
  } catch (error) {
    console.error("[Admin Queries] Error fetching unclaimed benefits:", error)
    return { success: false, error: getErrorMessage(error), data: null }
  }
}

/**
 * Get recent withdrawal activity for activity feed
 */
export async function getRecentWithdrawalActivity(options?: { limit?: number }) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized", data: null }
    }

    const { limit = 10 } = options ?? {}

    const withdrawals = await db.sellerWithdrawal.findMany({
      orderBy: { updatedAt: "desc" },
      take: limit,
      select: {
        id: true,
        withdrawalNumber: true,
        status: true,
        requestedAmount: true,
        approvedAmount: true,
        requestedAt: true,
        reviewedAt: true,
        approvedAt: true,
        paidAt: true,
        updatedAt: true,
        seller: {
          select: {
            firstName: true,
            lastName: true,
            storeName: true,
          },
        },
        reviewer: {
          select: { firstName: true, lastName: true },
        },
      },
    })

    return { success: true, data: withdrawals }
  } catch (error) {
    console.error("[Admin Queries] Error fetching activity:", error)
    return { success: false, error: getErrorMessage(error), data: null }
  }
}

/**
 * Get seller withdrawal history for admin view
 */
export async function getSellerWithdrawalHistoryAdmin(
  sellerId: string,
  options?: {
    page?: number
    limit?: number
  }
) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized", data: null }
    }

    const { page = 1, limit = 20 } = options ?? {}

    const [withdrawals, total, sellerInfo] = await Promise.all([
      db.sellerWithdrawal.findMany({
        where: { sellerId },
        orderBy: { requestedAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          _count: { select: { benefits: true } },
        },
      }),
      db.sellerWithdrawal.count({ where: { sellerId } }),
      db.user.findUnique({
        where: { id: sellerId },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          storeName: true,
          phone: true,
          email: true,
          bankName: true,
          bankAccountNumber: true,
          bankAccountHolderName: true,
          iban: true,
        },
      }),
    ])

    return {
      success: true,
      data: {
        seller: sellerInfo,
        withdrawals,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    }
  } catch (error) {
    console.error("[Admin Queries] Error fetching seller history:", error)
    return { success: false, error: getErrorMessage(error), data: null }
  }
}

/**
 * Get seller's available benefits (for admin to help create withdrawal)
 */
export async function getSellerAvailableBenefitsAdmin(
  sellerId: string,
  options?: {
    page?: number
    limit?: number
    startDate?: Date
    endDate?: Date
  }
) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized", data: null }
    }

    const { page = 1, limit = 50, startDate, endDate } = options ?? {}

    const where: any = {
      sellerId,
      withdrawalStatus: "AVAILABLE",
      isVoided: false,
    }

    if (startDate || endDate) {
      where.completedAt = {}
      if (startDate) where.completedAt.gte = startDate
      if (endDate) where.completedAt.lte = endDate
    }

    const [benefits, total, summary] = await Promise.all([
      db.orderBenefit.findMany({
        where,
        include: {
          order: {
            select: {
              id: true,
              orderNumber: true,
              createdAt: true,
              totalPrice: true,
              status: true,
              customer: {
                select: { name: true },
              },
            },
          },
        },
        orderBy: { completedAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.orderBenefit.count({ where }),
      db.orderBenefit.aggregate({
        where,
        _sum: { benefitAmount: true },
      }),
    ])

    return {
      success: true,
      data: {
        benefits,
        totalAmount: summary._sum.benefitAmount ?? 0,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    }
  } catch (error) {
    console.error("[Admin Queries] Error fetching seller benefits:", error)
    return { success: false, error: getErrorMessage(error), data: null }
  }
}

/**
 * Search sellers for withdrawal management
 */
export async function searchSellersForWithdrawal(search: string, limit = 10) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized", data: null }
    }

    if (!search || search.length < 2) {
      return { success: true, data: [] }
    }

    const sellers = await db.user.findMany({
      where: {
        userRoles: {
          some: {
            role: {
              name: { contains: "seller", mode: "insensitive" },
            },
          },
        },
        OR: [
          { firstName: { contains: search, mode: "insensitive" } },
          { lastName: { contains: search, mode: "insensitive" } },
          { storeName: { contains: search, mode: "insensitive" } },
          { phone: { contains: search } },
        ],
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        storeName: true,
        phone: true,
        _count: {
          select: {
            orderBenefits: {
              where: {
                withdrawalStatus: "AVAILABLE",
                isVoided: false,
              },
            },
          },
        },
      },
      take: limit,
    })

    return { success: true, data: sellers }
  } catch (error) {
    console.error("[Admin Queries] Error searching sellers:", error)
    return { success: false, error: getErrorMessage(error), data: null }
  }
}
