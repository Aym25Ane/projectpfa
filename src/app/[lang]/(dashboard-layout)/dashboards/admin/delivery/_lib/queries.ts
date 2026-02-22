import "server-only"

import { unstable_cache } from "next/cache"

import type { InternalDeliveryStatus } from "@prisma/client"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

export type DeliveryOrderWithRelations = Awaited<
  ReturnType<typeof getDeliveryOrders>
>["data"][number]

interface GetDeliveryOrdersInput {
  warehouseId?: number
  companyId?: number
  internalStatus?: InternalDeliveryStatus[]
  search?: string
  page?: number
  pageSize?: number
  sortBy?: string
  sortOrder?: "asc" | "desc"
  dateFrom?: Date
  dateTo?: Date
}

export async function getDeliveryOrders(input: GetDeliveryOrdersInput = {}) {
  await requirePermission("delivery:view")

  const {
    warehouseId,
    companyId,
    internalStatus,
    search,
    page = 1,
    pageSize = 20,
    sortBy = "createdAt",
    sortOrder = "desc",
    dateFrom,
    dateTo,
  } = input

  const where = {
    warehouseId: warehouseId ?? undefined,
    companyId: companyId ?? undefined,
    currentInternalStatus: internalStatus?.length
      ? { in: internalStatus }
      : undefined,
    createdAt: {
      gte: dateFrom ?? undefined,
      lte: dateTo ?? undefined,
    },
    OR: search
      ? [
          {
            trackingNumber: { contains: search, mode: "insensitive" as const },
          },
          { recipientName: { contains: search, mode: "insensitive" as const } },
          { recipientPhone: { contains: search } },
          {
            order: {
              orderNumber: { contains: search, mode: "insensitive" as const },
            },
          },
        ]
      : undefined,
  }

  const [data, total] = await Promise.all([
    db.deliveryOrder.findMany({
      where,
      select: {
        id: true,
        orderId: true,
        companyId: true,
        warehouseId: true,
        trackingNumber: true,
        externalOrderId: true,
        currentInternalStatus: true,
        currentExternalStatusId: true,
        recipientName: true,
        recipientPhone: true,
        recipientAddress: true,
        recipientCity: true,
        codAmount: true,
        deliveryFeeAmount: true,
        deliveryNoteRef: true,
        createdAt: true,
        updatedAt: true,
        order: {
          include: {
            seller: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                storeName: true,
              },
            },
            customer: true,
            orderItems: {
              include: {
                productVariantAssignment: {
                  include: {
                    product: {
                      select: { id: true, name: true },
                    },
                    productVariant: {
                      select: { id: true, sku: true },
                    },
                  },
                },
              },
            },
          },
        },
        company: {
          select: {
            id: true,
            name: true,
            code: true,
            logo: true,
          },
        },
        warehouse: {
          select: {
            id: true,
            name: true,
            city: true,
          },
        },
        currentExternalStatus: {
          select: {
            id: true,
            code: true,
            name: true,
            color: true,
          },
        },
        _count: {
          select: { statusHistory: true },
        },
      },
      orderBy: { [sortBy]: sortOrder },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.deliveryOrder.count({ where }),
  ])

  return {
    data,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  }
}

export async function getDeliveryStats(warehouseId?: number) {
  await requirePermission("delivery:view")

  const counts = await db.deliveryOrder.groupBy({
    by: ["currentInternalStatus"],
    where: warehouseId ? { warehouseId } : undefined,
    _count: true,
  })

  return Object.fromEntries(
    counts.map((c) => [c.currentInternalStatus, c._count])
  )
}

export const getCachedDeliveryStats = unstable_cache(
  async (warehouseId?: number) => getDeliveryStats(warehouseId),
  ["delivery-stats"],
  { revalidate: 60, tags: ["delivery-stats"] }
)

export async function getDeliveryCompaniesForFilter() {
  await requirePermission("delivery:view")

  return db.deliveryCompany.findMany({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      code: true,
      _count: {
        select: { deliveryOrders: true },
      },
    },
    orderBy: { name: "asc" },
  })
}

export async function getWarehousesForFilter() {
  await requirePermission("delivery:view")

  return db.warehouse.findMany({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      city: true,
      _count: {
        select: { deliveryOrders: true },
      },
    },
    orderBy: { name: "asc" },
  })
}
