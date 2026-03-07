import "server-only"

import { requirePermission } from "@/lib/authorize"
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
  await requirePermission("bl:view")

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
      blPdfUrl: true,
      labelA4PdfUrl: true,
      labelPdfUrl: true,
      company: {
        select: {
          id: true,
          name: true,
          code: true,
          blMode: true,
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
  const blList = Array.from(blMap.values()).map((bl) => {
    const firstParcel = bl.parcels[0]
    const hasSelfGenPdfs = firstParcel?.blPdfUrl

    return {
      ...bl,
      pdfUrls: hasSelfGenPdfs
        ? {
            standard: firstParcel.blPdfUrl!,
            labelsA4: firstParcel.labelA4PdfUrl || firstParcel.blPdfUrl!,
            labels10x10: firstParcel.labelPdfUrl || firstParcel.blPdfUrl!,
          }
        : getDeliveryNotePdfUrls(bl.ref),
      parcelCount: bl.parcels.length,
      isSelfGenerated: !!hasSelfGenPdfs,
    }
  })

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
  await requirePermission("bl:view")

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
  await requirePermission("bl:view")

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
          blMode: true,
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

// ============================================================================
// INTERNAL DELIVERY BL QUERIES (Warehouse Scoped)
// ============================================================================

export type WarehouseInternalBLWithParcels = Awaited<
  ReturnType<typeof getInternalBLListForWarehouse>
>["data"][number]

/**
 * Get list of internal BLs with their parcels - scoped to a specific warehouse
 * Groups internal deliveries by deliveryNoteRef
 */
export async function getInternalBLListForWarehouse(
  input: GetBLListForWarehouseInput
) {
  await requirePermission("bl:view")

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

  // Get all internal deliveries that have a BL reference for this warehouse
  const internalDeliveries = await db.internalDelivery.findMany({
    where: {
      warehouseId,
      deliveryNoteRef: { not: null },
      ...(search
        ? {
            OR: [
              { deliveryNoteRef: { contains: search, mode: "insensitive" } },
              { deliveryNumber: { contains: search, mode: "insensitive" } },
              { recipientCity: { contains: search, mode: "insensitive" } },
              {
                order: {
                  customer: { name: { contains: search, mode: "insensitive" } },
                },
              },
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
    include: {
      order: {
        include: {
          customer: {
            select: { name: true, phone: true },
          },
        },
      },
      warehouse: {
        select: { id: true, name: true, city: true },
      },
    },
    orderBy: { [sortBy]: sortOrder },
  })

  // Group by deliveryNoteRef
  const blMap = new Map<
    string,
    {
      ref: string
      parcels: typeof internalDeliveries
      warehouse: (typeof internalDeliveries)[0]["warehouse"]
      createdAt: Date
      totalCodAmount: number
      pdfUrls: {
        standard: string | null
        labelsA4: string | null
        labels10x10: string | null
      }
    }
  >()

  for (const delivery of internalDeliveries) {
    const ref = delivery.deliveryNoteRef!
    if (!blMap.has(ref)) {
      blMap.set(ref, {
        ref,
        parcels: [],
        warehouse: delivery.warehouse,
        createdAt: delivery.createdAt,
        totalCodAmount: 0,
        pdfUrls: {
          standard: delivery.blPdfUrl,
          labelsA4: delivery.labelA4PdfUrl,
          labels10x10: delivery.labelPdfUrl,
        },
      })
    }
    const bl = blMap.get(ref)!
    bl.parcels.push(delivery)
    bl.totalCodAmount += delivery.codAmount || 0
    if (delivery.createdAt < bl.createdAt) {
      bl.createdAt = delivery.createdAt
    }
  }

  // Convert to array
  const blList = Array.from(blMap.values()).map((bl) => ({
    ...bl,
    parcelCount: bl.parcels.length,
    isInternal: true,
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
 * Get count of NEW_PARCEL internal deliveries without a BL - scoped to warehouse
 */
export async function getNewInternalParcelCountForWarehouse(
  warehouseId: number
): Promise<number> {
  await requirePermission("bl:view")

  const count = await db.internalDelivery.count({
    where: {
      warehouseId,
      status: "NEW_PARCEL",
      deliveryNoteRef: null,
    },
  })
  return count
}

/**
 * Get NEW_PARCEL internal deliveries without a BL (for selection) - scoped to warehouse
 */
export async function getNewInternalParcelsForBLByWarehouse(
  warehouseId: number
) {
  await requirePermission("bl:view")

  const parcels = await db.internalDelivery.findMany({
    where: {
      warehouseId,
      status: "NEW_PARCEL",
      deliveryNoteRef: null,
    },
    include: {
      order: {
        include: {
          customer: {
            select: { name: true, phone: true },
          },
          orderItems: {
            include: {
              productVariantAssignment: {
                include: {
                  product: { select: { name: true } },
                },
              },
            },
          },
        },
      },
      warehouse: {
        select: { id: true, name: true, city: true },
      },
    },
    orderBy: { createdAt: "desc" },
  })

  return parcels
}

export type WarehouseNewInternalParcelForBL = Awaited<
  ReturnType<typeof getNewInternalParcelsForBLByWarehouse>
>[number]
