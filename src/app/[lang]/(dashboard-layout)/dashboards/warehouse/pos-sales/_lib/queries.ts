"use server"

import type { GetPOSSalesSchema } from "./validations"

import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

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
  warehouseId: number
) {
  return await unstable_cache(
    async () => {
      try {
        const offset = (input.page - 1) * input.per_page

        const where: any = {
          warehouseId, // Always filter by warehouse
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

          // Handle start date
          if (input.createdAt[0]) {
            const startDate = new Date(parseInt(input.createdAt[0]))

            if (!isNaN(startDate.getTime())) {
              startDate.setHours(0, 0, 0, 0)
              dateFilter.gte = startDate
            }
          }

          // Handle end date
          if (input.createdAt[1]) {
            const endDate = new Date(parseInt(input.createdAt[1]))

            if (!isNaN(endDate.getTime())) {
              endDate.setHours(23, 59, 59, 999)
              dateFilter.lte = endDate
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
            take: input.per_page,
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

        const pageCount = Math.ceil(total / input.per_page)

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
    [`pos-sales-${warehouseId}`, JSON.stringify(input)],
    {
      revalidate: 30,
      tags: ["pos-sales", `warehouse-${warehouseId}`],
    }
  )()
}

export async function getPOSSaleStatusCounts(warehouseId: number) {
  return await unstable_cache(
    async () => {
      try {
        const counts = await db.pOSSale.groupBy({
          by: ["status"],
          where: { warehouseId },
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
    [`pos-sales-status-counts-${warehouseId}`],
    {
      revalidate: 30,
      tags: ["pos-sales", `warehouse-${warehouseId}`],
    }
  )()
}

export async function getPOSSalePaymentMethodCounts(warehouseId: number) {
  return await unstable_cache(
    async () => {
      try {
        const counts = await db.pOSSale.groupBy({
          by: ["paymentMethod"],
          where: { warehouseId },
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
    [`pos-sales-payment-method-counts-${warehouseId}`],
    {
      revalidate: 30,
      tags: ["pos-sales", `warehouse-${warehouseId}`],
    }
  )()
}

// Get summary stats for dashboard
export async function getPOSSalesSummary(warehouseId: number) {
  return await unstable_cache(
    async () => {
      try {
        const today = new Date()
        today.setHours(0, 0, 0, 0)
        const tomorrow = new Date(today)
        tomorrow.setDate(tomorrow.getDate() + 1)

        const [
          totalSales,
          todaySales,
          outstandingLoans,
          totalRevenue,
          todayRevenue,
        ] = await Promise.all([
          // Total completed sales count
          db.pOSSale.count({
            where: {
              warehouseId,
              status: "COMPLETED",
            },
          }),
          // Today's sales count
          db.pOSSale.count({
            where: {
              warehouseId,
              status: "COMPLETED",
              createdAt: {
                gte: today,
                lt: tomorrow,
              },
            },
          }),
          // Outstanding loans
          db.pOSSale.aggregate({
            where: {
              warehouseId,
              paymentMethod: "LOAN",
              paidAt: null,
              status: "COMPLETED",
            },
            _sum: {
              totalAmount: true,
            },
            _count: true,
          }),
          // Total revenue (completed, non-returned)
          db.pOSSale.aggregate({
            where: {
              warehouseId,
              status: "COMPLETED",
            },
            _sum: {
              totalAmount: true,
            },
          }),
          // Today's revenue
          db.pOSSale.aggregate({
            where: {
              warehouseId,
              status: "COMPLETED",
              createdAt: {
                gte: today,
                lt: tomorrow,
              },
            },
            _sum: {
              totalAmount: true,
            },
          }),
        ])

        return {
          totalSales,
          todaySales,
          outstandingLoansCount: outstandingLoans._count,
          outstandingLoansAmount: outstandingLoans._sum.totalAmount || 0,
          totalRevenue: totalRevenue._sum.totalAmount || 0,
          todayRevenue: todayRevenue._sum.totalAmount || 0,
        }
      } catch (error) {
        console.error("Error fetching POS sales summary:", error)
        return {
          totalSales: 0,
          todaySales: 0,
          outstandingLoansCount: 0,
          outstandingLoansAmount: 0,
          totalRevenue: 0,
          todayRevenue: 0,
        }
      }
    },
    [`pos-sales-summary-${warehouseId}`],
    {
      revalidate: 60,
      tags: ["pos-sales", `warehouse-${warehouseId}`],
    }
  )()
}
