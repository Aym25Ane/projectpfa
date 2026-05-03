"use server"

import { auth } from "@/auth"

import type { InternalDeliveryStatus } from "@prisma/client"
import type {
  DashboardStats,
  DateRange,
  DateRangePreset,
  DeliveryBreakdownData,
  DeliveryStatusStats,
  RevenueChartData,
} from "../types"

import { getEffectiveSellerId } from "@/lib/data-scope"
import { db } from "@/lib/prisma"

// Get current authenticated seller
async function getCurrentSeller() {
  const session = await auth()
  if (!session?.user?.id) {
    throw new Error("Unauthorized")
  }
  return await getEffectiveSellerId(session.user.id)
}

// Convert preset to actual date range (internal helper)
function computeDateRange(preset: DateRangePreset): DateRange {
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const endOfToday = new Date(today.getTime() + 24 * 60 * 60 * 1000 - 1)

  switch (preset) {
    case "today":
      return { from: today, to: endOfToday }

    case "yesterday": {
      const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000)
      const endOfYesterday = new Date(today.getTime() - 1)
      return { from: yesterday, to: endOfYesterday }
    }

    case "this_week": {
      const dayOfWeek = today.getDay()
      const startOfWeek = new Date(
        today.getTime() - dayOfWeek * 24 * 60 * 60 * 1000
      )
      return { from: startOfWeek, to: endOfToday }
    }

    case "last_week": {
      const dayOfWeek = today.getDay()
      const endOfLastWeek = new Date(
        today.getTime() - dayOfWeek * 24 * 60 * 60 * 1000 - 1
      )
      const startOfLastWeek = new Date(
        endOfLastWeek.getTime() - 6 * 24 * 60 * 60 * 1000
      )
      startOfLastWeek.setHours(0, 0, 0, 0)
      return { from: startOfLastWeek, to: endOfLastWeek }
    }

    case "this_month": {
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
      return { from: startOfMonth, to: endOfToday }
    }

    case "last_month": {
      const startOfLastMonth = new Date(
        now.getFullYear(),
        now.getMonth() - 1,
        1
      )
      const endOfLastMonth = new Date(
        now.getFullYear(),
        now.getMonth(),
        0,
        23,
        59,
        59,
        999
      )
      return { from: startOfLastMonth, to: endOfLastMonth }
    }

    case "last_3_months": {
      const start = new Date(now.getFullYear(), now.getMonth() - 3, 1)
      return { from: start, to: endOfToday }
    }

    case "last_6_months": {
      const start = new Date(now.getFullYear(), now.getMonth() - 6, 1)
      return { from: start, to: endOfToday }
    }

    case "all_time":
    default:
      // Return a very old date for "all time"
      return { from: new Date(2020, 0, 1), to: endOfToday }
  }
}

// Get previous period for comparison (internal helper)
function computePreviousPeriod(dateRange: DateRange): DateRange {
  const duration = dateRange.to.getTime() - dateRange.from.getTime()
  const previousTo = new Date(dateRange.from.getTime() - 1)
  const previousFrom = new Date(previousTo.getTime() - duration)
  return { from: previousFrom, to: previousTo }
}

// Categorize delivery statuses
function categorizeDeliveryStatus(status: InternalDeliveryStatus): string {
  const inProgressStatuses = [
    "NEW_PARCEL",
    "WAITING_PICKUP",
    "PRE_PICKED_UP",
    "PICKED_UP",
    "SENT",
    "SENT_TO_AGENCY",
    "RECEIVED",
    "RECEIVED_IN_AGENCY",
    "DISTRIBUTION",
    "IN_PROGRESS",
    "SCHEDULED",
    "SCHEDULED_TODAY",
    "OUT_OF_AREA",
  ]

  const noAnswerStatuses = [
    "NO_ANSWER",
    "NO_ANSWER_DAY_2",
    "NO_ANSWER_DAY_3",
    "NO_ANSWER_TEAM",
    "NO_ANSWER_WITH_MOVE",
    "NO_ANSWER_WITH_MOVE_DAY_2",
    "NO_ANSWER_WITH_MOVE_DAY_3",
    "UNREACHABLE",
    "UNREACHABLE_TEAM",
    "VOICEMAIL",
    "VOICEMAIL_TEAM",
    "PHONE_NUMBER_ERROR",
    "NO_ADDRESS",
  ]

  const cancelledStatuses = [
    "CANCELLED",
    "CANCELLED_TEAM",
    "REFUSED",
    "DAMAGED",
    "BAM_SEIZED",
  ]
  const postponedStatuses = ["POSTPONED", "POSTPONED_TEAM"]
  const paidStatuses = ["PAID", "REIMBURSED"]

  if (status === "DELIVERED") return "delivered"
  if (status === "RETURNED") return "returned"
  if (paidStatuses.includes(status)) return "paid"
  if (cancelledStatuses.includes(status)) return "cancelled"
  if (noAnswerStatuses.includes(status)) return "noAnswer"
  if (postponedStatuses.includes(status)) return "postponed"
  if (inProgressStatuses.includes(status)) return "inProgress"

  return "inProgress" // Default
}

// Main dashboard statistics query
export async function getDashboardStats(
  preset: DateRangePreset = "this_month"
): Promise<DashboardStats> {
  try {
    const sellerId = await getCurrentSeller()
    const dateRange = computeDateRange(preset)
    const previousDateRange = computePreviousPeriod(dateRange)

    // Parallel queries for performance
    const [
      orderCounts,
      previousOrderCounts,
      turnoverData,
      previousTurnoverData,
      benefitsData,
      deliveryStatusData,
      withdrawalStatusCounts,
    ] = await Promise.all([
      // Current period order counts by status
      db.order.groupBy({
        by: ["status"],
        where: {
          sellerId,
          createdAt: { gte: dateRange.from, lte: dateRange.to },
        },
        _count: true,
        _sum: { totalPrice: true },
      }),

      // Previous period for comparison
      db.order.groupBy({
        by: ["status"],
        where: {
          sellerId,
          createdAt: { gte: previousDateRange.from, lte: previousDateRange.to },
        },
        _count: true,
        _sum: { totalPrice: true },
      }),

      // Turnover from successful completed deliveries only
      db.order.aggregate({
        where: {
          sellerId,
          createdAt: { gte: dateRange.from, lte: dateRange.to },
          status: "COMPLETED",
        },
        _sum: { totalPrice: true },
        _count: true,
      }),

      // Previous period turnover
      db.order.aggregate({
        where: {
          sellerId,
          createdAt: { gte: previousDateRange.from, lte: previousDateRange.to },
          status: "COMPLETED",
        },
        _sum: { totalPrice: true },
        _count: true,
      }),

      // Benefits data
      db.orderBenefit.aggregate({
        where: {
          sellerId,
          isVoided: false,
          completedAt: { gte: dateRange.from, lte: dateRange.to },
        },
        _sum: { benefitAmount: true },
      }),

      // Delivery status breakdown
      db.deliveryOrder.groupBy({
        by: ["currentInternalStatus"],
        where: {
          order: {
            sellerId,
            createdAt: { gte: dateRange.from, lte: dateRange.to },
          },
        },
        _count: true,
      }),

      // Withdrawal-oriented order counts for completed non-voided benefits
      db.orderBenefit.groupBy({
        by: ["withdrawalStatus"],
        where: {
          sellerId,
          isVoided: false,
          completedAt: { gte: dateRange.from, lte: dateRange.to },
        },
        _count: true,
      }),
    ])

    // Get withdrawal data
    const [availableWithdrawal, pendingWithdrawal] = await Promise.all([
      db.orderBenefit.aggregate({
        where: {
          sellerId,
          withdrawalStatus: "AVAILABLE",
          isVoided: false,
        },
        _sum: { benefitAmount: true },
      }),
      db.orderBenefit.aggregate({
        where: {
          sellerId,
          withdrawalStatus: { in: ["REQUESTED", "APPROVED"] },
          isVoided: false,
        },
        _sum: { benefitAmount: true },
      }),
    ])

    // Process order counts
    const statusCounts: Record<string, number> = {}
    let totalOrders = 0

    for (const item of orderCounts) {
      statusCounts[item.status] = item._count
      totalOrders += item._count
    }

    // Process delivery status data
    const deliveryStats: DeliveryStatusStats = {
      inProgress: 0,
      delivered: 0,
      returned: 0,
      cancelled: 0,
      noAnswer: 0,
      postponed: 0,
      paid: 0,
      statusBreakdown: [],
    }

    let totalDeliveryOrders = 0
    for (const item of deliveryStatusData) {
      totalDeliveryOrders += item._count
    }

    for (const item of deliveryStatusData) {
      const category = categorizeDeliveryStatus(item.currentInternalStatus)
      deliveryStats[
        category as keyof Omit<DeliveryStatusStats, "statusBreakdown">
      ] += item._count

      deliveryStats.statusBreakdown.push({
        status: item.currentInternalStatus,
        count: item._count,
        percentage:
          totalDeliveryOrders > 0
            ? (item._count / totalDeliveryOrders) * 100
            : 0,
      })
    }

    // Calculate comparisons
    const currentRevenue = turnoverData._sum.totalPrice || 0
    const previousRevenue = previousTurnoverData._sum.totalPrice || 0
    const revenueChange =
      previousRevenue > 0
        ? ((currentRevenue - previousRevenue) / previousRevenue) * 100
        : 0

    const previousTotalOrders = previousOrderCounts.reduce(
      (sum, item) => sum + item._count,
      0
    )
    const ordersChange =
      previousTotalOrders > 0
        ? ((totalOrders - previousTotalOrders) / previousTotalOrders) * 100
        : 0

    // Calculate success rate
    const completedCount = statusCounts["COMPLETED"] || 0
    const returnedCount = statusCounts["RETURNED"] || 0
    const cancelledCount = statusCounts["CANCELLED"] || 0
    const finalizedOrders = completedCount + returnedCount + cancelledCount
    const successRate =
      finalizedOrders > 0 ? (completedCount / finalizedOrders) * 100 : 0
    const deliveryRate = successRate

    // Average order value
    const confirmedPlusOrders =
      (statusCounts["CONFIRMED"] || 0) +
      (statusCounts["PROCESSING"] || 0) +
      (statusCounts["IN_DELIVERY"] || 0) +
      (statusCounts["COMPLETED"] || 0)
    const confirmedPlusRevenue = orderCounts.reduce((sum, item) => {
      if (
        item.status === "CONFIRMED" ||
        item.status === "PROCESSING" ||
        item.status === "IN_DELIVERY" ||
        item.status === "COMPLETED"
      ) {
        return sum + (item._sum.totalPrice || 0)
      }

      return sum
    }, 0)
    const avgOrderValue =
      confirmedPlusOrders > 0 ? confirmedPlusRevenue / confirmedPlusOrders : 0

    const withdrawalCounts = withdrawalStatusCounts.reduce<
      Record<string, number>
    >((acc, item) => {
      acc[item.withdrawalStatus] = item._count
      return acc
    }, {})

    const waitingPickupOrders =
      deliveryStatusData.find(
        (item) => item.currentInternalStatus === "WAITING_PICKUP"
      )?._count || 0

    const withdrawnOrdersCount = withdrawalCounts["WITHDRAWN"] || 0
    const notWithdrawnOrdersCount =
      (withdrawalCounts["AVAILABLE"] || 0) +
      (withdrawalCounts["REQUESTED"] || 0) +
      (withdrawalCounts["APPROVED"] || 0)
    const totalNetBenefit = benefitsData._sum.benefitAmount || 0

    return {
      totalOrders,
      confirmedOrders: statusCounts["CONFIRMED"] || 0,
      notConfirmedOrders: statusCounts["NOT_CONFIRMED"] || 0,
      processingOrders: statusCounts["PROCESSING"] || 0,
      waitingPickupOrders,
      inDeliveryOrders: statusCounts["IN_DELIVERY"] || 0,
      completedOrders: statusCounts["COMPLETED"] || 0,
      returnedOrders: statusCounts["RETURNED"] || 0,
      cancelledOrders: statusCounts["CANCELLED"] || 0,

      totalRevenue: currentRevenue,
      totalBenefits: totalNetBenefit,
      totalNetBenefit,
      availableForWithdrawal: availableWithdrawal._sum.benefitAmount || 0,
      pendingWithdrawal: pendingWithdrawal._sum.benefitAmount || 0,
      withdrawnOrdersCount,
      notWithdrawnOrdersCount,

      deliveryStats,

      avgOrderValue,
      successRate,
      deliveryRate,
      revenueChange,
      ordersChange,
    }
  } catch (error) {
    console.error("Error fetching dashboard stats:", error)
    // Return default values
    return {
      totalOrders: 0,
      confirmedOrders: 0,
      notConfirmedOrders: 0,
      processingOrders: 0,
      waitingPickupOrders: 0,
      inDeliveryOrders: 0,
      completedOrders: 0,
      returnedOrders: 0,
      cancelledOrders: 0,
      totalRevenue: 0,
      totalBenefits: 0,
      totalNetBenefit: 0,
      availableForWithdrawal: 0,
      pendingWithdrawal: 0,
      withdrawnOrdersCount: 0,
      notWithdrawnOrdersCount: 0,
      deliveryStats: {
        inProgress: 0,
        delivered: 0,
        returned: 0,
        cancelled: 0,
        noAnswer: 0,
        postponed: 0,
        paid: 0,
        statusBreakdown: [],
      },
      avgOrderValue: 0,
      successRate: 0,
      deliveryRate: 0,
      revenueChange: 0,
      ordersChange: 0,
    }
  }
}

// Get revenue chart data (daily breakdown)
export async function getRevenueChartData(
  preset: DateRangePreset = "this_month"
): Promise<RevenueChartData[]> {
  try {
    const sellerId = await getCurrentSeller()
    const dateRange = computeDateRange(preset)

    const orders = await db.order.findMany({
      where: {
        sellerId,
        createdAt: { gte: dateRange.from, lte: dateRange.to },
        status: { in: ["CONFIRMED", "PROCESSING", "IN_DELIVERY", "COMPLETED"] },
      },
      select: {
        totalPrice: true,
        createdAt: true,
        orderBenefit: {
          select: { benefitAmount: true },
        },
      },
    })

    // Group by date
    const dataByDate = new Map<string, RevenueChartData>()

    for (const order of orders) {
      const dateKey = order.createdAt.toISOString().split("T")[0]
      const displayDate = new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
      }).format(order.createdAt)

      if (!dataByDate.has(dateKey)) {
        dataByDate.set(dateKey, {
          date: dateKey,
          displayDate,
          revenue: 0,
          orders: 0,
          benefits: 0,
        })
      }

      const data = dataByDate.get(dateKey)!
      data.revenue += order.totalPrice
      data.orders += 1
      data.benefits += order.orderBenefit?.benefitAmount || 0
    }

    return Array.from(dataByDate.values()).sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    )
  } catch (error) {
    console.error("Error fetching revenue chart data:", error)
    return []
  }
}

// Get delivery breakdown for pie chart
export async function getDeliveryBreakdown(
  preset: DateRangePreset = "this_month"
): Promise<DeliveryBreakdownData[]> {
  try {
    const sellerId = await getCurrentSeller()
    const dateRange = computeDateRange(preset)

    const deliveryData = await db.deliveryOrder.groupBy({
      by: ["currentInternalStatus"],
      where: {
        order: {
          sellerId,
          createdAt: { gte: dateRange.from, lte: dateRange.to },
        },
      },
      _count: true,
    })

    // Aggregate by category - use key as name for component translation
    const categories: Record<string, { count: number; color: string }> = {
      delivered: { count: 0, color: "#10b981" },
      inProgress: { count: 0, color: "#3b82f6" },
      noAnswer: { count: 0, color: "#f59e0b" },
      postponed: { count: 0, color: "#8b5cf6" },
      returned: { count: 0, color: "#ef4444" },
      cancelled: { count: 0, color: "#6b7280" },
    }

    let total = 0
    for (const item of deliveryData) {
      const category = categorizeDeliveryStatus(item.currentInternalStatus)
      if (categories[category]) {
        categories[category].count += item._count
        total += item._count
      }
    }

    // Return with key as name (component will translate using labels prop)
    return Object.entries(categories)
      .filter(([_, data]) => data.count > 0)
      .map(([key, data]) => ({
        name: key, // Use key for translation lookup
        value: data.count,
        color: data.color,
        percentage: total > 0 ? (data.count / total) * 100 : 0,
      }))
  } catch (error) {
    console.error("Error fetching delivery breakdown:", error)
    return []
  }
}

// Get recent orders for the seller (keeping for compatibility)
export async function getRecentOrdersForDashboard(limit: number = 5) {
  try {
    const sellerId = await getCurrentSeller()

    const orders = await db.order.findMany({
      where: { sellerId },
      orderBy: { createdAt: "desc" },
      take: limit,
      select: {
        id: true,
        orderNumber: true,
        totalPrice: true,
        status: true,
        createdAt: true,
        customer: {
          select: {
            name: true,
            phone: true,
          },
        },
        deliveryOrder: {
          select: {
            currentInternalStatus: true,
          },
        },
      },
    })

    return orders
  } catch (error) {
    console.error("Error fetching recent orders:", error)
    return []
  }
}
