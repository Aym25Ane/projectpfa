import "server-only"

import { getDeliveryNotePdfUrls } from "@/lib/ozone-api"
import { db } from "@/lib/prisma"

export type WarehouseBLWithParcels = Awaited<
  ReturnType<typeof getBLListForWarehouse>
>["data"][number]

interface GetBLListForWarehouseInput {
  warehouseId: number
  page?: number
  pageSize?: number
  search?: string
  sortBy?: string
  sortOrder?: "asc" | "desc"
  dateFrom?: Date
  dateTo?: Date
}

/**
 * Get list of BLs with their parcels - scoped to a specific warehouse
 * Groups delivery orders by deliveryNoteRef
 */
export async function getBLListForWarehouse(input: GetBLListForWarehouseInput) {
  const {
    warehouseId,
    page = 1,
    pageSize = 20,
    search,
    sortBy = "createdAt",
    sortOrder = "desc",
    dateFrom,
    dateTo,
  } = input

  // Get all delivery orders that have a BL reference for this warehouse
  const deliveryOrders = await db.deliveryOrder.findMany({
    where: {
      warehouseId,
      deliveryNoteRef: { not: null },
      ...(search
        ? {
            OR: [
              { deliveryNoteRef: { contains: search, mode: "insensitive" } },
              { trackingNumber: { contains: search, mode: "insensitive" } },
              { recipientName: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
      ...(dateFrom || dateTo
        ? {
            updatedAt: {
              ...(dateFrom ? { gte: dateFrom } : {}),
              ...(dateTo ? { lte: dateTo } : {}),
            },
          }
        : {}),
    },
    select: {
      id: true,
      deliveryNoteRef: true,
      trackingNumber: true,
      recipientName: true,
      recipientCity: true,
      codAmount: true,
      currentInternalStatus: true,
      createdAt: true,
      updatedAt: true,
      company: {
        select: {
          id: true,
          name: true,
          code: true,
        },
      },
      order: {
        select: {
          id: true,
          orderNumber: true,
        },
      },
    },
    orderBy: { [sortBy]: sortOrder },
  })

  // Group by deliveryNoteRef
  const blMap = new Map<
    string,
    {
      ref: string
      parcels: typeof deliveryOrders
      company: (typeof deliveryOrders)[0]["company"]
      createdAt: Date
      totalCodAmount: number
    }
  >()

  for (const order of deliveryOrders) {
    const ref = order.deliveryNoteRef!
    if (!blMap.has(ref)) {
      blMap.set(ref, {
        ref,
        parcels: [],
        company: order.company,
        createdAt: order.createdAt,
        totalCodAmount: 0,
      })
    }
    const bl = blMap.get(ref)!
    bl.parcels.push(order)
    bl.totalCodAmount += order.codAmount || 0
    // Use earliest created date as BL creation date
    if (order.createdAt < bl.createdAt) {
      bl.createdAt = order.createdAt
    }
  }

  // Convert to array and add PDF URLs
  const blList = Array.from(blMap.values()).map((bl) => ({
    ...bl,
    pdfUrls: getDeliveryNotePdfUrls(bl.ref),
    parcelCount: bl.parcels.length,
  }))

  // Sort by date
  blList.sort((a, b) => {
    const aVal = a[sortBy as keyof typeof a] as Date
    const bVal = b[sortBy as keyof typeof b] as Date
    return sortOrder === "desc"
      ? bVal.getTime() - aVal.getTime()
      : aVal.getTime() - bVal.getTime()
  })

  // Paginate
  const total = blList.length
  const start = (page - 1) * pageSize
  const data = blList.slice(start, start + pageSize)

  return {
    data,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  }
}

/**
 * Get count of NEW_PARCEL orders without a BL - scoped to warehouse
 */
export async function getNewParcelCountForWarehouse(
  warehouseId: number
): Promise<number> {
  const count = await db.deliveryOrder.count({
    where: {
      warehouseId,
      currentInternalStatus: "NEW_PARCEL",
      deliveryNoteRef: null,
    },
  })
  return count
}

/**
 * Get NEW_PARCEL orders without a BL (for selection) - scoped to warehouse
 */
export async function getNewParcelsForBLByWarehouse(warehouseId: number) {
  const parcels = await db.deliveryOrder.findMany({
    where: {
      warehouseId,
      currentInternalStatus: "NEW_PARCEL",
      deliveryNoteRef: null,
    },
    select: {
      id: true,
      trackingNumber: true,
      recipientName: true,
      recipientPhone: true,
      recipientCity: true,
      codAmount: true,
      deliveryFeeAmount: true,
      createdAt: true,
      company: {
        select: {
          id: true,
          name: true,
          code: true,
        },
      },
      order: {
        select: {
          id: true,
          orderNumber: true,
          totalPrice: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  })

  return parcels
}

export type WarehouseNewParcelForBL = Awaited<
  ReturnType<typeof getNewParcelsForBLByWarehouse>
>[number]
