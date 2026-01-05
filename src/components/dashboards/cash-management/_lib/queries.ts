"use server"

import { endOfDay, startOfDay } from "date-fns"

import type { CashDashboardData, PaymentMethodSummary } from "./types"

import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

/**
 * Get cumulative cash management dashboard data for a warehouse
 * Cash is calculated from the point tracking was initialized until now
 */
export async function getCashDashboardData(
  warehouseId: number
): Promise<CashDashboardData> {
  return await unstable_cache(
    async () => {
      const today = new Date()
      const dayStart = startOfDay(today)
      const dayEnd = endOfDay(today)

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

      // Get ALL cash sales since tracking started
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

      // Get ALL cash refunds since tracking started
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

      // Get TODAY's cash sales for reference
      const todayCashSalesResult = await db.pOSSale.aggregate({
        where: {
          warehouseId,
          status: "COMPLETED",
          paymentMethod: "CASH",
          createdAt: { gte: dayStart, lte: dayEnd },
        },
        _sum: { totalAmount: true },
      })

      // Get TODAY's withdrawals for reference
      const todayWithdrawalsResult = await db.cashWithdrawal.aggregate({
        where: {
          warehouseId,
          withdrawnAt: { gte: dayStart, lte: dayEnd },
        },
        _sum: { amount: true },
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

      const cardTotal = paymentMethodMap["CARD"]?.total || 0
      const bankTransferTotal = paymentMethodMap["BANK_TRANSFER"]?.total || 0
      const paidLoansTotal = paymentMethodMap["LOAN"]?.paidTotal || 0

      const currentCash =
        initialBalance + totalCashSales - totalCashRefunds - totalWithdrawals

      const totalSalesCount = salesByMethod.reduce(
        (sum, s) => sum + s._count,
        0
      )
      const totalSalesAmount = salesByMethod.reduce(
        (sum, s) => sum + (s._sum.totalAmount || 0),
        0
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
        todayCashSales: todayCashSalesResult._sum.totalAmount || 0,
        todayWithdrawals: todayWithdrawalsResult._sum.amount || 0,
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
    [`cash-dashboard-cumulative-${warehouseId}`],
    {
      revalidate: 30,
      tags: ["cash-management", `warehouse-${warehouseId}`, "pos-sales"],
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
      `withdrawal-history-${warehouseId}-${options?.startDate?.toISOString()}-${options?.endDate?.toISOString()}`,
    ],
    {
      revalidate: 60,
      tags: ["cash-management", `warehouse-${warehouseId}`],
    }
  )()
}
