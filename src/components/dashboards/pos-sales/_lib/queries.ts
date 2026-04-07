"use server"

import type {
  CashierPerformance,
  DateRangePreset,
  HourlyTrend,
  LoyaltyMetrics,
  POSSalesExtendedStats,
  POSSalesSummary,
  TopProduct,
} from "./types"
import type { GetPOSSalesSchema } from "./validations"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

interface CustomDateRangeInput {
  from?: Date
  to?: Date
}

// Utility function to calculate percentage change
function percentageChange(current: number, previous: number): number {
  if (previous === 0) {
    return current === 0 ? 0 : 1 // 100% increase if previous was 0
  }
  return (current - previous) / Math.abs(previous)
}

// Utility function to convert string or array to array
function parseFilterValue(value: string | string[] | undefined): string[] {
  if (!value) return []
  if (Array.isArray(value)) return value
  // Handle comma-separated strings
  return value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean)
}

export async function getPOSSales(
  input: GetPOSSalesSchema,
  warehouseId?: number
) {
  await requirePermission("pos:access")

  return await unstable_cache(
    async () => {
      try {
        const offset = (input.page - 1) * input.perPage

        const where: Record<string, any> = {}
        if (warehouseId) {
          where.warehouseId = warehouseId
        }
        const filters: any[] = []

        // Search by sale number, customer name, or phone
        if (input.search) {
          filters.push({
            OR: [
              {
                saleNumber: {
                  contains: input.search,
                  mode: "insensitive" as const,
                },
              },
              {
                customer: {
                  name: {
                    contains: input.search,
                    mode: "insensitive" as const,
                  },
                },
              },
              {
                customer: {
                  phone: {
                    contains: input.search,
                    mode: "insensitive" as const,
                  },
                },
              },
              {
                customerName: {
                  contains: input.search,
                  mode: "insensitive" as const,
                },
              },
              {
                customerPhone: {
                  contains: input.search,
                  mode: "insensitive" as const,
                },
              },
            ],
          })
        }

        // Sale number filter
        if (input.saleNumber) {
          filters.push({
            saleNumber: {
              contains: input.saleNumber,
              mode: "insensitive" as const,
            },
          })
        }

        // Customer name filter (from column filter)
        if (input.customerName) {
          filters.push({
            OR: [
              {
                customer: {
                  name: {
                    contains: input.customerName,
                    mode: "insensitive" as const,
                  },
                },
              },
              {
                customerName: {
                  contains: input.customerName,
                  mode: "insensitive" as const,
                },
              },
              // Also search by sale number
              {
                saleNumber: {
                  contains: input.customerName,
                  mode: "insensitive" as const,
                },
              },
              // Also search by phone
              {
                customer: {
                  phone: {
                    contains: input.customerName,
                    mode: "insensitive" as const,
                  },
                },
              },
              {
                customerPhone: {
                  contains: input.customerName,
                  mode: "insensitive" as const,
                },
              },
            ],
          })
        }

        // Customer phone filter
        if (input.customerPhone) {
          filters.push({
            OR: [
              {
                customer: {
                  phone: {
                    contains: input.customerPhone,
                    mode: "insensitive" as const,
                  },
                },
              },
              {
                customerPhone: {
                  contains: input.customerPhone,
                  mode: "insensitive" as const,
                },
              },
            ],
          })
        }

        // Status filter
        if (input.status && input.status.length > 0) {
          const statusValues = parseFilterValue(input.status)
          if (statusValues.length > 0) {
            filters.push({
              status: {
                in: statusValues,
              },
            })
          }
        }

        // Payment Method filter
        if (input.paymentMethod && input.paymentMethod.length > 0) {
          const paymentMethodValues = parseFilterValue(input.paymentMethod)
          if (paymentMethodValues.length > 0) {
            filters.push({
              paymentMethod: {
                in: paymentMethodValues,
              },
            })
          }
        }

        // Warehouse filter (admin context only)
        if (!warehouseId && input.warehouseId && input.warehouseId.length > 0) {
          const warehouseIds = input.warehouseId
            .map((id) => parseInt(id, 10))
            .filter((id) => !isNaN(id))

          if (warehouseIds.length > 0) {
            filters.push({
              warehouseId: {
                in: warehouseIds,
              },
            })
          }
        }

        // Unpaid loans filter
        if (input.unpaidLoansOnly) {
          filters.push({
            paymentMethod: "LOAN",
            paidAt: null,
          })
        }

        // Date range filter
        if (input.createdAt && input.createdAt.length > 0) {
          const dateFilter: any = {}

          // Handle start date - use UTC to avoid timezone issues
          if (input.createdAt[0]) {
            const timestamp = parseInt(input.createdAt[0])
            const startDate = new Date(timestamp)

            if (!isNaN(startDate.getTime())) {
              // Set to start of day in UTC to match client's selected date
              const startOfDay = new Date(
                Date.UTC(
                  startDate.getUTCFullYear(),
                  startDate.getUTCMonth(),
                  startDate.getUTCDate(),
                  0,
                  0,
                  0,
                  0
                )
              )
              dateFilter.gte = startOfDay
            }
          }

          // Handle end date - use UTC to avoid timezone issues
          if (input.createdAt[1]) {
            const timestamp = parseInt(input.createdAt[1])
            const endDate = new Date(timestamp)

            if (!isNaN(endDate.getTime())) {
              // Set to end of day in UTC to match client's selected date
              const endOfDay = new Date(
                Date.UTC(
                  endDate.getUTCFullYear(),
                  endDate.getUTCMonth(),
                  endDate.getUTCDate(),
                  23,
                  59,
                  59,
                  999
                )
              )
              dateFilter.lte = endOfDay
            }
          }

          if (Object.keys(dateFilter).length > 0) {
            filters.push({ createdAt: dateFilter })
          }
        }

        if (filters.length > 0) {
          where.AND = filters
        }

        // Build orderBy
        const orderBy: any[] = []
        if (input.sort && input.sort.length > 0) {
          const sortItems = Array.isArray(input.sort)
            ? input.sort
            : [input.sort]
          for (const sortItem of sortItems) {
            const [id, direction] = sortItem.split(".")
            if (id && direction) {
              // Handle special column mappings
              if (id === "customerName") {
                orderBy.push({ customer: { name: direction } })
              } else if (id === "customerPhone") {
                orderBy.push({ customer: { phone: direction } })
              } else if (id === "cashierName") {
                orderBy.push({ cashier: { firstName: direction } })
              } else {
                orderBy.push({ [id]: direction })
              }
            }
          }
        }

        // Default sort by createdAt desc
        if (orderBy.length === 0) {
          orderBy.push({ createdAt: "desc" })
        }

        // Execute the query
        const [data, total] = await Promise.all([
          db.pOSSale.findMany({
            where,
            orderBy,
            skip: offset,
            take: input.perPage,
            include: {
              customer: {
                select: {
                  id: true,
                  name: true,
                  phone: true,
                },
              },
              cashier: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  email: true,
                },
              },
              warehouse: {
                select: {
                  id: true,
                  name: true,
                  city: true,
                },
              },
              items: {
                select: {
                  id: true,
                  productName: true,
                  variantName: true,
                  sku: true,
                  quantity: true,
                  unitPrice: true,
                  totalPrice: true,
                },
              },
              _count: {
                select: {
                  items: true,
                },
              },
            },
          }),
          db.pOSSale.count({ where }),
        ])

        const pageCount = Math.ceil(total / input.perPage)

        return {
          data,
          pageCount,
          total,
        }
      } catch (error) {
        console.error("Error fetching POS sales:", error)
        return {
          data: [],
          pageCount: 0,
          total: 0,
        }
      }
    },
    [`pos-sales-${warehouseId ?? "all"}`, JSON.stringify(input)],
    {
      revalidate: 30,
      tags: ["pos-sales", `warehouse-${warehouseId}`],
    }
  )()
}

export async function getPOSSaleStatusCounts(warehouseId?: number) {
  await requirePermission("pos:access")

  return await unstable_cache(
    async () => {
      try {
        const counts = await db.pOSSale.groupBy({
          by: ["status"],
          where: warehouseId ? { warehouseId } : undefined,
          _count: true,
        })

        const result: Record<string, number> = {}
        for (const count of counts) {
          result[count.status] = count._count
        }

        return result
      } catch (error) {
        console.error("Error fetching POS sale status counts:", error)
        return {}
      }
    },
    [`pos-sales-status-counts-${warehouseId ?? "all"}`],
    {
      revalidate: 30,
      tags: ["pos-sales", `warehouse-${warehouseId}`],
    }
  )()
}

export async function getPOSSalePaymentMethodCounts(warehouseId?: number) {
  await requirePermission("pos:access")

  return await unstable_cache(
    async () => {
      try {
        const counts = await db.pOSSale.groupBy({
          by: ["paymentMethod"],
          where: warehouseId ? { warehouseId } : undefined,
          _count: true,
        })

        const result: Record<string, number> = {}
        for (const count of counts) {
          result[count.paymentMethod] = count._count
        }

        return result
      } catch (error) {
        console.error("Error fetching POS sale payment method counts:", error)
        return {}
      }
    },
    [`pos-sales-payment-method-counts-${warehouseId ?? "all"}`],
    {
      revalidate: 30,
      tags: ["pos-sales", `warehouse-${warehouseId}`],
    }
  )()
}

export async function getPOSSaleWarehouseCounts(warehouseId?: number) {
  await requirePermission("pos:access")

  return await unstable_cache(
    async () => {
      try {
        const where = warehouseId ? { warehouseId } : undefined

        const counts = await db.pOSSale.groupBy({
          by: ["warehouseId"],
          where,
          _count: true,
        })

        if (counts.length === 0) {
          return [] as Array<{
            id: number
            name: string
            city: string
            count: number
          }>
        }

        const warehouseIds = counts.map((count) => count.warehouseId)
        const warehouses = await db.warehouse.findMany({
          where: {
            id: {
              in: warehouseIds,
            },
          },
          select: {
            id: true,
            name: true,
            city: true,
          },
        })

        const warehouseMap = new Map(
          warehouses.map((warehouse) => [warehouse.id, warehouse])
        )

        return counts
          .map((count) => {
            const warehouse = warehouseMap.get(count.warehouseId)
            if (!warehouse) return null

            return {
              id: warehouse.id,
              name: warehouse.name,
              city: warehouse.city,
              count: count._count,
            }
          })
          .filter((value): value is NonNullable<typeof value> => value !== null)
          .sort((a, b) => a.name.localeCompare(b.name))
      } catch (error) {
        console.error("Error fetching POS sale warehouse counts:", error)
        return []
      }
    },
    [`pos-sales-warehouse-counts-${warehouseId ?? "all"}`],
    {
      revalidate: 30,
      tags: ["pos-sales", `warehouse-${warehouseId}`],
    }
  )()
}

// Get summary stats for dashboard (simplified version - for the main pos-sales page)
// Note: For the full stats page, use getPOSSalesExtendedStats which has better period comparison
export async function getPOSSalesSummary(
  warehouseId?: number,
  preset: DateRangePreset = "today"
): Promise<POSSalesSummary> {
  await requirePermission("pos:access")

  return await unstable_cache(
    async () => {
      try {
        const { current, previous, periodLabel, comparisonLabel } =
          getDateRangeWithComparison(preset)
        const warehouseFilter = warehouseId ? { warehouseId } : {}

        // Filter for completed sales (ALL payment methods - for total sales count)
        const currentCompletedFilter = {
          ...warehouseFilter,
          status: "COMPLETED" as const,
          createdAt: { gte: current.start, lte: current.end },
        }

        const previousCompletedFilter = {
          ...warehouseFilter,
          status: "COMPLETED" as const,
          createdAt: { gte: previous.start, lte: previous.end },
        }

        // Filter for "realized" revenue (cash received - excludes unpaid loans)
        // This counts: CASH, CARD, BANK_TRANSFER, and PAID loans
        // We use OR with proper typing
        const currentRealizedFilter = {
          ...warehouseFilter,
          status: "COMPLETED" as const,
          createdAt: { gte: current.start, lte: current.end },
          OR: [
            { paymentMethod: { not: "LOAN" as const } }, // Non-loan payments
            { paymentMethod: "LOAN" as const, paidAt: { not: null } }, // Paid loans
          ],
        }

        const previousRealizedFilter = {
          ...warehouseFilter,
          status: "COMPLETED" as const,
          createdAt: { gte: previous.start, lte: previous.end },
          OR: [
            { paymentMethod: { not: "LOAN" as const } },
            { paymentMethod: "LOAN" as const, paidAt: { not: null } },
          ],
        }

        const currentReturnedFilter = {
          ...warehouseFilter,
          status: "RETURNED" as const,
          createdAt: { gte: current.start, lte: current.end },
        }

        const [
          currentSalesCount,
          previousSalesCount,
          // Gross revenue (all completed sales including unpaid loans)
          currentGrossRevenueAggregate,
          previousGrossRevenueAggregate,
          // Realized revenue (only money actually received - excludes unpaid loans)
          currentRealizedRevenueAggregate,
          previousRealizedRevenueAggregate,
          currentReturnsAggregate,
          currentReturnsCount,
          currentDiscountAggregate,
          outstandingLoans,
          // Cost of goods sold for realized sales only (for accurate profit)
          currentRealizedCostData,
          previousRealizedCostData,
        ] = await Promise.all([
          db.pOSSale.count({ where: currentCompletedFilter }),
          db.pOSSale.count({ where: previousCompletedFilter }),
          // Gross revenue (all completed)
          db.pOSSale.aggregate({
            where: currentCompletedFilter,
            _sum: { totalAmount: true },
          }),
          db.pOSSale.aggregate({
            where: previousCompletedFilter,
            _sum: { totalAmount: true },
          }),
          // Realized revenue (excludes unpaid loans)
          db.pOSSale.aggregate({
            where: currentRealizedFilter,
            _sum: { totalAmount: true },
          }),
          db.pOSSale.aggregate({
            where: previousRealizedFilter,
            _sum: { totalAmount: true },
          }),
          db.pOSSale.aggregate({
            where: currentReturnedFilter,
            _sum: { totalAmount: true },
          }),
          db.pOSSale.count({ where: currentReturnedFilter }),
          db.pOSSale.aggregate({
            where: { ...currentCompletedFilter, discountAmount: { gt: 0 } },
            _sum: { discountAmount: true },
            _count: true,
          }),
          // Outstanding loans - ALWAYS global
          db.pOSSale.aggregate({
            where: {
              ...warehouseFilter,
              paymentMethod: "LOAN",
              paidAt: null,
              status: "COMPLETED",
            },
            _sum: { totalAmount: true },
            _count: true,
          }),
          // Cost of goods sold for REALIZED sales only (excludes unpaid loans)
          db.pOSSaleItem.findMany({
            where: {
              sale: { is: currentRealizedFilter },
            },
            select: {
              quantity: true,
              product: {
                select: {
                  wareHousePrice: true,
                },
              },
            },
          }),
          // Cost of goods sold for previous period (realized only)
          db.pOSSaleItem.findMany({
            where: {
              sale: { is: previousRealizedFilter },
            },
            select: {
              quantity: true,
              product: {
                select: {
                  wareHousePrice: true,
                },
              },
            },
          }),
        ])

        // Gross revenue = all completed sales (for total revenue display)
        const currentGrossRevenue =
          currentGrossRevenueAggregate._sum.totalAmount || 0
        const previousGrossRevenue =
          previousGrossRevenueAggregate._sum.totalAmount || 0

        // Realized revenue = money actually received (excludes unpaid loans)
        const currentRealizedRevenue =
          currentRealizedRevenueAggregate._sum.totalAmount || 0
        const previousRealizedRevenue =
          previousRealizedRevenueAggregate._sum.totalAmount || 0

        const currentReturnsAmount =
          currentReturnsAggregate._sum.totalAmount || 0

        // Calculate cost of goods sold (COGS) for REALIZED sales only
        // This ensures profit is only calculated on money actually received
        const currentCOGS = currentRealizedCostData.reduce(
          (sum, item) => sum + item.product.wareHousePrice * item.quantity,
          0
        )
        const previousCOGS = previousRealizedCostData.reduce(
          (sum, item) => sum + item.product.wareHousePrice * item.quantity,
          0
        )

        // Gross Profit = Realized Revenue - COGS (only on money actually received)
        const currentGrossProfit = currentRealizedRevenue - currentCOGS
        const previousGrossProfit = previousRealizedRevenue - previousCOGS

        // Net revenue = Gross revenue - Returns (total bookings minus returned)
        const currentNetRevenue = currentGrossRevenue - currentReturnsAmount

        const summary: POSSalesSummary = {
          periodLabel,
          comparisonLabel,
          sales: {
            value: currentSalesCount,
            change: percentageChange(currentSalesCount, previousSalesCount),
          },
          revenue: {
            // Show GROSS revenue (all completed sales including unpaid loans)
            // This represents total sales volume
            value: currentGrossRevenue,
            change: percentageChange(currentGrossRevenue, previousGrossRevenue),
          },
          grossProfit: {
            // Show profit on REALIZED revenue only (excludes unpaid loans)
            // This represents actual money earned
            value: currentGrossProfit,
            change: percentageChange(currentGrossProfit, previousGrossProfit),
          },
          returns: {
            count: currentReturnsCount,
            amount: currentReturnsAmount,
          },
          discounts: {
            totalAmount: currentDiscountAggregate._sum.discountAmount || 0,
            salesWithDiscount: currentDiscountAggregate._count || 0,
          },
          netRevenue: {
            value: currentNetRevenue,
            change: percentageChange(
              currentNetRevenue,
              previousGrossRevenue // Simplified comparison
            ),
          },
          outstandingLoans: {
            amount: outstandingLoans._sum.totalAmount || 0,
            count: outstandingLoans._count,
          },
        }

        return summary
      } catch (error) {
        console.error("Error fetching POS sales summary:", error)
        return {
          periodLabel: "Today",
          comparisonLabel: "vs yesterday",
          sales: { value: 0, change: 0 },
          revenue: { value: 0, change: 0 },
          grossProfit: { value: 0, change: 0 },
          returns: { count: 0, amount: 0 },
          discounts: { totalAmount: 0, salesWithDiscount: 0 },
          netRevenue: { value: 0, change: 0 },
          outstandingLoans: { amount: 0, count: 0 },
        }
      }
    },
    [`pos-sales-summary-${warehouseId ?? "all"}-${preset}`],
    {
      revalidate: 60,
      tags: ["pos-sales", `warehouse-${warehouseId ?? "all"}`],
    }
  )()
}

// Date range helper - returns current period and previous period for comparison
function getDateRangeWithComparison(
  preset: DateRangePreset,
  customDateRange?: CustomDateRangeInput
): {
  current: { start: Date; end: Date }
  previous: { start: Date; end: Date }
  periodLabel: string
  comparisonLabel: string
} {
  const now = new Date()

  const getMonthStart = (monthOffset: number) => {
    const date = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1)
    date.setHours(0, 0, 0, 0)
    return date
  }

  const getMonthEnd = (monthOffset: number) => {
    const date = new Date(
      now.getFullYear(),
      now.getMonth() + monthOffset + 1,
      0
    )
    date.setHours(23, 59, 59, 999)
    return date
  }

  // Current period end is always end of today (or today for yesterday)
  const currentEnd = new Date(now)
  currentEnd.setHours(23, 59, 59, 999)

  const currentStart = new Date(now)
  currentStart.setHours(0, 0, 0, 0)

  switch (preset) {
    case "today": {
      // Current: today, Previous: yesterday
      const previousStart = new Date(currentStart)
      previousStart.setDate(previousStart.getDate() - 1)
      const previousEnd = new Date(previousStart)
      previousEnd.setHours(23, 59, 59, 999)

      return {
        current: { start: currentStart, end: currentEnd },
        previous: { start: previousStart, end: previousEnd },
        periodLabel: "Today",
        comparisonLabel: "vs yesterday",
      }
    }
    case "yesterday": {
      // Current: yesterday, Previous: day before yesterday
      const yesterdayStart = new Date(currentStart)
      yesterdayStart.setDate(yesterdayStart.getDate() - 1)
      const yesterdayEnd = new Date(yesterdayStart)
      yesterdayEnd.setHours(23, 59, 59, 999)

      const previousStart = new Date(yesterdayStart)
      previousStart.setDate(previousStart.getDate() - 1)
      const previousEnd = new Date(previousStart)
      previousEnd.setHours(23, 59, 59, 999)

      return {
        current: { start: yesterdayStart, end: yesterdayEnd },
        previous: { start: previousStart, end: previousEnd },
        periodLabel: "Yesterday",
        comparisonLabel: "vs day before",
      }
    }
    case "last7days": {
      // Current: last 7 days (including today), Previous: 7 days before that
      const start7 = new Date(currentStart)
      start7.setDate(start7.getDate() - 6) // 7 days including today

      const previousEnd = new Date(start7)
      previousEnd.setDate(previousEnd.getDate() - 1)
      previousEnd.setHours(23, 59, 59, 999)
      const previousStart = new Date(previousEnd)
      previousStart.setDate(previousStart.getDate() - 6)
      previousStart.setHours(0, 0, 0, 0)

      return {
        current: { start: start7, end: currentEnd },
        previous: { start: previousStart, end: previousEnd },
        periodLabel: "Last 7 Days",
        comparisonLabel: "vs previous 7 days",
      }
    }
    case "last30days": {
      // Current: last 30 days (including today), Previous: 30 days before that
      const start30 = new Date(currentStart)
      start30.setDate(start30.getDate() - 29) // 30 days including today

      const previousEnd = new Date(start30)
      previousEnd.setDate(previousEnd.getDate() - 1)
      previousEnd.setHours(23, 59, 59, 999)
      const previousStart = new Date(previousEnd)
      previousStart.setDate(previousStart.getDate() - 29)
      previousStart.setHours(0, 0, 0, 0)

      return {
        current: { start: start30, end: currentEnd },
        previous: { start: previousStart, end: previousEnd },
        periodLabel: "Last 30 Days",
        comparisonLabel: "vs previous 30 days",
      }
    }
    case "currentMonth": {
      const startOfCurrentMonth = getMonthStart(0)
      const startOfPreviousMonth = getMonthStart(-1)
      const endOfPreviousMonth = getMonthEnd(-1)

      return {
        current: { start: startOfCurrentMonth, end: currentEnd },
        previous: {
          start: startOfPreviousMonth,
          end: endOfPreviousMonth,
        },
        periodLabel: "Current Month",
        comparisonLabel: "vs last month",
      }
    }
    case "lastMonth": {
      const startOfLastMonth = getMonthStart(-1)
      const endOfLastMonth = getMonthEnd(-1)
      const startOfTwoMonthsAgo = getMonthStart(-2)
      const endOfTwoMonthsAgo = getMonthEnd(-2)

      return {
        current: { start: startOfLastMonth, end: endOfLastMonth },
        previous: {
          start: startOfTwoMonthsAgo,
          end: endOfTwoMonthsAgo,
        },
        periodLabel: "Last Month",
        comparisonLabel: "vs previous month",
      }
    }
    case "last2Months": {
      const startOfLast2Months = getMonthStart(-1)
      const startOfPrevious2Months = getMonthStart(-3)
      const endOfPrevious2Months = getMonthEnd(-2)

      return {
        current: { start: startOfLast2Months, end: currentEnd },
        previous: {
          start: startOfPrevious2Months,
          end: endOfPrevious2Months,
        },
        periodLabel: "Last 2 Months",
        comparisonLabel: "vs previous 2 months",
      }
    }
    case "last3Months": {
      const startOfLast3Months = getMonthStart(-2)
      const startOfPrevious3Months = getMonthStart(-5)
      const endOfPrevious3Months = getMonthEnd(-3)

      return {
        current: { start: startOfLast3Months, end: currentEnd },
        previous: {
          start: startOfPrevious3Months,
          end: endOfPrevious3Months,
        },
        periodLabel: "Last 3 Months",
        comparisonLabel: "vs previous 3 months",
      }
    }
    case "custom": {
      if (customDateRange?.from || customDateRange?.to) {
        const rangeStart = new Date(
          customDateRange.from ?? customDateRange.to ?? now
        )
        const rangeEnd = new Date(
          customDateRange.to ?? customDateRange.from ?? now
        )

        rangeStart.setHours(0, 0, 0, 0)
        rangeEnd.setHours(23, 59, 59, 999)

        if (rangeStart.getTime() > rangeEnd.getTime()) {
          const swap = new Date(rangeStart)
          rangeStart.setTime(rangeEnd.getTime())
          rangeEnd.setTime(swap.getTime())
          rangeStart.setHours(0, 0, 0, 0)
          rangeEnd.setHours(23, 59, 59, 999)
        }

        const daysInRange = Math.max(
          1,
          Math.ceil((rangeEnd.getTime() - rangeStart.getTime() + 1) / 86400000)
        )

        const previousEnd = new Date(rangeStart)
        previousEnd.setDate(previousEnd.getDate() - 1)
        previousEnd.setHours(23, 59, 59, 999)

        const previousStart = new Date(previousEnd)
        previousStart.setDate(previousStart.getDate() - (daysInRange - 1))
        previousStart.setHours(0, 0, 0, 0)

        return {
          current: { start: rangeStart, end: rangeEnd },
          previous: { start: previousStart, end: previousEnd },
          periodLabel: "Custom Range",
          comparisonLabel: `vs previous ${daysInRange} day${daysInRange > 1 ? "s" : ""}`,
        }
      }

      return {
        current: { start: currentStart, end: currentEnd },
        previous: {
          start: new Date(currentStart.getTime() - 86400000),
          end: new Date(currentEnd.getTime() - 86400000),
        },
        periodLabel: "Today",
        comparisonLabel: "vs yesterday",
      }
    }
    default:
      return {
        current: { start: currentStart, end: currentEnd },
        previous: {
          start: new Date(currentStart.getTime() - 86400000),
          end: new Date(currentEnd.getTime() - 86400000),
        },
        periodLabel: "Today",
        comparisonLabel: "vs yesterday",
      }
  }
}

// Simple date range helper (for individual queries that don't need comparison)
function getDateRange(
  preset: DateRangePreset,
  customDateRange?: CustomDateRangeInput
): { start: Date; end: Date } {
  const { current } = getDateRangeWithComparison(preset, customDateRange)
  return current
}

function getCustomRangeCacheKey(
  customDateRange?: CustomDateRangeInput
): string {
  if (!customDateRange?.from && !customDateRange?.to) {
    return "none"
  }

  const fromKey = customDateRange.from
    ? customDateRange.from.getTime().toString()
    : "none"
  const toKey = customDateRange.to
    ? customDateRange.to.getTime().toString()
    : "none"

  return `${fromKey}-${toKey}`
}

// Get top selling products
export async function getTopProducts(
  warehouseId?: number,
  preset: DateRangePreset = "today",
  customDateRange?: CustomDateRangeInput,
  limit = 10,
  skipPermissionCheck = false
): Promise<TopProduct[]> {
  if (!skipPermissionCheck) {
    await requirePermission("pos:access")
  }

  return await unstable_cache(
    async () => {
      try {
        const { start, end } = getDateRange(preset, customDateRange)
        const warehouseFilter = warehouseId ? { warehouseId } : {}

        const topProducts = await db.pOSSaleItem.groupBy({
          by: ["productName", "variantName", "sku"],
          where: {
            sale: {
              ...warehouseFilter,
              status: "COMPLETED",
              createdAt: { gte: start, lte: end },
            },
          },
          _sum: {
            quantity: true,
            totalPrice: true,
          },
          orderBy: {
            _sum: { totalPrice: "desc" },
          },
          take: limit,
        })

        return topProducts.map((p) => ({
          productName: p.productName,
          variantName: p.variantName,
          sku: p.sku,
          totalQuantity: p._sum.quantity || 0,
          totalRevenue: p._sum.totalPrice || 0,
        }))
      } catch (error) {
        console.error("Error fetching top products:", error)
        return []
      }
    },
    [
      `top-products-${warehouseId ?? "all"}-${preset}-${limit}-${getCustomRangeCacheKey(customDateRange)}`,
    ],
    {
      revalidate: 60,
      tags: ["pos-sales", `warehouse-${warehouseId ?? "all"}`],
    }
  )()
}

// Get cashier performance
export async function getCashierPerformance(
  warehouseId?: number,
  preset: DateRangePreset = "today",
  customDateRange?: CustomDateRangeInput,
  limit = 10,
  skipPermissionCheck = false
): Promise<CashierPerformance[]> {
  if (!skipPermissionCheck) {
    await requirePermission("pos:access")
  }

  return await unstable_cache(
    async () => {
      try {
        const { start, end } = getDateRange(preset, customDateRange)
        const warehouseFilter = warehouseId ? { warehouseId } : {}

        // Get sales grouped by cashier
        const cashierSales = await db.pOSSale.groupBy({
          by: ["cashierId"],
          where: {
            ...warehouseFilter,
            status: "COMPLETED",
            createdAt: { gte: start, lte: end },
          },
          _count: true,
          _sum: { totalAmount: true },
          orderBy: { _sum: { totalAmount: "desc" } },
          take: limit,
        })

        // Get returns count per cashier
        const cashierReturns = await db.pOSSale.groupBy({
          by: ["cashierId"],
          where: {
            ...warehouseFilter,
            status: "RETURNED",
            createdAt: { gte: start, lte: end },
          },
          _count: true,
        })

        const returnsMap = new Map(
          cashierReturns.map((r) => [r.cashierId, r._count])
        )

        // Get cashier names
        const cashierIds = cashierSales.map((c) => c.cashierId)
        const cashiers = await db.user.findMany({
          where: { id: { in: cashierIds } },
          select: { id: true, firstName: true, lastName: true },
        })
        const cashierMap = new Map(cashiers.map((c) => [c.id, c]))

        return cashierSales.map((c) => {
          const cashier = cashierMap.get(c.cashierId)
          const revenue = c._sum.totalAmount || 0
          const count = c._count
          return {
            cashierId: c.cashierId,
            cashierName: cashier
              ? `${cashier.firstName} ${cashier.lastName}`.trim()
              : "Unknown",
            salesCount: count,
            totalRevenue: revenue,
            returnsCount: returnsMap.get(c.cashierId) || 0,
            averageBasket: count > 0 ? revenue / count : 0,
          }
        })
      } catch (error) {
        console.error("Error fetching cashier performance:", error)
        return []
      }
    },
    [
      `cashier-performance-${warehouseId ?? "all"}-${preset}-${limit}-${getCustomRangeCacheKey(customDateRange)}`,
    ],
    {
      revalidate: 60,
      tags: ["pos-sales", `warehouse-${warehouseId ?? "all"}`],
    }
  )()
}

// Get hourly sales trend
export async function getHourlyTrend(
  warehouseId?: number,
  preset: DateRangePreset = "today",
  customDateRange?: CustomDateRangeInput,
  skipPermissionCheck = false
): Promise<HourlyTrend[]> {
  if (!skipPermissionCheck) {
    await requirePermission("pos:access")
  }

  return await unstable_cache(
    async () => {
      try {
        const { start, end } = getDateRange(preset, customDateRange)
        const warehouseFilter = warehouseId ? { warehouseId } : {}

        const sales = await db.pOSSale.findMany({
          where: {
            ...warehouseFilter,
            status: "COMPLETED",
            createdAt: { gte: start, lte: end },
          },
          select: {
            createdAt: true,
            totalAmount: true,
          },
        })

        // Initialize all 24 hours
        const hourlyData: HourlyTrend[] = Array.from(
          { length: 24 },
          (_, i) => ({
            hour: i,
            salesCount: 0,
            revenue: 0,
          })
        )

        // Aggregate by hour
        for (const sale of sales) {
          const hour = sale.createdAt.getHours()
          hourlyData[hour].salesCount++
          hourlyData[hour].revenue += sale.totalAmount
        }

        return hourlyData
      } catch (error) {
        console.error("Error fetching hourly trend:", error)
        return []
      }
    },
    [
      `hourly-trend-${warehouseId ?? "all"}-${preset}-${getCustomRangeCacheKey(customDateRange)}`,
    ],
    {
      revalidate: 60,
      tags: ["pos-sales", `warehouse-${warehouseId ?? "all"}`],
    }
  )()
}

// Get loyalty metrics
export async function getLoyaltyMetrics(
  warehouseId?: number,
  preset: DateRangePreset = "today",
  customDateRange?: CustomDateRangeInput,
  skipPermissionCheck = false
): Promise<LoyaltyMetrics> {
  if (!skipPermissionCheck) {
    await requirePermission("pos:access")
  }

  return await unstable_cache(
    async () => {
      try {
        const { start, end } = getDateRange(preset, customDateRange)
        const warehouseFilter = warehouseId ? { warehouseId } : {}

        const aggregate = await db.pOSSale.aggregate({
          where: {
            ...warehouseFilter,
            status: "COMPLETED",
            createdAt: { gte: start, lte: end },
          },
          _sum: {
            loyaltyPointsEarned: true,
            loyaltyPointsUsed: true,
          },
        })

        const earned = aggregate._sum?.loyaltyPointsEarned || 0
        const redeemed = aggregate._sum?.loyaltyPointsUsed || 0

        return {
          pointsEarned: earned,
          pointsRedeemed: redeemed,
          redemptionRate: earned > 0 ? redeemed / earned : 0,
        }
      } catch (error) {
        console.error("Error fetching loyalty metrics:", error)
        return { pointsEarned: 0, pointsRedeemed: 0, redemptionRate: 0 }
      }
    },
    [
      `loyalty-metrics-${warehouseId ?? "all"}-${preset}-${getCustomRangeCacheKey(customDateRange)}`,
    ],
    {
      revalidate: 60,
      tags: ["pos-sales", `warehouse-${warehouseId ?? "all"}`],
    }
  )()
}

// Get extended stats (combines all stats for the stats page)
// This is the main function that calculates all metrics correctly
export async function getPOSSalesExtendedStats(
  warehouseId?: number,
  preset: DateRangePreset = "today",
  customDateRange?: CustomDateRangeInput
): Promise<POSSalesExtendedStats> {
  await requirePermission("pos:access")

  return await unstable_cache(
    async () => {
      try {
        const { current, previous, periodLabel, comparisonLabel } =
          getDateRangeWithComparison(preset, customDateRange)
        const warehouseFilter = warehouseId ? { warehouseId } : {}

        // Build filters for current period
        const currentCompletedFilter = {
          ...warehouseFilter,
          status: "COMPLETED" as const,
          createdAt: { gte: current.start, lte: current.end },
        }

        const currentReturnedFilter = {
          ...warehouseFilter,
          status: "RETURNED" as const,
          createdAt: { gte: current.start, lte: current.end },
        }

        // Build filters for previous period (comparison)
        const previousCompletedFilter = {
          ...warehouseFilter,
          status: "COMPLETED" as const,
          createdAt: { gte: previous.start, lte: previous.end },
        }

        const previousReturnedFilter = {
          ...warehouseFilter,
          status: "RETURNED" as const,
          createdAt: { gte: previous.start, lte: previous.end },
        }

        // Run all queries in parallel for performance
        const [
          // Current period - completed sales
          currentCompletedAggregate,
          currentSalesCount,
          // Current period - returns
          currentReturnedAggregate,
          currentReturnsCount,
          // Current period - discounts
          currentDiscountAggregate,
          // Previous period - completed sales
          previousCompletedAggregate,
          previousSalesCount,
          // Previous period - returns
          previousReturnedAggregate,
          // Outstanding loans (ALWAYS global - not filtered by date)
          outstandingLoans,
          // Additional metrics for current period
          topProducts,
          cashierPerformance,
          hourlyTrend,
          paymentMethodCounts,
          statusCounts,
          loyalty,
          uniqueCustomersCount,
          itemsSoldCount,
          // Cost of goods sold for profit calculation
          currentCostItems,
          previousCostItems,
        ] = await Promise.all([
          // Current period aggregates
          db.pOSSale.aggregate({
            where: currentCompletedFilter,
            _sum: { totalAmount: true, subtotal: true },
          }),
          db.pOSSale.count({
            where: currentCompletedFilter,
          }),
          db.pOSSale.aggregate({
            where: currentReturnedFilter,
            _sum: { totalAmount: true },
          }),
          db.pOSSale.count({
            where: currentReturnedFilter,
          }),
          db.pOSSale.aggregate({
            where: {
              ...currentCompletedFilter,
              discountAmount: { gt: 0 },
            },
            _sum: { discountAmount: true },
            _count: true,
          }),
          // Previous period aggregates
          db.pOSSale.aggregate({
            where: previousCompletedFilter,
            _sum: { totalAmount: true },
          }),
          db.pOSSale.count({
            where: previousCompletedFilter,
          }),
          db.pOSSale.aggregate({
            where: previousReturnedFilter,
            _sum: { totalAmount: true },
          }),
          // Outstanding loans - GLOBAL (not filtered by date range)
          db.pOSSale.aggregate({
            where: {
              ...warehouseFilter,
              paymentMethod: "LOAN",
              paidAt: null,
              status: "COMPLETED",
            },
            _sum: { totalAmount: true },
            _count: true,
          }),
          // Other metrics
          getTopProducts(warehouseId, preset, customDateRange, 10, true),
          getCashierPerformance(warehouseId, preset, customDateRange, 10, true),
          getHourlyTrend(warehouseId, preset, customDateRange, true),
          db.pOSSale.groupBy({
            by: ["paymentMethod"],
            where: currentCompletedFilter,
            _count: true,
          }),
          db.pOSSale.groupBy({
            by: ["status"],
            where: {
              ...warehouseFilter,
              createdAt: { gte: current.start, lte: current.end },
            },
            _count: true,
          }),
          getLoyaltyMetrics(warehouseId, preset, customDateRange, true),
          db.pOSSale.findMany({
            where: currentCompletedFilter,
            select: { customerId: true },
            distinct: ["customerId"],
          }),
          db.pOSSaleItem.aggregate({
            where: { sale: currentCompletedFilter },
            _sum: { quantity: true },
          }),
          // Cost of goods sold for current period
          db.pOSSaleItem.findMany({
            where: { sale: currentCompletedFilter },
            select: {
              quantity: true,
              product: { select: { wareHousePrice: true } },
            },
          }),
          // Cost of goods sold for previous period
          db.pOSSaleItem.findMany({
            where: { sale: previousCompletedFilter },
            select: {
              quantity: true,
              product: { select: { wareHousePrice: true } },
            },
          }),
        ])

        // Calculate current period metrics
        const currentRevenue = currentCompletedAggregate._sum.totalAmount || 0
        const currentReturnsAmount =
          currentReturnedAggregate._sum.totalAmount || 0
        const currentNetRevenue = currentRevenue - currentReturnsAmount

        // Calculate previous period metrics
        const previousRevenue = previousCompletedAggregate._sum.totalAmount || 0
        const previousReturnsAmount =
          previousReturnedAggregate._sum.totalAmount || 0
        const previousNetRevenue = previousRevenue - previousReturnsAmount

        // Calculate cost of goods sold (COGS) and gross profit
        const currentCOGS = currentCostItems.reduce(
          (sum, item) => sum + item.product.wareHousePrice * item.quantity,
          0
        )
        const previousCOGS = previousCostItems.reduce(
          (sum, item) => sum + item.product.wareHousePrice * item.quantity,
          0
        )
        const currentGrossProfit = currentRevenue - currentCOGS
        const previousGrossProfit = previousRevenue - previousCOGS

        // Build summary with all metrics
        const summary: POSSalesSummary = {
          periodLabel,
          comparisonLabel,
          sales: {
            value: currentSalesCount,
            change: percentageChange(currentSalesCount, previousSalesCount),
          },
          revenue: {
            value: currentRevenue,
            change: percentageChange(currentRevenue, previousRevenue),
          },
          grossProfit: {
            value: currentGrossProfit,
            change: percentageChange(currentGrossProfit, previousGrossProfit),
          },
          returns: {
            count: currentReturnsCount,
            amount: currentReturnsAmount,
          },
          discounts: {
            totalAmount: currentDiscountAggregate._sum.discountAmount || 0,
            salesWithDiscount: currentDiscountAggregate._count || 0,
          },
          netRevenue: {
            value: currentNetRevenue,
            change: percentageChange(currentNetRevenue, previousNetRevenue),
          },
          outstandingLoans: {
            amount: outstandingLoans._sum.totalAmount || 0,
            count: outstandingLoans._count,
          },
        }

        // Transform payment method counts
        const paymentMix: Record<string, number> = {}
        for (const pm of paymentMethodCounts) {
          paymentMix[pm.paymentMethod] = pm._count
        }

        // Transform status counts
        const statusMap: Record<string, number> = {}
        for (const sc of statusCounts) {
          statusMap[sc.status] = sc._count
        }

        return {
          summary,
          topProducts,
          cashierPerformance,
          hourlyTrend,
          paymentMix,
          statusCounts: statusMap,
          loyalty,
          uniqueCustomers: uniqueCustomersCount.filter((c) => c.customerId)
            .length,
          itemsSold: itemsSoldCount._sum.quantity || 0,
        }
      } catch (error) {
        console.error("Error fetching extended stats:", error)
        return {
          summary: {
            periodLabel: "Today",
            comparisonLabel: "vs yesterday",
            sales: { value: 0, change: 0 },
            revenue: { value: 0, change: 0 },
            grossProfit: { value: 0, change: 0 },
            returns: { count: 0, amount: 0 },
            discounts: { totalAmount: 0, salesWithDiscount: 0 },
            netRevenue: { value: 0, change: 0 },
            outstandingLoans: { amount: 0, count: 0 },
          },
          topProducts: [],
          cashierPerformance: [],
          hourlyTrend: [],
          paymentMix: {},
          statusCounts: {},
          loyalty: { pointsEarned: 0, pointsRedeemed: 0, redemptionRate: 0 },
          uniqueCustomers: 0,
          itemsSold: 0,
        }
      }
    },
    [
      `extended-stats-${warehouseId ?? "all"}-${preset}-${getCustomRangeCacheKey(customDateRange)}`,
    ],
    {
      revalidate: 60,
      tags: ["pos-sales", `warehouse-${warehouseId ?? "all"}`],
    }
  )()
}

// Get warehouses for filter dropdown
export async function getWarehousesForStats() {
  await requirePermission("pos:access")

  return unstable_cache(
    async () => {
      try {
        const warehouses = await db.warehouse.findMany({
          where: { isActive: true },
          select: {
            id: true,
            name: true,
            city: true,
          },
          orderBy: { name: "asc" },
        })

        return warehouses
      } catch (error) {
        console.error("Error fetching warehouses for stats:", error)
        return []
      }
    },
    ["warehouses-for-stats"],
    {
      revalidate: 300,
      tags: ["warehouses"],
    }
  )()
}
