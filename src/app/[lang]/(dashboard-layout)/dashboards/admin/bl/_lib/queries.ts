import "server-only"

import { requirePermission } from "@/lib/authorize"
import { getDeliveryNotePdfUrls } from "@/lib/ozone-api"
import { db } from "@/lib/prisma"

export type BLWithParcels = Awaited<
  ReturnType<typeof getBLList>
>["data"][number]

interface GetBLListInput {
  page?: number
  pageSize?: number
  search?: string
  sortBy?: string
  sortOrder?: "asc" | "desc"
  dateFrom?: Date
  dateTo?: Date
}

/**
 * Get list of all BLs with their parcels
 * Groups delivery orders by deliveryNoteRef
 */
export async function getBLList(input: GetBLListInput = {}) {
  await requirePermission("bl:view")

  const {
    page = 1,
    pageSize = 20,
    search,
    sortBy = "createdAt",
    sortOrder = "desc",
    dateFrom,
    dateTo,
  } = input

  // Get all delivery orders that have a BL reference
  const deliveryOrders = await db.deliveryOrder.findMany({
    where: {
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
      // Self-generated BL PDFs (when company.blMode = SELF_GENERATED)
      blPdfUrl: true,
      labelPdfUrl: true,
      labelA4PdfUrl: true,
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
    // Use self-generated PDF URLs if stored on the first parcel,
    // otherwise fall back to Ozone API-generated URLs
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
 * Get count of NEW_PARCEL orders without a BL (only COMPANY_API companies)
 */
export async function getNewParcelCount(): Promise<number> {
  await requirePermission("bl:view")

  const count = await db.deliveryOrder.count({
    where: {
      currentInternalStatus: "NEW_PARCEL",
      deliveryNoteRef: null,
      company: {
        blMode: { not: "SELF_GENERATED" },
      },
    },
  })
  return count
}

/**
 * Get NEW_PARCEL orders without a BL (for selection) — only COMPANY_API companies
 */
export async function getNewParcelsForBL() {
  await requirePermission("bl:view")

  const parcels = await db.deliveryOrder.findMany({
    where: {
      currentInternalStatus: "NEW_PARCEL",
      deliveryNoteRef: null,
      company: {
        blMode: { not: "SELF_GENERATED" },
      },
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

export type NewParcelForBL = Awaited<
  ReturnType<typeof getNewParcelsForBL>
>[number]
