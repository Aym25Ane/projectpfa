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

import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

const HIGH_CASH_THRESHOLD = 50000
const LARGE_WITHDRAWAL_THRESHOLD = 10000

// Internal helper - not exported as server action
function getDateRangeFromPreset(preset: DateRangePreset): {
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

function generateAlerts(
  currentCash: number,
  hasInitialBalance: boolean,
  _todayWithdrawals: number,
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
      message: "High cash amount. Consider making a deposit.",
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
      type: "warning",
      code: "LARGE_WITHDRAWAL",
      message: "Large withdrawal today.",
      value: largestWithdrawal,
    })
  }

  return alerts
}

export async function getCashDashboardData(
  warehouseId: number,
  periodPreset: DateRangePreset = "allTime"
): Promise<CashDashboardData> {
  return await unstable_cache(
    async () => {
      const today = new Date()
      const dayStart = startOfDay(today)
      const dayEnd = endOfDay(today)

      const { startDate: periodStart, endDate: periodEnd } =
        getDateRangeFromPreset(periodPreset)

      const cashBalance = await db.warehouseCashBalance.findUnique({
        where: { warehouseId },
        include: {
          initializedBy: {
            select: { firstName: true, lastName: true },
          },
        },
      })

      const trackingStartDate = cashBalance?.initializedAt || new Date(0)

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

      const totalCashRefundsResult = await db.pOSSale.aggregate({
        where: {
          warehouseId,
          status: "RETURNED",
          paymentMethod: "CASH",
          returnedAt: { gte: trackingStartDate },
        },
        _sum: { totalAmount: true },
      })

      const allWithdrawals = await db.cashWithdrawal.findMany({
        where: {
          warehouseId,
          withdrawnAt: { gte: trackingStartDate },
        },
        include: {
          withdrawnBy: {
            select: { firstName: true, lastName: true },
          },
        },
        orderBy: { withdrawnAt: "desc" },
        take: 50,
      })

      const totalWithdrawalsAmount = await db.cashWithdrawal.aggregate({
        where: {
          warehouseId,
          withdrawnAt: { gte: trackingStartDate },
        },
        _sum: { amount: true },
      })

      const todayCashSalesResult = await db.pOSSale.aggregate({
        where: {
          warehouseId,
          status: "COMPLETED",
          paymentMethod: "CASH",
          createdAt: { gte: dayStart, lte: dayEnd },
        },
        _sum: { totalAmount: true },
      })

      const todayWithdrawalsResult = await db.cashWithdrawal.aggregate({
        where: {
          warehouseId,
          withdrawnAt: { gte: dayStart, lte: dayEnd },
        },
        _sum: { amount: true },
      })

      const todayLargestWithdrawal = await db.cashWithdrawal.findFirst({
        where: {
          warehouseId,
          withdrawnAt: { gte: dayStart, lte: dayEnd },
        },
        orderBy: { amount: "desc" },
        select: { amount: true },
      })

      const periodCashSalesResult = await db.pOSSale.aggregate({
        where: {
          warehouseId,
          status: "COMPLETED",
          paymentMethod: "CASH",
          createdAt: { gte: periodStart, lte: periodEnd },
        },
        _sum: { totalAmount: true },
      })

      const periodWithdrawalsResult = await db.cashWithdrawal.aggregate({
        where: {
          warehouseId,
          withdrawnAt: { gte: periodStart, lte: periodEnd },
        },
        _sum: { amount: true },
      })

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

      const paymentMethodMap: Record<string, PaymentMethodSummary> = {}

      for (const sale of salesByMethod) {
        const method = sale.paymentMethod as PaymentMethodSummary["paymentMethod"]
        paymentMethodMap[method] = {
          paymentMethod: method,
          count: sale._count,
          total: sale._sum.totalAmount || 0,
        }
      }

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

      const initialBalance = cashBalance?.initialBalance || 0
      const totalCashSales = totalCashSalesResult._sum.totalAmount || 0
      const totalCashRefunds = totalCashRefundsResult._sum.totalAmount || 0
      const totalWithdrawals = totalWithdrawalsAmount._sum.amount || 0

      const cardTotal = paymentMethodMap["CARD"]?.total || 0
      const bankTransferTotal = paymentMethodMap["BANK_TRANSFER"]?.total || 0
      const paidLoansTotal = paymentMethodMap["LOAN"]?.paidTotal || 0

      const currentCash = initialBalance + totalCashSales - totalCashRefunds - totalWithdrawals

      const totalSalesCount = salesByMethod.reduce((sum, s) => sum + s._count, 0)
      const totalSalesAmount = salesByMethod.reduce((sum, s) => sum + (s._sum.totalAmount || 0), 0)

      const todayCashSales = todayCashSalesResult._sum.totalAmount || 0
      const todayWithdrawals = todayWithdrawalsResult._sum.amount || 0
      const todayNetChange = todayCashSales - todayWithdrawals

      const periodSales = periodCashSalesResult._sum.totalAmount || 0
      const periodWithdrawals = periodWithdrawalsResult._sum.amount || 0
      const periodNetChange = periodSales - periodWithdrawals

      const alerts = generateAlerts(
        currentCash,
        !!cashBalance,
        todayWithdrawals,
        todayLargestWithdrawal?.amount || null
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
        periodSales,
        periodWithdrawals,
        periodNetChange,
        salesByPaymentMethod,
        totalSales: { count: totalSalesCount, amount: totalSalesAmount },
        bankSummary: {
          cardTotal,
          bankTransferTotal,
          paidLoansTotal,
          totalToBank: cardTotal + bankTransferTotal,
        },
        withdrawals: allWithdrawals,
        alerts,
      }
    },
    ["cash-dashboard-" + warehouseId + "-" + periodPreset],
    {
      revalidate: 30,
      tags: ["cash-management", "warehouse-" + warehouseId, "pos-sales"],
    }
  )()
}

export async function getWithdrawalHistory(
  warehouseId: number,
  options?: { startDate?: Date; endDate?: Date; limit?: number }
) {
  return await unstable_cache(
    async () => {
      const { startDate, endDate, limit = 50 } = options || {}
      const whereClause: Record<string, unknown> = { warehouseId }

      if (startDate || endDate) {
        whereClause.withdrawnAt = {
          ...(startDate && { gte: startDate }),
          ...(endDate && { lte: endDate }),
        }
      }

      return await db.cashWithdrawal.findMany({
        where: whereClause,
        include: {
          withdrawnBy: { select: { firstName: true, lastName: true } },
        },
        orderBy: { withdrawnAt: "desc" },
        take: limit,
      })
    },
    ["withdrawal-history-" + warehouseId],
    { revalidate: 60, tags: ["cash-management", "warehouse-" + warehouseId] }
  )()
}

export async function getAllWarehousesCashData(): Promise<AllWarehousesCashData> {
  return await unstable_cache(
    async () => {
      const today = new Date()
      const dayStart = startOfDay(today)
      const dayEnd = endOfDay(today)

      const warehouses = await db.warehouse.findMany({
        where: { isActive: true },
        select: { id: true, name: true, city: true },
        orderBy: { name: "asc" },
      })

      const warehouseSummaries: WarehouseCashSummary[] = []

      for (const warehouse of warehouses) {
        const cashBalance = await db.warehouseCashBalance.findUnique({
          where: { warehouseId: warehouse.id },
        })

        const trackingStartDate = cashBalance?.initializedAt || new Date(0)
        const initialBalance = cashBalance?.initialBalance || 0

        const totalCashSales = await db.pOSSale.aggregate({
          where: {
            warehouseId: warehouse.id,
            status: "COMPLETED",
            paymentMethod: "CASH",
            createdAt: { gte: trackingStartDate },
          },
          _sum: { totalAmount: true },
        })

        const totalRefunds = await db.pOSSale.aggregate({
          where: {
            warehouseId: warehouse.id,
            status: "RETURNED",
            paymentMethod: "CASH",
            returnedAt: { gte: trackingStartDate },
          },
          _sum: { totalAmount: true },
        })

        const totalWithdrawals = await db.cashWithdrawal.aggregate({
          where: {
            warehouseId: warehouse.id,
            withdrawnAt: { gte: trackingStartDate },
          },
          _sum: { amount: true },
        })

        const todaySales = await db.pOSSale.aggregate({
          where: {
            warehouseId: warehouse.id,
            status: "COMPLETED",
            paymentMethod: "CASH",
            createdAt: { gte: dayStart, lte: dayEnd },
          },
          _sum: { totalAmount: true },
        })

        const todayWithdrawals = await db.cashWithdrawal.aggregate({
          where: {
            warehouseId: warehouse.id,
            withdrawnAt: { gte: dayStart, lte: dayEnd },
          },
          _sum: { amount: true },
        })

        const lastWithdrawal = await db.cashWithdrawal.findFirst({
          where: { warehouseId: warehouse.id },
          orderBy: { withdrawnAt: "desc" },
          select: { withdrawnAt: true },
        })

        const currentCash =
          initialBalance +
          (totalCashSales._sum.totalAmount || 0) -
          (totalRefunds._sum.totalAmount || 0) -
          (totalWithdrawals._sum.amount || 0)

        const todaySalesAmount = todaySales._sum.totalAmount || 0
        const todayWithdrawalsAmount = todayWithdrawals._sum.amount || 0

        const alerts = generateAlerts(currentCash, !!cashBalance, todayWithdrawalsAmount, null)

        warehouseSummaries.push({
          warehouseId: warehouse.id,
          warehouseName: warehouse.name,
          warehouseCity: warehouse.city,
          currentCash,
          todaySales: todaySalesAmount,
          todayWithdrawals: todayWithdrawalsAmount,
          todayNetChange: todaySalesAmount - todayWithdrawalsAmount,
          hasInitialBalance: !!cashBalance,
          lastWithdrawalAt: lastWithdrawal?.withdrawnAt || null,
          alerts,
        })
      }

      const totals = {
        totalCash: warehouseSummaries.reduce((sum, w) => sum + w.currentCash, 0),
        totalTodaySales: warehouseSummaries.reduce((sum, w) => sum + w.todaySales, 0),
        totalTodayWithdrawals: warehouseSummaries.reduce((sum, w) => sum + w.todayWithdrawals, 0),
        totalNetChange: warehouseSummaries.reduce((sum, w) => sum + w.todayNetChange, 0),
        warehouseCount: warehouseSummaries.length,
        warehousesWithAlerts: warehouseSummaries.filter((w) => w.alerts.length > 0).length,
      }

      return { warehouses: warehouseSummaries, totals }
    },
    ["all-warehouses-cash-data"],
    { revalidate: 60, tags: ["cash-management", "pos-sales"] }
  )()
}

export async function getCashReportData(warehouseId: number, startDate: Date, endDate: Date) {
  return await unstable_cache(
    async () => {
      const warehouse = await db.warehouse.findUnique({
        where: { id: warehouseId },
        select: { name: true, city: true },
      })

      const cashBalance = await db.warehouseCashBalance.findUnique({
        where: { warehouseId },
      })

      const sales = await db.pOSSale.findMany({
        where: {
          warehouseId,
          status: "COMPLETED",
          paymentMethod: "CASH",
          createdAt: { gte: startDate, lte: endDate },
        },
        select: {
          id: true,
          saleNumber: true,
          totalAmount: true,
          createdAt: true,
          cashier: { select: { firstName: true, lastName: true } },
        },
        orderBy: { createdAt: "asc" },
      })

      const withdrawals = await db.cashWithdrawal.findMany({
        where: { warehouseId, withdrawnAt: { gte: startDate, lte: endDate } },
        include: { withdrawnBy: { select: { firstName: true, lastName: true } } },
        orderBy: { withdrawnAt: "asc" },
      })

      const returns = await db.pOSSale.findMany({
        where: {
          warehouseId,
          status: "RETURNED",
          paymentMethod: "CASH",
          returnedAt: { gte: startDate, lte: endDate },
        },
        select: { id: true, saleNumber: true, totalAmount: true, returnedAt: true },
        orderBy: { returnedAt: "asc" },
      })

      const totalSales = sales.reduce((sum, s) => sum + s.totalAmount, 0)
      const totalWithdrawals = withdrawals.reduce((sum, w) => sum + w.amount, 0)
      const totalReturns = returns.reduce((sum, r) => sum + r.totalAmount, 0)

      return {
        warehouse,
        period: { startDate, endDate },
        initialBalance: cashBalance?.initialBalance || 0,
        sales,
        withdrawals,
        returns,
        summary: {
          totalSales,
          totalWithdrawals,
          totalReturns,
          netChange: totalSales - totalWithdrawals - totalReturns,
          transactionCount: sales.length + withdrawals.length + returns.length,
        },
      }
    },
    ["cash-report-" + warehouseId + "-" + startDate.toISOString() + "-" + endDate.toISOString()],
    { revalidate: 300, tags: ["cash-management", "warehouse-" + warehouseId] }
  )()
}
