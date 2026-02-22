"use server"

import { auth } from "@/auth"

import type {
  OrderWithDetails,
  PerformanceData,
  QuickActionItem,
  SellerStats,
  StockAlert,
} from "../types"

import { requirePermission } from "@/lib/authorize"
import { getEffectiveSellerId } from "@/lib/data-scope"
import { db } from "@/lib/prisma"

// Get current authenticated seller (or parent seller for team members)
async function getCurrentSeller() {
  const session = await auth()
  if (!session?.user?.id) {
    throw new Error("Unauthorized")
  }
  // Use effective seller ID - returns parent seller for team members
  return await getEffectiveSellerId(session.user.id)
}

// Get comprehensive seller statistics
export async function getSellerStats(): Promise<SellerStats> {
  await requirePermission("dashboard:seller:access")

  try {
    const sellerId = await getCurrentSeller()

    // Get date ranges
    const now = new Date()
    const todayStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    )
    const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)

    // Parallel queries for better performance
    const [
      totalOrders,
      pendingOrders,
      confirmedOrders,
      todaySales,
      weekSales,
      monthSales,
      totalRevenue,
    ] = await Promise.all([
      // Total orders by seller
      db.order.count({
        where: { sellerId },
      }),

      // Not confirmed orders
      db.order.count({
        where: {
          sellerId,
          status: "NOT_CONFIRMED",
        },
      }),

      // Confirmed orders
      db.order.count({
        where: {
          sellerId,
          status: "CONFIRMED",
        },
      }),

      // Today's sales
      db.order.aggregate({
        where: {
          sellerId,
          createdAt: { gte: todayStart },
        },
        _sum: { totalPrice: true },
        _count: true,
      }),

      // This week's sales
      db.order.aggregate({
        where: {
          sellerId,
          createdAt: { gte: weekStart },
        },
        _sum: { totalPrice: true },
      }),

      // This month's sales
      db.order.aggregate({
        where: {
          sellerId,
          createdAt: { gte: monthStart },
        },
        _sum: { totalPrice: true },
      }),

      // Total revenue (confirmed orders only)
      db.order.aggregate({
        where: {
          sellerId,
          status: "CONFIRMED",
        },
        _sum: { totalPrice: true },
      }),
    ])

    return {
      totalSales: confirmedOrders,
      totalRevenue: totalRevenue._sum?.totalPrice || 0,
      totalOrders,
      totalCommissions: 0, // Commission system removed
      pendingOrders,
      completedOrders: confirmedOrders,
      todaySales: todaySales._sum?.totalPrice || 0,
      thisWeekSales: weekSales._sum?.totalPrice || 0,
      thisMonthSales: monthSales._sum?.totalPrice || 0,
      availableProducts: 0, // Will implement later
      lowStockProducts: 0,
      outOfStockProducts: 0,
    }
  } catch (error) {
    console.error("Error fetching seller stats:", error)
    // Return default values if there's an error
    return {
      totalSales: 0,
      totalRevenue: 0,
      totalOrders: 0,
      totalCommissions: 0,
      pendingOrders: 0,
      completedOrders: 0,
      todaySales: 0,
      thisWeekSales: 0,
      thisMonthSales: 0,
      availableProducts: 0,
      lowStockProducts: 0,
      outOfStockProducts: 0,
    }
  }
}

// Get recent orders for the seller
export async function getRecentOrders(): Promise<OrderWithDetails[]> {
  await requirePermission("dashboard:seller:access")

  try {
    const sellerId = await getCurrentSeller()

    const orders = await db.order.findMany({
      where: { sellerId },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: {
        orderItems: {
          include: {
            productVariantAssignment: {
              include: {
                product: true,
              },
            },
          },
        },
        customer: {
          select: {
            name: true,
            phone: true,
          },
        },
      },
    })

    return orders.map((order) => ({
      ...order,
      items: order.orderItems.map((item) => ({
        id: item.id,
        quantity: item.quantity,
        priceAtTime: item.price,
        productVariantAssignment: item.productVariantAssignment,
      })),
      customer: {
        ...order.customer,
        city: "N/A", // Customer city not in current schema
      },
    })) as OrderWithDetails[]
  } catch (error) {
    console.error("Error fetching recent orders:", error)
    return []
  }
}

// Get stock alerts for products available to seller
export async function getStockAlerts(): Promise<StockAlert[]> {
  await requirePermission("dashboard:seller:access")

  try {
    // For now, return empty array until we implement complex product/stock queries
    // This can be implemented later when the product variants are properly set up
    return []
  } catch (error) {
    console.error("Error fetching stock alerts:", error)
    return []
  }
}

// Get performance data for charts
export async function getPerformanceData(): Promise<PerformanceData[]> {
  await requirePermission("dashboard:seller:access")

  try {
    const sellerId = await getCurrentSeller()

    const last30Days = new Date()
    last30Days.setDate(last30Days.getDate() - 30)

    const orders = await db.order.findMany({
      where: {
        sellerId,
        createdAt: { gte: last30Days },
        status: "CONFIRMED",
      },
      select: {
        totalPrice: true,
        createdAt: true,
      },
    })

    // Group by date
    const dataByDate = new Map<string, PerformanceData>()

    orders.forEach((order) => {
      const dateKey = order.createdAt.toISOString().split("T")[0]

      if (!dataByDate.has(dateKey)) {
        dataByDate.set(dateKey, {
          period: dateKey,
          sales: 0,
          revenue: 0,
          orders: 0,
          date: new Date(dateKey),
        })
      }

      const data = dataByDate.get(dateKey)!
      data.sales += 1
      data.revenue += order.totalPrice
      data.orders += 1
    })

    return Array.from(dataByDate.values()).sort(
      (a, b) => a.date.getTime() - b.date.getTime()
    )
  } catch (error) {
    console.error("Error fetching performance data:", error)
    return []
  }
}

// Get quick actions available to seller
export async function getQuickActions(): Promise<QuickActionItem[]> {
  await requirePermission("dashboard:seller:access")

  try {
    const sellerId = await getCurrentSeller()

    const pendingOrdersCount = await db.order.count({
      where: { sellerId, status: "NOT_CONFIRMED" },
    })

    return [
      {
        id: "create-order",
        title: "Create New Order",
        description: "Add a new customer order",
        icon: "Plus",
        href: "/dashboards/seller/orders/new",
        color: "blue",
      },
      {
        id: "view-orders",
        title: "View Orders",
        description: "Manage your orders",
        icon: "ShoppingBasket",
        href: "/dashboards/seller/orders",
        color: "green",
        count: pendingOrdersCount > 0 ? pendingOrdersCount : undefined,
      },
      {
        id: "stock-overview",
        title: "Stock Overview",
        description: "Check product availability",
        icon: "Warehouse",
        href: "/dashboards/seller/inventory",
        color: "orange",
      },
      {
        id: "support",
        title: "Support Tickets",
        description: "Get help from admin",
        icon: "LifeBuoy",
        href: "/dashboards/seller/support",
        color: "purple",
      },
    ]
  } catch (error) {
    console.error("Error fetching quick actions:", error)
    return []
  }
}

// Get assigned inbound WhatsApp number/session key for current seller
export async function getAssignedWhatsAppInboundKey(): Promise<string | null> {
  await requirePermission("dashboard:seller:access")

  try {
    const sellerId = await getCurrentSeller()

    const config = await db.whatsAppConfig.findFirst({
      orderBy: { createdAt: "desc" },
      select: {
        inboundAllowedSellers: true,
      },
    })

    const rawMap = config?.inboundAllowedSellers

    if (!rawMap || typeof rawMap !== "object" || Array.isArray(rawMap)) {
      return null
    }

    const inboundMap = rawMap as Record<string, string[]>

    for (const [inboundKey, sellerIds] of Object.entries(inboundMap)) {
      if (sellerIds?.includes(sellerId)) {
        return inboundKey
      }
    }

    return null
  } catch (error) {
    console.error("Error fetching assigned WhatsApp inbound key:", error)
    return null
  }
}
