"use server"

import { revalidatePath, revalidateTag } from "next/cache"
import { auth } from "@/auth"

import { requirePermission } from "@/lib/authorize"
import { getErrorMessage } from "@/lib/handle-error"
import type { InternalBLResult } from "@/lib/internal-delivery-bl"

import { createInternalDeliveryBL } from "@/lib/internal-delivery-bl"
import { db } from "@/lib/prisma"

// ============================================================================
// TYPES
// ============================================================================

type ActionResponse<T = unknown> =
  | { success: true; data: T }
  | { success: false; error: string }

/**
 * Create a Bon de Livraison (BL) for internal deliveries
 *
 * This groups selected internal deliveries into a BL for batch processing.
 * All selected deliveries must:
 * 1. Be in NEW_PARCEL status
 * 2. Belong to the same warehouse
 * 3. Not already have a BL reference
 */
export async function createInternalDeliveryNoteBL(input: {
  internalDeliveryIds: string[]
}): Promise<ActionResponse<InternalBLResult>> {
  await requirePermission("bl:manage")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    if (input.internalDeliveryIds.length === 0) {
      return { success: false, error: "No internal deliveries selected" }
    }
    const result = await createInternalDeliveryBL({
      internalDeliveryIds: input.internalDeliveryIds,
      changedById: session.user.id,
      changedByType: "ADMIN",
    })

    // Revalidate paths
    revalidatePath("/[lang]/dashboards/admin/bl")
    revalidatePath("/[lang]/dashboards/admin/delivery")
    revalidatePath("/[lang]/dashboards/warehouse/bl")
    revalidateTag("internal-deliveries")
    revalidateTag("bl-list")

    return {
      success: true,
      data: result,
    }
  } catch (error) {
    console.error("[Internal BL] Error creating delivery note:", error)
    return {
      success: false,
      error: getErrorMessage(error),
    }
  }
}

interface GetInternalBLListInput {
  page?: number
  pageSize?: number
  search?: string
  sortBy?: string
  sortOrder?: "asc" | "desc"
  dateFrom?: Date
  dateTo?: Date
  warehouseId?: number
}

/**
 * Get list of all internal BLs with their parcels
 * Groups internal deliveries by deliveryNoteRef
 */
export async function getInternalBLList(input: GetInternalBLListInput = {}) {
  await requirePermission("bl:view")

  const {
    page = 1,
    pageSize = 20,
    search,
    sortBy = "createdAt",
    sortOrder = "desc",
    dateFrom,
    dateTo,
    warehouseId,
  } = input

  // Get all internal deliveries that have a BL reference
  const internalDeliveries = await db.internalDelivery.findMany({
    where: {
      deliveryNoteRef: { not: null },
      ...(warehouseId ? { warehouseId } : {}),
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
 * Get count of NEW_PARCEL internal deliveries without a BL
 */
export async function getNewInternalParcelCount(
  warehouseId?: number
): Promise<number> {
  await requirePermission("bl:view")

  const count = await db.internalDelivery.count({
    where: {
      status: "NEW_PARCEL",
      deliveryNoteRef: null,
      ...(warehouseId ? { warehouseId } : {}),
    },
  })
  return count
}

/**
 * Get NEW_PARCEL internal deliveries without a BL (for selection)
 */
export async function getNewInternalParcelsForBL(warehouseId?: number) {
  await requirePermission("bl:view")

  const parcels = await db.internalDelivery.findMany({
    where: {
      status: "NEW_PARCEL",
      deliveryNoteRef: null,
      ...(warehouseId ? { warehouseId } : {}),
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

export type NewInternalParcelForBL = Awaited<
  ReturnType<typeof getNewInternalParcelsForBL>
>[number]
