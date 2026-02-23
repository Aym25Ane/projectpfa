"use server"

import { unstable_cache } from "next/cache"

import type {
  CustomerDetailData,
  CustomerFilterCounts,
  CustomerTableContext,
  CustomerTableData,
} from "./types"
import type { GetCustomersSchema } from "./validations"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

// Utility function to convert string or array to array
function parseFilterValue(value: string | string[] | undefined): string[] {
  if (!value) return []
  if (Array.isArray(value)) return value
  return value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean)
}

// Generic function to get customers based on context
const getCustomersByContext = unstable_cache(
  async (
    input: GetCustomersSchema,
    context: CustomerTableContext,
    warehouseId?: number
  ) => {
    try {
      const offset = (input.page - 1) * input.perPage

      const where: any = {}
      const filters: any[] = []

      // Search filter (phone or name)
      if (input.search) {
        filters.push({
          OR: [
            {
              phone: {
                contains: input.search,
                mode: "insensitive" as const,
              },
            },
            {
              name: {
                contains: input.search,
                mode: "insensitive" as const,
              },
            },
          ],
        })
      }

      // Phone filter
      if (input.phone) {
        filters.push({
          phone: {
            contains: input.phone,
            mode: "insensitive" as const,
          },
        })
      }

      // Name filter
      if (input.name) {
        filters.push({
          name: {
            contains: input.name,
            mode: "insensitive" as const,
          },
        })
      }

      // Status filter (active / blacklisted)
      if (input.status) {
        const statusValues = parseFilterValue(input.status)
        if (
          statusValues.includes("blacklisted") &&
          !statusValues.includes("active")
        ) {
          filters.push({ isBlacklisted: true })
        } else if (
          statusValues.includes("active") &&
          !statusValues.includes("blacklisted")
        ) {
          filters.push({ isBlacklisted: false })
        }
        // If both or "all", no filter needed
      }

      // Loyalty card filter
      if (input.hasLoyaltyCard) {
        const loyaltyValues = parseFilterValue(input.hasLoyaltyCard)
        if (loyaltyValues.includes("yes") && !loyaltyValues.includes("no")) {
          filters.push({
            loyaltyCard: {
              isNot: null,
            },
          })
        } else if (
          loyaltyValues.includes("no") &&
          !loyaltyValues.includes("yes")
        ) {
          filters.push({
            loyaltyCard: null,
          })
        }
      }

      // Date range filter
      if (input.from) {
        filters.push({
          createdAt: {
            gte: new Date(input.from),
          },
        })
      }

      if (input.to) {
        filters.push({
          createdAt: {
            lte: new Date(input.to),
          },
        })
      }

      // For warehouse context, filter customers who have orders or POS sales at this warehouse
      if (context === "warehouse" && warehouseId) {
        filters.push({
          OR: [
            {
              orders: {
                some: {
                  fulfillmentWarehouseId: warehouseId,
                },
              },
            },
            {
              posSales: {
                some: {
                  warehouseId: warehouseId,
                },
              },
            },
          ],
        })
      }

      if (filters.length > 0) {
        where.AND = filters
      }

      // Handle sorting
      const orderBy: any[] = []
      if (input.sort) {
        const [field, direction] = input.sort.split(".")
        if (field && direction) {
          orderBy.push({ [field]: direction })
        }
      } else {
        orderBy.push({ createdAt: "desc" })
      }

      const [customers, total] = await Promise.all([
        db.customer.findMany({
          where,
          skip: offset,
          take: input.perPage,
          orderBy,
          include: {
            loyaltyCard: {
              include: {
                _count: {
                  select: {
                    transactions: true,
                  },
                },
              },
            },
            _count: {
              select: {
                orders:
                  context === "warehouse" && warehouseId
                    ? {
                        where: {
                          fulfillmentWarehouseId: warehouseId,
                        },
                      }
                    : true,
                posSales:
                  context === "warehouse" && warehouseId
                    ? {
                        where: {
                          warehouseId: warehouseId,
                        },
                      }
                    : true,
              },
            },
          },
        }),
        db.customer.count({ where }),
      ])

      // Get aggregated stats for each customer
      const customersWithStats: CustomerTableData[] = await Promise.all(
        customers.map(async (customer) => {
          const orderFilter =
            context === "warehouse" && warehouseId
              ? { customerId: customer.id, fulfillmentWarehouseId: warehouseId }
              : { customerId: customer.id }

          const posSaleFilter =
            context === "warehouse" && warehouseId
              ? { customerId: customer.id, warehouseId: warehouseId }
              : { customerId: customer.id }

          const [orderStats, posSaleStats] = await Promise.all([
            db.order.aggregate({
              where: orderFilter,
              _sum: {
                totalPrice: true,
              },
            }),
            db.pOSSale.aggregate({
              where: posSaleFilter,
              _sum: {
                totalAmount: true,
              },
            }),
          ])

          return {
            ...customer,
            stats: {
              totalOrders: customer._count.orders,
              totalPOSSales: customer._count.posSales,
              totalSpent:
                (orderStats._sum.totalPrice || 0) +
                (posSaleStats._sum.totalAmount || 0),
              loyaltyPoints: customer.loyaltyCard?.currentBalance || 0,
            },
          }
        })
      )

      const pageCount = Math.ceil(total / input.perPage)

      return {
        data: customersWithStats,
        pageCount,
        total,
      }
    } catch (error) {
      console.error("Error fetching customers:", error)
      return {
        data: [],
        pageCount: 0,
        total: 0,
      }
    }
  },
  ["customers"],
  {
    revalidate: 60,
    tags: ["customers"],
  }
)

// Public functions that use the generic function
export async function getCustomers(
  input: GetCustomersSchema,
  context: CustomerTableContext,
  warehouseId?: number
) {
  await requirePermission("customers:view")

  return getCustomersByContext(input, context, warehouseId)
}

// Get filter counts
const getCustomerFilterCountsCached = unstable_cache(
  async (
    context: CustomerTableContext,
    warehouseId?: number
  ): Promise<CustomerFilterCounts> => {
    try {
      const baseWhere: any =
        context === "warehouse" && warehouseId
          ? {
              OR: [
                {
                  orders: {
                    some: {
                      fulfillmentWarehouseId: warehouseId,
                    },
                  },
                },
                {
                  posSales: {
                    some: {
                      warehouseId: warehouseId,
                    },
                  },
                },
              ],
            }
          : {}

      const [totalCount, blacklistedCount, withLoyaltyCount] =
        await Promise.all([
          db.customer.count({ where: baseWhere }),
          db.customer.count({
            where: {
              ...baseWhere,
              isBlacklisted: true,
            },
          }),
          db.customer.count({
            where: {
              ...baseWhere,
              loyaltyCard: {
                isNot: null,
              },
            },
          }),
        ])

      return {
        totalCount,
        blacklistedCount,
        activeCount: totalCount - blacklistedCount,
        withLoyaltyCount,
        withoutLoyaltyCount: totalCount - withLoyaltyCount,
      }
    } catch (error) {
      console.error("Error fetching customer filter counts:", error)
      return {
        totalCount: 0,
        blacklistedCount: 0,
        activeCount: 0,
        withLoyaltyCount: 0,
        withoutLoyaltyCount: 0,
      }
    }
  },
  ["customer-filter-counts"],
  {
    revalidate: 60,
    tags: ["customers", "customer-filter-counts"],
  }
)

export async function getCustomerFilterCounts(
  context: CustomerTableContext,
  warehouseId?: number
) {
  await requirePermission("customers:view")
  return getCustomerFilterCountsCached(context, warehouseId)
}

// Get customer detail with all related data
export async function getCustomerDetail(
  customerId: number,
  context: CustomerTableContext,
  warehouseId?: number
): Promise<CustomerDetailData | null> {
  await requirePermission("customers:view")

  try {
    const orderFilter =
      context === "warehouse" && warehouseId
        ? { fulfillmentWarehouseId: warehouseId }
        : {}

    const posSaleFilter =
      context === "warehouse" && warehouseId ? { warehouseId: warehouseId } : {}

    const customer = await db.customer.findUnique({
      where: { id: customerId },
      include: {
        loyaltyCard: {
          include: {
            _count: {
              select: {
                transactions: true,
              },
            },
            transactions: {
              orderBy: {
                createdAt: "desc",
              },
              take: 50,
              select: {
                id: true,
                type: true,
                points: true,
                description: true,
                createdAt: true,
              },
            },
          },
        },
        _count: {
          select: {
            orders: true,
            posSales: true,
          },
        },
        orders: {
          where: orderFilter,
          orderBy: {
            createdAt: "desc",
          },
          take: 50,
          select: {
            id: true,
            orderNumber: true,
            status: true,
            totalPrice: true,
            createdAt: true,
          },
        },
        posSales: {
          where: posSaleFilter,
          orderBy: {
            createdAt: "desc",
          },
          take: 50,
          select: {
            id: true,
            saleNumber: true,
            status: true,
            totalAmount: true,
            paymentMethod: true,
            createdAt: true,
          },
        },
      },
    })

    if (!customer) return null

    // Calculate total spent
    const [orderStats, posSaleStats] = await Promise.all([
      db.order.aggregate({
        where: { customerId, ...orderFilter },
        _sum: { totalPrice: true },
      }),
      db.pOSSale.aggregate({
        where: { customerId, ...posSaleFilter },
        _sum: { totalAmount: true },
      }),
    ])

    return {
      ...customer,
      loyaltyTransactions: customer.loyaltyCard?.transactions || [],
      stats: {
        totalOrders: customer._count.orders,
        totalPOSSales: customer._count.posSales,
        totalSpent:
          (orderStats._sum.totalPrice || 0) +
          (posSaleStats._sum.totalAmount || 0),
        loyaltyPoints: customer.loyaltyCard?.currentBalance || 0,
      },
    } as CustomerDetailData
  } catch (error) {
    console.error("Error fetching customer detail:", error)
    return null
  }
}
