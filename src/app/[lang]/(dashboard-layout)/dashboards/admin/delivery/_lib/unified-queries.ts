import "server-only"

import type { InternalDeliveryStatus } from "@prisma/client"

import { db } from "@/lib/prisma"

/**
 * Unified delivery type - combines both internal and external deliveries
 * into a single normalized structure for display
 */
export type UnifiedDelivery = {
  // Identifier
  id: string
  type: "INTERNAL" | "EXTERNAL"

  // Core delivery info
  deliveryNumber: string
  orderId: number
  orderNumber: string
  warehouseId: number
  warehouseName: string
  warehouseCity: string | null

  // Status (unified)
  status: InternalDeliveryStatus
  statusHistory: number

  // Customer info
  recipientName: string
  recipientPhone: string
  recipientCity: string
  recipientAddress: string

  // Financial
  codAmount: number | null
  deliveryFeeAmount: number | null

  // Seller info
  sellerId: string
  sellerName: string
  storeName: string | null

  // Personnel (internal only)
  personnelId: string | null
  personnelName: string | null
  personnelImage: string | null

  // External delivery specific
  companyId: number | null
  companyName: string | null
  companyCode: string | null
  trackingNumber: string | null

  // Timestamps
  createdAt: Date
  updatedAt: Date
}

export interface GetUnifiedDeliveriesInput {
  warehouseIds?: number[]
  companyIds?: number[]
  sellerId?: string
  type?: "INTERNAL" | "EXTERNAL"
  status?: InternalDeliveryStatus[]
  personnelId?: string
  search?: string
  page?: number
  pageSize?: number
  sortBy?: string
  sortOrder?: "asc" | "desc"
  createdAt?: [string?, string?]
  excludeRestocked?: boolean // Exclude returns that have already been restocked
}

/**
 * Get unified delivery list combining internal and external deliveries
 */
export async function getUnifiedDeliveries(
  input: GetUnifiedDeliveriesInput = {}
) {
  const {
    warehouseIds,
    companyIds,
    sellerId,
    type,
    status,
    personnelId,
    search,
    page = 1,
    pageSize = 20,
    sortBy = "createdAt",
    sortOrder = "desc",
    createdAt,
    excludeRestocked,
  } = input

  // Date range filter logic (like product page)
  let createdAtFilter: any = undefined
  if (createdAt && (createdAt[0] || createdAt[1])) {
    createdAtFilter = {}
    if (createdAt[0]) {
      const startDate = new Date(parseInt(createdAt[0]!))
      if (!isNaN(startDate.getTime())) {
        startDate.setHours(0, 0, 0, 0)
        createdAtFilter.gte = startDate
      }
    }
    if (createdAt[1]) {
      const endDate = new Date(parseInt(createdAt[1]!))
      if (!isNaN(endDate.getTime())) {
        endDate.setHours(23, 59, 59, 999)
        createdAtFilter.lte = endDate
      }
    }
    if (Object.keys(createdAtFilter).length === 0) {
      createdAtFilter = undefined
    }
  }

  // Build parallel queries for both types
  const internalWhere = {
    ...(warehouseIds?.length && { warehouseId: { in: warehouseIds } }),
    ...(sellerId && { order: { sellerId } }),
    ...(status?.length && { status: { in: status } }),
    ...(personnelId && { deliveryPersonnelId: personnelId }),
    ...(createdAtFilter && { createdAt: createdAtFilter }),
    ...(excludeRestocked && { stockRestored: false }),
    ...(search
      ? {
          OR: [
            {
              deliveryNumber: {
                contains: search,
                mode: "insensitive" as const,
              },
            },
            {
              recipientCity: { contains: search, mode: "insensitive" as const },
            },
            {
              order: {
                orderNumber: { contains: search, mode: "insensitive" as const },
              },
            },
            {
              order: {
                customer: {
                  name: { contains: search, mode: "insensitive" as const },
                },
              },
            },
          ],
        }
      : {}),
  }

  const externalWhere = {
    ...(warehouseIds?.length && { warehouseId: { in: warehouseIds } }),
    ...(sellerId && { order: { sellerId } }),
    ...(companyIds?.length && { companyId: { in: companyIds } }),
    ...(status?.length && { currentInternalStatus: { in: status } }),
    ...(createdAtFilter && { createdAt: createdAtFilter }),
    ...(excludeRestocked && { stockRestored: false }),
    ...(search
      ? {
          OR: [
            {
              trackingNumber: {
                contains: search,
                mode: "insensitive" as const,
              },
            },
            {
              recipientName: { contains: search, mode: "insensitive" as const },
            },
            { recipientPhone: { contains: search } },
            {
              order: {
                orderNumber: { contains: search, mode: "insensitive" as const },
              },
            },
          ],
        }
      : {}),
  }

  // Determine which queries to run based on type filter
  // Don't query internal if filtering by company (internal deliveries have no company)
  // Don't query external if filtering by personnel (external deliveries have no personnel)
  const shouldQueryInternal =
    (!type || type === "INTERNAL") && !companyIds?.length
  const shouldQueryExternal = (!type || type === "EXTERNAL") && !personnelId

  // Run queries in parallel
  const [internalResults, externalResults] = await Promise.all([
    shouldQueryInternal
      ? db.internalDelivery.findMany({
          where: internalWhere,
          include: {
            order: {
              include: {
                customer: { select: { id: true, name: true, phone: true } },
                seller: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    storeName: true,
                  },
                },
              },
            },
            warehouse: { select: { id: true, name: true, city: true } },
            deliveryPersonnel: {
              include: {
                user: {
                  select: { firstName: true, lastName: true, image: true },
                },
              },
            },
            _count: { select: { statusHistory: true, requests: true } },
          },
          orderBy: { [sortBy]: sortOrder },
        })
      : Promise.resolve([]),
    shouldQueryExternal
      ? db.deliveryOrder.findMany({
          where: externalWhere,
          include: {
            order: {
              include: {
                customer: { select: { id: true, name: true, phone: true } },
                seller: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    storeName: true,
                  },
                },
              },
            },
            warehouse: { select: { id: true, name: true, city: true } },
            company: { select: { id: true, name: true, code: true } },
            _count: { select: { statusHistory: true } },
          },
          orderBy: { [sortBy]: sortOrder },
        })
      : Promise.resolve([]),
  ])

  // Normalize to unified format
  const normalizedInternal: UnifiedDelivery[] = internalResults.map((d) => ({
    id: d.id,
    type: "INTERNAL" as const,
    deliveryNumber: d.deliveryNumber,
    orderId: d.orderId,
    orderNumber: d.order.orderNumber,
    warehouseId: d.warehouseId,
    warehouseName: d.warehouse.name,
    warehouseCity: d.warehouse.city,
    status: d.status,
    statusHistory: d._count.statusHistory,
    recipientName: d.order.customer?.name || "Unknown",
    recipientPhone: d.recipientPhone,
    recipientCity: d.recipientCity,
    recipientAddress: d.recipientAddress,
    codAmount: d.codAmount ? Number(d.codAmount) : null,
    deliveryFeeAmount: d.deliveryFeeAmount ? Number(d.deliveryFeeAmount) : null,
    sellerId: d.order.seller.id,
    sellerName: `${d.order.seller.firstName} ${d.order.seller.lastName}`,
    storeName: d.order.seller.storeName,
    personnelId: d.deliveryPersonnelId,
    personnelName: d.deliveryPersonnel
      ? `${d.deliveryPersonnel.user.firstName} ${d.deliveryPersonnel.user.lastName}`
      : null,
    personnelImage: d.deliveryPersonnel?.user.image || null,
    companyId: null,
    companyName: null,
    companyCode: null,
    trackingNumber: null,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
  }))

  const normalizedExternal: UnifiedDelivery[] = externalResults.map((d) => ({
    id: d.id,
    type: "EXTERNAL" as const,
    deliveryNumber: d.trackingNumber || `EXT-${d.id.slice(0, 8)}`,
    orderId: d.orderId,
    orderNumber: d.order.orderNumber,
    warehouseId: d.warehouseId,
    warehouseName: d.warehouse.name,
    warehouseCity: d.warehouse.city,
    status: d.currentInternalStatus,
    statusHistory: d._count.statusHistory,
    recipientName: d.recipientName,
    recipientPhone: d.recipientPhone,
    recipientCity: d.recipientCity,
    recipientAddress: d.recipientAddress,
    codAmount: d.codAmount ? Number(d.codAmount) : null,
    deliveryFeeAmount: d.deliveryFeeAmount ? Number(d.deliveryFeeAmount) : null,
    sellerId: d.order.seller.id,
    sellerName: `${d.order.seller.firstName} ${d.order.seller.lastName}`,
    storeName: d.order.seller.storeName,
    personnelId: null,
    personnelName: null,
    personnelImage: null,
    companyId: d.companyId,
    companyName: d.company.name,
    companyCode: d.company.code,
    trackingNumber: d.trackingNumber,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
  }))

  // Combine and sort
  const combined = [...normalizedInternal, ...normalizedExternal]
  combined.sort((a, b) => {
    const aVal = a[sortBy as keyof UnifiedDelivery]
    const bVal = b[sortBy as keyof UnifiedDelivery]

    if (aVal instanceof Date && bVal instanceof Date) {
      return sortOrder === "desc"
        ? bVal.getTime() - aVal.getTime()
        : aVal.getTime() - bVal.getTime()
    }
    if (typeof aVal === "string" && typeof bVal === "string") {
      return sortOrder === "desc"
        ? bVal.localeCompare(aVal)
        : aVal.localeCompare(bVal)
    }
    return 0
  })

  // Paginate
  const total = combined.length
  const paginatedData = combined.slice((page - 1) * pageSize, page * pageSize)

  return {
    data: paginatedData,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  }
}

/**
 * Get unified delivery stats (combined counts)
 */
export async function getUnifiedDeliveryStats(
  warehouseId?: number,
  sellerId?: string
) {
  const where = {
    ...(warehouseId ? { warehouseId } : {}),
    ...(sellerId ? { order: { sellerId } } : {}),
  }

  const [internalCounts, externalCounts] = await Promise.all([
    db.internalDelivery.groupBy({
      by: ["status"],
      where: Object.keys(where).length > 0 ? where : undefined,
      _count: true,
    }),
    db.deliveryOrder.groupBy({
      by: ["currentInternalStatus"],
      where: Object.keys(where).length > 0 ? where : undefined,
      _count: true,
    }),
  ])

  // Combine counts by status
  const statusMap = new Map<InternalDeliveryStatus, number>()

  for (const item of internalCounts) {
    statusMap.set(item.status, (statusMap.get(item.status) || 0) + item._count)
  }

  for (const item of externalCounts) {
    statusMap.set(
      item.currentInternalStatus,
      (statusMap.get(item.currentInternalStatus) || 0) + item._count
    )
  }

  return Object.fromEntries(statusMap)
}

/**
 * Get delivery type counts for filtering
 */
export async function getDeliveryTypeCounts(
  warehouseId?: number,
  sellerId?: string
) {
  const where = {
    ...(warehouseId ? { warehouseId } : {}),
    ...(sellerId ? { order: { sellerId } } : {}),
  }

  const [internalCount, externalCount] = await Promise.all([
    db.internalDelivery.count({
      where: Object.keys(where).length > 0 ? where : undefined,
    }),
    db.deliveryOrder.count({
      where: Object.keys(where).length > 0 ? where : undefined,
    }),
  ])

  return {
    internal: internalCount,
    external: externalCount,
    total: internalCount + externalCount,
  }
}
