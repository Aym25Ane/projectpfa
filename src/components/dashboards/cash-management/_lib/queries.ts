"use server"

import {
  endOfDay,
  endOfMonth,
  startOfDay,
  startOfMonth,
  subDays,
  subMonths,
} from "date-fns"

import type {
  AllWarehousesCashData,
  CashAlert,
  CashDashboardData,
  DateRangePreset,
  PaymentMethodSummary,
  WarehouseCashSummary,
} from "./types"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

// Thresholds for alerts
const HIGH_CASH_THRESHOLD = 50000
const LARGE_WITHDRAWAL_THRESHOLD = 10000

/**
 * Convert date range preset to actual dates
 */
function _getDateRangeFromPreset(preset: DateRangePreset): {
  startDate: Date
  endDate: Date
} {
  const now = new Date()
  const today = startOfDay(now)
  const endOfToday = endOfDay(now)

  switch (preset) {
    case "today":
      return { startDate: today, endDate: endOfToday }
    case "yesterday": {
      const yesterday = subDays(today, 1)
      return { startDate: yesterday, endDate: endOfDay(yesterday) }
    }
    case "last7days":
      return { startDate: subDays(today, 6), endDate: endOfToday }
    case "last30days":
      return { startDate: subDays(today, 29), endDate: endOfToday }
    case "thisMonth":
      return { startDate: startOfMonth(now), endDate: endOfToday }
    case "lastMonth": {
      const lastMonth = subMonths(now, 1)
      return {
        startDate: startOfMonth(lastMonth),
        endDate: endOfMonth(lastMonth),
      }
    }
    case "allTime":
    default:
      return { startDate: new Date(0), endDate: endOfToday }
  }
}

/**
 * Generate alerts based on cash status
 */
function generateAlerts(
  currentCash: number,
  hasInitialBalance: boolean,
  todayWithdrawals: number,
  largestWithdrawal: number | null
): CashAlert[] {
  const alerts: CashAlert[] = []

  if (currentCash < 0) {
    alerts.push({
      type: "error",
      code: "NEGATIVE_CASH",
      message: "Cash on hand is negative. Please verify transactions.",
      value: currentCash,
    })
  }

  if (currentCash > HIGH_CASH_THRESHOLD) {
    alerts.push({
      type: "warning",
      code: "HIGH_CASH",
      message: `Cash on hand exceeds \${HIGH_CASH_THRESHOLD.toLocaleString()} DH. Consider making a withdrawal.`,
      value: currentCash,
    })
  }

  if (!hasInitialBalance) {
    alerts.push({
      type: "info",
      code: "NO_INITIAL_BALANCE",
      message: "Initial balance not set. Cash tracking may be inaccurate.",
    })
  }
  if (largestWithdrawal && largestWithdrawal > LARGE_WITHDRAWAL_THRESHOLD) {
    alerts.push({
      type: "info",
      code: "LARGE_WITHDRAWAL",
      message: `Large withdrawal of \${largestWithdrawal.toLocaleString()} DH recorded today.`,
      value: largestWithdrawal,
    })
  }

  return alerts
}

/**
 * Convert date range preset to actual dates
 */
function getDateRangeFromPreset(preset: DateRangePreset): {
  startDate: Date
  endDate: Date
  label: string
} {
  const now = new Date()
  const today = startOfDay(now)
  const endOfToday = endOfDay(now)

  switch (preset) {
    case "today":
      return { startDate: today, endDate: endOfToday, label: "Today" }
    case "yesterday": {
      const yesterday = subDays(today, 1)
      return {
        startDate: yesterday,
        endDate: endOfDay(yesterday),
        label: "Yesterday",
      }
    }
    case "last7days":
      return {
        startDate: subDays(today, 6),
        endDate: endOfToday,
        label: "Last 7 Days",
      }
    case "last30days":
      return {
        startDate: subDays(today, 29),
        endDate: endOfToday,
        label: "Last 30 Days",
      }
    case "thisMonth":
      return {
        startDate: startOfMonth(now),
        endDate: endOfToday,
        label: "This Month",
      }
    case "lastMonth": {
      const lastMonth = subMonths(now, 1)
      return {
        startDate: startOfMonth(lastMonth),
        endDate: endOfMonth(lastMonth),
        label: "Last Month",
      }
    }
    case "allTime":
    default:
      return { startDate: new Date(0), endDate: endOfToday, label: "All Time" }
  }
}

/**
 * Get cumulative cash management dashboard data for a warehouse
 * Cash is calculated from the point tracking was initialized until now
 * Period activity shows sales/withdrawals within the selected period
 */
export async function getCashDashboardData(
  warehouseId: number,
  period: DateRangePreset = "today"
): Promise<CashDashboardData> {
  await requirePermission("pos:access")

  return await unstable_cache(
    async () => {
      const { startDate: periodStart, endDate: periodEnd } =
        getDateRangeFromPreset(period)

      // Get the cash balance record for this warehouse
      const cashBalance = await db.warehouseCashBalance.findUnique({
        where: { warehouseId },
        include: {
          initializedBy: {
            select: {
              firstName: true,
              lastName: true,
            },
          },
        },
      })

      // Determine when tracking started (if balance exists, use that date; otherwise, use all time)
      const trackingStartDate = cashBalance?.initializedAt || new Date(0)

      // Get ALL cash sales since tracking started (COMPLETED only - excludes returned)
      const totalCashSalesResult = await db.pOSSale.aggregate({
        where: {
          warehouseId,
          status: "COMPLETED",
          paymentMethod: "CASH",
          createdAt: { gte: trackingStartDate },
        },
        _sum: { totalAmount: true },
        _count: true,
      })

      // Get ALL cash refunds since tracking started (for display purposes only)
      // Note: Returned sales are already excluded from COMPLETED sales above,
      // so we don't subtract this from the cash calculation to avoid double-counting
      const totalCashRefundsResult = await db.pOSSale.aggregate({
        where: {
          warehouseId,
          status: "RETURNED",
          paymentMethod: "CASH",
          returnedAt: { gte: trackingStartDate },
        },
        _sum: { totalAmount: true },
      })

      // Get ALL withdrawals since tracking started
      const allWithdrawals = await db.cashWithdrawal.findMany({
        where: {
          warehouseId,
          withdrawnAt: { gte: trackingStartDate },
        },
        include: {
          withdrawnBy: {
            select: {
              firstName: true,
              lastName: true,
            },
          },
        },
        orderBy: { withdrawnAt: "desc" },
        take: 50, // Limit for display
      })

      const totalWithdrawalsAmount = await db.cashWithdrawal.aggregate({
        where: {
          warehouseId,
          withdrawnAt: { gte: trackingStartDate },
        },
        _sum: { amount: true },
      })

      // Get PERIOD's cash sales (filtered by date range)
      const periodCashSalesResult = await db.pOSSale.aggregate({
        where: {
          warehouseId,
          status: "COMPLETED",
          paymentMethod: "CASH",
          createdAt: { gte: periodStart, lte: periodEnd },
        },
        _sum: { totalAmount: true },
      })

      // Get PERIOD's withdrawals (filtered by date range)
      const periodWithdrawalsResult = await db.cashWithdrawal.aggregate({
        where: {
          warehouseId,
          withdrawnAt: { gte: periodStart, lte: periodEnd },
        },
        _sum: { amount: true },
        _max: { amount: true },
      })

      // Get cumulative sales by payment method (since tracking started)
      const salesByMethod = await db.pOSSale.groupBy({
        by: ["paymentMethod"],
        where: {
          warehouseId,
          status: "COMPLETED",
          createdAt: { gte: trackingStartDate },
        },
        _count: true,
        _sum: { totalAmount: true },
      })

      // Get loan breakdown (paid vs unpaid)
      const paidLoans = await db.pOSSale.aggregate({
        where: {
          warehouseId,
          status: "COMPLETED",
          paymentMethod: "LOAN",
          paidAt: { not: null },
          createdAt: { gte: trackingStartDate },
        },
        _count: true,
        _sum: { totalAmount: true },
      })

      const totalLoans = await db.pOSSale.aggregate({
        where: {
          warehouseId,
          status: "COMPLETED",
          paymentMethod: "LOAN",
          createdAt: { gte: trackingStartDate },
        },
        _count: true,
        _sum: { totalAmount: true },
      })

      // Build payment method summary
      const paymentMethodMap: Record<string, PaymentMethodSummary> = {}

      for (const sale of salesByMethod) {
        const method =
          sale.paymentMethod as PaymentMethodSummary["paymentMethod"]
        paymentMethodMap[method] = {
          paymentMethod: method,
          count: sale._count,
          total: sale._sum.totalAmount || 0,
        }
      }

      // Add loan breakdown
      if (paymentMethodMap["LOAN"]) {
        const paidLoanCount = paidLoans._count || 0
        const paidLoanTotal = paidLoans._sum.totalAmount || 0
        const totalLoanCount = totalLoans._count || 0
        const totalLoanAmount = totalLoans._sum.totalAmount || 0

        paymentMethodMap["LOAN"].paidCount = paidLoanCount
        paymentMethodMap["LOAN"].paidTotal = paidLoanTotal
        paymentMethodMap["LOAN"].unpaidCount = totalLoanCount - paidLoanCount
        paymentMethodMap["LOAN"].unpaidTotal = totalLoanAmount - paidLoanTotal
      }

      const salesByPaymentMethod = Object.values(paymentMethodMap)

      // Calculate totals
      const initialBalance = cashBalance?.initialBalance || 0
      const totalCashSales = totalCashSalesResult._sum.totalAmount || 0
      const totalCashRefunds = totalCashRefundsResult._sum.totalAmount || 0
      const totalWithdrawals = totalWithdrawalsAmount._sum.amount || 0
      const todayCashSales = periodCashSalesResult._sum.totalAmount || 0
      const todayWithdrawals = periodWithdrawalsResult._sum.amount || 0
      const todayNetChange = todayCashSales - todayWithdrawals

      const cardTotal = paymentMethodMap["CARD"]?.total || 0
      const bankTransferTotal = paymentMethodMap["BANK_TRANSFER"]?.total || 0
      const paidLoansTotal = paymentMethodMap["LOAN"]?.paidTotal || 0

      // CORRECT FORMULA: Don't subtract refunds because returned sales
      // are already excluded from totalCashSales (status != COMPLETED)
      const currentCash = initialBalance + totalCashSales - totalWithdrawals

      const totalSalesCount = salesByMethod.reduce(
        (sum, s) => sum + s._count,
        0
      )
      const totalSalesAmount = salesByMethod.reduce(
        (sum, s) => sum + (s._sum.totalAmount || 0),
        0
      )

      // Generate alerts (use period's withdrawals for large withdrawal alert)
      const alerts = generateAlerts(
        currentCash,
        !!cashBalance,
        todayWithdrawals,
        periodWithdrawalsResult._max.amount
      )

      return {
        cashBalance: cashBalance
          ? {
              id: cashBalance.id,
              warehouseId: cashBalance.warehouseId,
              initialBalance: cashBalance.initialBalance,
              initializedAt: cashBalance.initializedAt,
              initializedById: cashBalance.initializedById,
              notes: cashBalance.notes,
              initializedBy: cashBalance.initializedBy,
            }
          : null,
        hasInitialBalance: !!cashBalance,
        initialBalance,
        totalCashSales,
        totalCashRefunds,
        totalWithdrawals,
        currentCash,
        todayCashSales,
        todayWithdrawals,
        todayNetChange,
        alerts,
        salesByPaymentMethod,
        totalSales: {
          count: totalSalesCount,
          amount: totalSalesAmount,
        },
        bankSummary: {
          cardTotal,
          bankTransferTotal,
          paidLoansTotal,
          totalToBank: cardTotal + bankTransferTotal,
        },
        withdrawals: allWithdrawals,
      }
    },
    [`cash-dashboard-cumulative-${warehouseId}-${period}`],
    {
      revalidate: 30,
      tags: ["cash-management", `warehouse-${warehouseId}`, "pos-sales"],
    }
  )()
}

/**
 * Get all warehouses cash summary for admin overview
 */
export async function getAllWarehousesCashData(): Promise<AllWarehousesCashData> {
  await requirePermission("pos:access")

  return await unstable_cache(
    async () => {
      const today = new Date()
      const dayStart = startOfDay(today)
      const dayEnd = endOfDay(today)

      // Get all active warehouses
      const warehouses = await db.warehouse.findMany({
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          city: true,
        },
        orderBy: { name: "asc" },
      })

      const summaries: WarehouseCashSummary[] = []
      let totalCash = 0
      let totalTodaySales = 0
      let totalTodayWithdrawals = 0
      let warehousesWithAlerts = 0

      for (const warehouse of warehouses) {
        // Get cash balance
        const cashBalance = await db.warehouseCashBalance.findUnique({
          where: { warehouseId: warehouse.id },
        })

        const trackingStartDate = cashBalance?.initializedAt || new Date(0)
        const initialBalance = cashBalance?.initialBalance || 0

        // Get total cash sales
        const totalCashSalesResult = await db.pOSSale.aggregate({
          where: {
            warehouseId: warehouse.id,
            status: "COMPLETED",
            paymentMethod: "CASH",
            createdAt: { gte: trackingStartDate },
          },
          _sum: { totalAmount: true },
        })

        // Get total withdrawals
        const totalWithdrawalsResult = await db.cashWithdrawal.aggregate({
          where: {
            warehouseId: warehouse.id,
            withdrawnAt: { gte: trackingStartDate },
          },
          _sum: { amount: true },
        })

        // Get today's sales
        const todaySalesResult = await db.pOSSale.aggregate({
          where: {
            warehouseId: warehouse.id,
            status: "COMPLETED",
            paymentMethod: "CASH",
            createdAt: { gte: dayStart, lte: dayEnd },
          },
          _sum: { totalAmount: true },
        })

        // Get today's withdrawals
        const todayWithdrawalsResult = await db.cashWithdrawal.aggregate({
          where: {
            warehouseId: warehouse.id,
            withdrawnAt: { gte: dayStart, lte: dayEnd },
          },
          _sum: { amount: true },
          _max: { amount: true },
        })

        const totalSales = totalCashSalesResult._sum.totalAmount || 0
        const totalWithdrawals = totalWithdrawalsResult._sum.amount || 0
        const currentCash = initialBalance + totalSales - totalWithdrawals
        const todaySales = todaySalesResult._sum.totalAmount || 0
        const todayWithdrawals = todayWithdrawalsResult._sum.amount || 0
        const todayNetChange = todaySales - todayWithdrawals

        const alerts = generateAlerts(
          currentCash,
          !!cashBalance,
          todayWithdrawals,
          todayWithdrawalsResult._max.amount
        )

        if (alerts.length > 0) {
          warehousesWithAlerts++
        }

        summaries.push({
          warehouseId: warehouse.id,
          warehouseName: warehouse.name,
          warehouseCity: warehouse.city,
          currentCash,
          todaySales,
          todayWithdrawals,
          todayNetChange,
          hasInitialBalance: !!cashBalance,
          alerts,
        })

        totalCash += currentCash
        totalTodaySales += todaySales
        totalTodayWithdrawals += todayWithdrawals
      }

      return {
        warehouses: summaries,
        totals: {
          totalCash,
          totalTodaySales,
          totalTodayWithdrawals,
          totalNetChange: totalTodaySales - totalTodayWithdrawals,
          warehousesWithAlerts,
        },
      }
    },
    ["all-warehouses-cash-data"],
    {
      revalidate: 60,
      tags: ["cash-management", "pos-sales"],
    }
  )()
}

/**
 * Get withdrawal history for a warehouse
 */
export async function getWithdrawalHistory(
  warehouseId: number,
  options?: {
    startDate?: Date
    endDate?: Date
    limit?: number
  }
) {
  await requirePermission("pos:access")

  return await unstable_cache(
    async () => {
      const { startDate, endDate, limit = 50 } = options || {}

      const whereClause: Record<string, unknown> = {
        warehouseId,
      }

      if (startDate || endDate) {
        whereClause.withdrawnAt = {
          ...(startDate && { gte: startDate }),
          ...(endDate && { lte: endDate }),
        }
      }

      return await db.cashWithdrawal.findMany({
        where: whereClause,
        include: {
          withdrawnBy: {
            select: {
              firstName: true,
              lastName: true,
            },
          },
        },
        orderBy: {
          withdrawnAt: "desc",
        },
        take: limit,
      })
    },
    [
      `withdrawal-history-\${warehouseId}-\${options?.startDate?.toISOString()}-\${options?.endDate?.toISOString()}`,
    ],
    {
      revalidate: 60,
      tags: ["cash-management", `warehouse-${warehouseId}`],
    }
  )()
}
