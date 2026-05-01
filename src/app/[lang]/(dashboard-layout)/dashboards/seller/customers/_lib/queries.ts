"use server"

import { Prisma } from "@prisma/client"
import { auth } from "@/auth"

import type {
  SellerCustomerDetail,
  SellerCustomersMetrics,
  SellerCustomersResult,
  SellerCustomersSearch,
} from "./types"

import { requirePermission } from "@/lib/authorize"
import { getEffectiveSellerId } from "@/lib/data-scope"
import { db } from "@/lib/prisma"

type CustomerListRow = {
  customerId: number
  name: string | null
  phone: string
  isBlacklisted: boolean
  blacklistReason: string | null
  firstOrderAt: Date
  lastOrderAt: Date
  lastDestinationCityName: string | null
  lastOrderNumber: string
  lastOrderStatus: string
  totalOrders: number
  completedOrders: number
  returnedOrders: number
  cancelledOrders: number
  totalRevenue: number
  averageOrderValue: number
}

type MetricsRow = SellerCustomersMetrics

async function getCurrentSellerId() {
  const session = await auth()

  if (!session?.user?.id) {
    throw new Error("Unauthorized")
  }

  return getEffectiveSellerId(session.user.id)
}

function getBaseCustomerWhere(
  sellerId: string,
  input?: Pick<
    SellerCustomersSearch,
    "search" | "segment" | "activity"
  >
) {
  const filters: Prisma.Sql[] = [
    Prisma.sql`EXISTS (
      SELECT 1
      FROM "Order" seller_order
      WHERE seller_order."customerId" = c.id
        AND seller_order."sellerId" = ${sellerId}
    )`,
  ]

  if (input?.search) {
    const searchPattern = `%${input.search}%`
    filters.push(
      Prisma.sql`(
        c.phone ILIKE ${searchPattern}
        OR COALESCE(c.name, '') ILIKE ${searchPattern}
      )`
    )
  }

  if (input?.segment === "blacklisted") {
    filters.push(Prisma.sql`c."isBlacklisted" = true`)
  }

  if (input?.segment === "repeat") {
    filters.push(
      Prisma.sql`(
        SELECT COUNT(*)
        FROM "Order" repeat_order
        WHERE repeat_order."customerId" = c.id
          AND repeat_order."sellerId" = ${sellerId}
      ) >= 2`
    )
  }

  if (input?.segment === "new") {
    filters.push(
      Prisma.sql`(
        SELECT COUNT(*)
        FROM "Order" first_order
        WHERE first_order."customerId" = c.id
          AND first_order."sellerId" = ${sellerId}
      ) = 1`
    )
  }

  if (input?.segment === "inactive") {
    const inactiveSince = new Date()
    inactiveSince.setDate(inactiveSince.getDate() - 90)

    filters.push(
      Prisma.sql`NOT EXISTS (
        SELECT 1
        FROM "Order" inactive_order
        WHERE inactive_order."customerId" = c.id
          AND inactive_order."sellerId" = ${sellerId}
          AND inactive_order."createdAt" >= ${inactiveSince}
      )`
    )
  }

  if (input?.segment === "at-risk") {
    filters.push(
      Prisma.sql`EXISTS (
        SELECT 1
        FROM "Order" risk_order
        WHERE risk_order."customerId" = c.id
          AND risk_order."sellerId" = ${sellerId}
          AND risk_order.status IN ('RETURNED', 'CANCELLED')
      )`
    )
  }

  if (input?.activity === "30d") {
    const since30Days = new Date()
    since30Days.setDate(since30Days.getDate() - 30)

    filters.push(
      Prisma.sql`EXISTS (
        SELECT 1
        FROM "Order" activity_30
        WHERE activity_30."customerId" = c.id
          AND activity_30."sellerId" = ${sellerId}
          AND activity_30."createdAt" >= ${since30Days}
      )`
    )
  }

  if (input?.activity === "90d") {
    const since90Days = new Date()
    since90Days.setDate(since90Days.getDate() - 90)

    filters.push(
      Prisma.sql`EXISTS (
        SELECT 1
        FROM "Order" activity_90
        WHERE activity_90."customerId" = c.id
          AND activity_90."sellerId" = ${sellerId}
          AND activity_90."createdAt" >= ${since90Days}
      )`
    )
  }

  if (input?.activity === "over90d") {
    const since90Days = new Date()
    since90Days.setDate(since90Days.getDate() - 90)

    filters.push(
      Prisma.sql`NOT EXISTS (
        SELECT 1
        FROM "Order" dormant_order
        WHERE dormant_order."customerId" = c.id
          AND dormant_order."sellerId" = ${sellerId}
          AND dormant_order."createdAt" >= ${since90Days}
      )`
    )
  }

  return filters
}

function getOrdering(sort: SellerCustomersSearch["sort"]) {
  switch (sort) {
    case "revenue":
      return Prisma.sql`aggregates."totalRevenue" DESC, aggregates."lastOrderAt" DESC, customer_base.id DESC`
    case "orders":
      return Prisma.sql`aggregates."totalOrders" DESC, aggregates."lastOrderAt" DESC, customer_base.id DESC`
    case "name":
      return Prisma.sql`LOWER(COALESCE(customer_base.name, customer_base.phone)) ASC, customer_base.id DESC`
    case "recent":
    default:
      return Prisma.sql`aggregates."lastOrderAt" DESC, customer_base.id DESC`
  }
}

export async function getSellerCustomers(
  input: SellerCustomersSearch
): Promise<SellerCustomersResult> {
  await requirePermission("seller:customers:view")
  const sellerId = await getCurrentSellerId()
  const offset = (input.page - 1) * input.perPage
  const baseWhere = getBaseCustomerWhere(sellerId, input)
  const orderBy = getOrdering(input.sort)

  const baseCte = Prisma.sql`
    WITH customer_base AS (
      SELECT
        c.id,
        c.name,
        c.phone,
        c."isBlacklisted",
        c."blacklistReason"
      FROM "Customer" c
      WHERE ${Prisma.join(baseWhere, " AND ")}
    ),
    aggregates AS (
      SELECT
        o."customerId",
        COUNT(*)::int AS "totalOrders",
        COUNT(*) FILTER (WHERE o.status = 'COMPLETED')::int AS "completedOrders",
        COUNT(*) FILTER (WHERE o.status = 'RETURNED')::int AS "returnedOrders",
        COUNT(*) FILTER (WHERE o.status = 'CANCELLED')::int AS "cancelledOrders",
        COALESCE(SUM(o."totalPrice"), 0)::double precision AS "totalRevenue",
        COALESCE(AVG(o."totalPrice"), 0)::double precision AS "averageOrderValue",
        MIN(o."createdAt") AS "firstOrderAt",
        MAX(o."createdAt") AS "lastOrderAt"
      FROM "Order" o
      INNER JOIN customer_base ON customer_base.id = o."customerId"
      WHERE o."sellerId" = ${sellerId}
      GROUP BY o."customerId"
    ),
    latest_orders AS (
      SELECT DISTINCT ON (o."customerId")
        o."customerId",
        o."orderNumber" AS "lastOrderNumber",
        o.status AS "lastOrderStatus",
        o."destinationCityName" AS "lastDestinationCityName",
        o."createdAt" AS "lastOrderAt"
      FROM "Order" o
      INNER JOIN customer_base ON customer_base.id = o."customerId"
      WHERE o."sellerId" = ${sellerId}
      ORDER BY o."customerId", o."createdAt" DESC, o.id DESC
    )
  `

  const [rows, totalRows] = await Promise.all([
    db.$queryRaw<CustomerListRow[]>(Prisma.sql`
      ${baseCte}
      SELECT
        customer_base.id AS "customerId",
        customer_base.name,
        customer_base.phone,
        customer_base."isBlacklisted" AS "isBlacklisted",
        customer_base."blacklistReason" AS "blacklistReason",
        aggregates."firstOrderAt",
        aggregates."lastOrderAt",
        latest_orders."lastDestinationCityName",
        latest_orders."lastOrderNumber",
        latest_orders."lastOrderStatus",
        aggregates."totalOrders",
        aggregates."completedOrders",
        aggregates."returnedOrders",
        aggregates."cancelledOrders",
        aggregates."totalRevenue",
        aggregates."averageOrderValue"
      FROM customer_base
      INNER JOIN aggregates ON aggregates."customerId" = customer_base.id
      INNER JOIN latest_orders ON latest_orders."customerId" = customer_base.id
      ORDER BY ${orderBy}
      LIMIT ${input.perPage}
      OFFSET ${offset}
    `),
    db.$queryRaw<Array<{ totalCount: number }>>(Prisma.sql`
      ${baseCte}
      SELECT COUNT(*)::int AS "totalCount"
      FROM customer_base
    `),
  ])

  const totalCount = totalRows[0]?.totalCount ?? 0

  return {
    data: rows.map((row) => ({
      ...row,
      lastOrderStatus: row.lastOrderStatus as SellerCustomerDetail["lastOrderStatus"],
    })),
    totalCount,
    pageCount: Math.max(1, Math.ceil(totalCount / input.perPage)),
  }
}

export async function getSellerCustomerMetrics(): Promise<SellerCustomersMetrics> {
  await requirePermission("seller:customers:view")
  const sellerId = await getCurrentSellerId()
  const since30Days = new Date()
  since30Days.setDate(since30Days.getDate() - 30)

  const rows = await db.$queryRaw<MetricsRow[]>(Prisma.sql`
    WITH customer_rollup AS (
      SELECT
        c.id,
        c."isBlacklisted",
        COUNT(o.id)::int AS "totalOrders",
        COUNT(o.id) FILTER (WHERE o.status IN ('RETURNED', 'CANCELLED'))::int AS "riskOrders",
        MAX(o."createdAt") AS "lastOrderAt"
      FROM "Customer" c
      INNER JOIN "Order" o
        ON o."customerId" = c.id
       AND o."sellerId" = ${sellerId}
      GROUP BY c.id, c."isBlacklisted"
    )
    SELECT
      COUNT(*)::int AS "totalCustomers",
      COUNT(*) FILTER (WHERE "totalOrders" >= 2)::int AS "repeatCustomers",
      COUNT(*) FILTER (WHERE "lastOrderAt" >= ${since30Days})::int AS "activeCustomers",
      COUNT(*) FILTER (WHERE "isBlacklisted" = true)::int AS "blacklistedCustomers",
      COUNT(*) FILTER (WHERE "riskOrders" > 0)::int AS "atRiskCustomers"
    FROM customer_rollup
  `)

  return (
    rows[0] ?? {
      totalCustomers: 0,
      repeatCustomers: 0,
      activeCustomers: 0,
      blacklistedCustomers: 0,
      atRiskCustomers: 0,
    }
  )
}

export async function getSellerCustomerDetail(
  customerId: number
): Promise<SellerCustomerDetail | null> {
  await requirePermission("seller:customers:view")
  const sellerId = await getCurrentSellerId()

  const customerRows = await db.$queryRaw<CustomerListRow[]>(Prisma.sql`
    WITH customer_base AS (
      SELECT
        c.id,
        c.name,
        c.phone,
        c."isBlacklisted",
        c."blacklistReason"
      FROM "Customer" c
      WHERE c.id = ${customerId}
        AND EXISTS (
          SELECT 1
          FROM "Order" o
          WHERE o."customerId" = c.id
            AND o."sellerId" = ${sellerId}
        )
    ),
    aggregates AS (
      SELECT
        o."customerId",
        COUNT(*)::int AS "totalOrders",
        COUNT(*) FILTER (WHERE o.status = 'COMPLETED')::int AS "completedOrders",
        COUNT(*) FILTER (WHERE o.status = 'RETURNED')::int AS "returnedOrders",
        COUNT(*) FILTER (WHERE o.status = 'CANCELLED')::int AS "cancelledOrders",
        COALESCE(SUM(o."totalPrice"), 0)::double precision AS "totalRevenue",
        COALESCE(AVG(o."totalPrice"), 0)::double precision AS "averageOrderValue",
        MIN(o."createdAt") AS "firstOrderAt",
        MAX(o."createdAt") AS "lastOrderAt"
      FROM "Order" o
      INNER JOIN customer_base ON customer_base.id = o."customerId"
      WHERE o."sellerId" = ${sellerId}
      GROUP BY o."customerId"
    ),
    latest_orders AS (
      SELECT DISTINCT ON (o."customerId")
        o."customerId",
        o."orderNumber" AS "lastOrderNumber",
        o.status AS "lastOrderStatus",
        o."destinationCityName" AS "lastDestinationCityName",
        o."createdAt" AS "lastOrderAt"
      FROM "Order" o
      INNER JOIN customer_base ON customer_base.id = o."customerId"
      WHERE o."sellerId" = ${sellerId}
      ORDER BY o."customerId", o."createdAt" DESC, o.id DESC
    )
    SELECT
      customer_base.id AS "customerId",
      customer_base.name,
      customer_base.phone,
      customer_base."isBlacklisted" AS "isBlacklisted",
      customer_base."blacklistReason" AS "blacklistReason",
      aggregates."firstOrderAt",
      aggregates."lastOrderAt",
      latest_orders."lastDestinationCityName",
      latest_orders."lastOrderNumber",
      latest_orders."lastOrderStatus",
      aggregates."totalOrders",
      aggregates."completedOrders",
      aggregates."returnedOrders",
      aggregates."cancelledOrders",
      aggregates."totalRevenue",
      aggregates."averageOrderValue"
    FROM customer_base
    INNER JOIN aggregates ON aggregates."customerId" = customer_base.id
    INNER JOIN latest_orders ON latest_orders."customerId" = customer_base.id
  `)

  const baseCustomer = customerRows[0]

  if (!baseCustomer) {
    return null
  }

  const [recentOrders, productItems] = await Promise.all([
    db.order.findMany({
      where: {
        sellerId,
        customerId,
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 6,
      select: {
        id: true,
        orderNumber: true,
        status: true,
        totalPrice: true,
        deliveryFeeAmount: true,
        destinationCityName: true,
        createdAt: true,
      },
    }),
    db.orderItem.findMany({
      where: {
        order: {
          sellerId,
          customerId,
        },
      },
      orderBy: {
        order: {
          createdAt: "desc",
        },
      },
      take: 120,
      select: {
        quantity: true,
        totalPrice: true,
        orderId: true,
        productVariantAssignmentId: true,
        productVariantAssignment: {
          select: {
            id: true,
            product: {
              select: {
                name: true,
              },
            },
            productVariant: {
              select: {
                name: true,
              },
            },
          },
        },
      },
    }),
  ])

  const topProductsMap = new Map<
    number,
    {
      assignmentId: number
      productName: string
      variantName: string
      quantity: number
      revenue: number
      orderIds: Set<number>
    }
  >()

  for (const item of productItems) {
    const existing = topProductsMap.get(item.productVariantAssignmentId)

    if (existing) {
      existing.quantity += item.quantity
      existing.revenue += item.totalPrice
      existing.orderIds.add(item.orderId)
      continue
    }

    topProductsMap.set(item.productVariantAssignmentId, {
      assignmentId: item.productVariantAssignmentId,
      productName: item.productVariantAssignment.product.name,
      variantName: item.productVariantAssignment.productVariant.name,
      quantity: item.quantity,
      revenue: item.totalPrice,
      orderIds: new Set([item.orderId]),
    })
  }

  const topProducts = Array.from(topProductsMap.values())
    .map((item) => ({
      assignmentId: item.assignmentId,
      productName: item.productName,
      variantName: item.variantName,
      quantity: item.quantity,
      revenue: item.revenue,
      orderCount: item.orderIds.size,
    }))
    .sort((a, b) => {
      if (b.quantity !== a.quantity) {
        return b.quantity - a.quantity
      }

      return b.revenue - a.revenue
    })
    .slice(0, 5)

  return {
    ...baseCustomer,
    lastOrderStatus: baseCustomer.lastOrderStatus as SellerCustomerDetail["lastOrderStatus"],
    recentOrders,
    topProducts,
  }
}
