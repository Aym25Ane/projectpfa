"use server"

import { revalidatePath, revalidateTag } from "next/cache"
import { auth } from "@/auth"
import { UTApi } from "uploadthing/server"

import type {
  InternalBLData,
  InternalParcelData,
  WarehouseInfo,
} from "@/lib/internal-delivery-pdf"

import { requirePermission } from "@/lib/authorize"
import { getErrorMessage } from "@/lib/handle-error"
import {
  generateInternalBLPdf,
  generateInternalLabelsA4Pdf,
  generateInternalLabelsPdf,
} from "@/lib/internal-delivery-pdf"
import { db } from "@/lib/prisma"

const utapi = new UTApi()

// ============================================================================
// RETRY HELPER FOR TRANSIENT NETWORK ERRORS
// ============================================================================

interface UploadResult {
  data: {
    key: string
    url: string
    appUrl: string
    ufsUrl: string
    name: string
    size: number
    type: string
  } | null
  error: {
    code: string
    message: string
    data?: unknown
  } | null
}

async function uploadWithRetry(
  file: File,
  maxRetries = 3,
  delayMs = 1000
): Promise<UploadResult> {
  let lastError: unknown

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const result = await utapi.uploadFiles(file)

      // If upload succeeded, return immediately
      if (result.data?.ufsUrl) {
        return result as UploadResult
      }

      // If it's a transient error, retry
      if (result.error?.code === "UPLOAD_FAILED" && attempt < maxRetries) {
        console.warn(
          `[Upload] Attempt ${attempt} failed for ${file.name}, retrying in ${delayMs}ms...`
        )
        await new Promise((resolve) => setTimeout(resolve, delayMs * attempt))
        continue
      }

      // Non-transient error or last attempt, return the result
      return result as UploadResult
    } catch (error) {
      lastError = error
      console.warn(
        `[Upload] Attempt ${attempt} threw error for ${file.name}:`,
        error
      )

      if (attempt < maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, delayMs * attempt))
      }
    }
  }

  // All retries failed, return error result
  return {
    data: null,
    error: {
      code: "UPLOAD_FAILED",
      message: `Upload failed after ${maxRetries} attempts: ${lastError}`,
      data: undefined,
    },
  }
}

// ============================================================================
// TYPES
// ============================================================================

type ActionResponse<T = unknown> =
  | { success: true; data: T }
  | { success: false; error: string }

export interface InternalBLResult {
  deliveryNoteRef: string
  pdfUrls: {
    standard: string
    labelsA4: string
    labels10x10: string
  }
  count: number
}

// ============================================================================
// INTERNAL BL GENERATION
// ============================================================================

/**
 * Generate unique BL reference for internal deliveries
 */
async function generateInternalBLReference(
  warehouseId: number,
  tx: Parameters<Parameters<typeof db.$transaction>[0]>[0]
): Promise<string> {
  const today = new Date()
  const dateStr = today.toISOString().slice(0, 10).replace(/-/g, "")

  // Count today's BLs for this warehouse
  const todayStart = new Date(today)
  todayStart.setHours(0, 0, 0, 0)

  const count = await tx.internalDelivery.count({
    where: {
      warehouseId,
      deliveryNoteRef: { not: null },
      updatedAt: { gte: todayStart },
    },
  })

  const seq = String(count + 1).padStart(4, "0")
  return `BL-INT-${warehouseId}-${dateStr}-${seq}`
}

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

    // Fetch internal deliveries with all required data
    const internalDeliveries = await db.internalDelivery.findMany({
      where: {
        id: { in: input.internalDeliveryIds },
      },
      include: {
        order: {
          include: {
            customer: true,
            seller: true,
            orderItems: {
              include: {
                productVariantAssignment: {
                  include: {
                    product: true,
                    productVariant: true,
                  },
                },
              },
            },
          },
        },
        warehouse: true,
      },
    })

    if (internalDeliveries.length === 0) {
      return { success: false, error: "No internal deliveries found" }
    }

    // Validate all deliveries are NEW_PARCEL status
    const nonNewParcel = internalDeliveries.filter(
      (d) => d.status !== "NEW_PARCEL"
    )
    if (nonNewParcel.length > 0) {
      return {
        success: false,
        error: `${nonNewParcel.length} delivery(ies) are not in NEW_PARCEL status. Only NEW_PARCEL deliveries can be added to a BL.`,
      }
    }

    // Validate all deliveries belong to the same warehouse
    const warehouses = new Set(internalDeliveries.map((d) => d.warehouseId))
    if (warehouses.size > 1) {
      return {
        success: false,
        error:
          "Selected deliveries belong to different warehouses. Please select deliveries from the same warehouse.",
      }
    }

    // Validate no delivery already has a BL
    const hasExistingBL = internalDeliveries.filter((d) => d.deliveryNoteRef)
    if (hasExistingBL.length > 0) {
      return {
        success: false,
        error: `${hasExistingBL.length} delivery(ies) already have a Bon de Livraison assigned`,
      }
    }

    const warehouse = internalDeliveries[0]!.warehouse

    // Phase 1: Generate BL reference and update statuses in a fast transaction
    const deliveryNoteRef = await db.$transaction(async (tx) => {
      const ref = await generateInternalBLReference(
        warehouse.id,
        tx
      )

      // Update all internal deliveries with BL reference and status
      await tx.internalDelivery.updateMany({
        where: {
          id: { in: input.internalDeliveryIds },
        },
        data: {
          deliveryNoteRef: ref,
          status: "WAITING_PICKUP",
        },
      })

      // Create status history for each delivery
      for (const delivery of internalDeliveries) {
        await tx.internalDeliveryStatusHistory.create({
          data: {
            internalDeliveryId: delivery.id,
            previousStatus: "NEW_PARCEL",
            newStatus: "WAITING_PICKUP",
            changedById: session.user.id,
            changedByType: "ADMIN",
            notes: `BL created: ${ref}`,
          },
        })
      }

      return ref
    })

    // Phase 2: Generate PDFs and upload outside the transaction (slow I/O)
    const warehouseInfo: WarehouseInfo = {
      id: warehouse.id,
      name: warehouse.name,
      city: warehouse.city,
      address: warehouse.address,
    }

    const parcels: InternalParcelData[] = internalDeliveries.map(
      (delivery) => {
        const articles = delivery.order.orderItems
          .map((item) => {
            const productName = item.productVariantAssignment?.product?.name || "Article"
            const variantName = item.productVariantAssignment?.productVariant?.name
            return variantName
              ? `${productName} (${item.quantity} / ${variantName})`
              : `${productName} (${item.quantity})`
          })
          .join(", ")

        return {
          deliveryNumber: delivery.deliveryNumber,
          recipientName: delivery.order.customer?.name || "Client",
          recipientPhone: delivery.recipientPhone,
          recipientCity: delivery.recipientCity,
          recipientAddress: delivery.recipientAddress,
          codAmount: delivery.codAmount || 0,
          orderNumber: delivery.order.orderNumber,
          articles,
          sellerName: delivery.order.seller
            ? `${delivery.order.seller.firstName} ${delivery.order.seller.lastName}`
            : undefined,
          sellerPhone: delivery.order.seller?.phone,
          storeName: delivery.order.seller?.storeName || undefined,
        }
      }
    )

    const blData: InternalBLData = {
      blReference: deliveryNoteRef,
      date: new Date(),
      warehouse: warehouseInfo,
      client: {
        name: warehouse.name,
        phone: "0600000000", // Warehouse phone
      },
      parcels,
      totalCodAmount: parcels.reduce((sum, p) => sum + p.codAmount, 0),
    }

    // Generate PDFs
    console.log(
      "[Internal BL] Generating PDFs for",
      parcels.length,
      "parcels"
    )

    const blPdfBuffer = generateInternalBLPdf(blData)
    const labelsPdfBuffer = generateInternalLabelsPdf(
      parcels,
      warehouseInfo,
      deliveryNoteRef
    )
    const labelsA4PdfBuffer = generateInternalLabelsA4Pdf(
      parcels,
      warehouseInfo,
      deliveryNoteRef
    )

    // Upload PDFs to Uploadthing with retry logic for transient errors
    console.log("[Internal BL] Uploading PDFs to Uploadthing")

    const blPdfBlob = new Blob([blPdfBuffer], { type: "application/pdf" })
    const labelsPdfBlob = new Blob([labelsPdfBuffer], {
      type: "application/pdf",
    })
    const labelsA4PdfBlob = new Blob([labelsA4PdfBuffer], {
      type: "application/pdf",
    })

    const [blUpload, labelsUpload, labelsA4Upload] = await Promise.all([
      uploadWithRetry(
        new File([blPdfBlob], `${deliveryNoteRef}-bl.pdf`, {
          type: "application/pdf",
        })
      ),
      uploadWithRetry(
        new File([labelsPdfBlob], `${deliveryNoteRef}-labels-10x10.pdf`, {
          type: "application/pdf",
        })
      ),
      uploadWithRetry(
        new File([labelsA4PdfBlob], `${deliveryNoteRef}-labels-a4.pdf`, {
          type: "application/pdf",
        })
      ),
    ])

    if (
      !blUpload.data?.ufsUrl ||
      !labelsUpload.data?.ufsUrl ||
      !labelsA4Upload.data?.ufsUrl
    ) {
      console.error("[Internal BL] Upload failed:", {
        blUpload,
        labelsUpload,
        labelsA4Upload,
      })
      throw new Error("Failed to upload one or more PDF files")
    }

    const pdfUrls = {
      standard: blUpload.data.ufsUrl,
      labels10x10: labelsUpload.data.ufsUrl,
      labelsA4: labelsA4Upload.data.ufsUrl,
    }

    console.log("[Internal BL] PDFs uploaded:", pdfUrls)

    // Phase 3: Update deliveries with PDF URLs
    await db.internalDelivery.updateMany({
      where: {
        id: { in: input.internalDeliveryIds },
      },
      data: {
        blPdfUrl: pdfUrls.standard,
        labelPdfUrl: pdfUrls.labels10x10,
        labelA4PdfUrl: pdfUrls.labelsA4,
      },
    })

    const result = {
      deliveryNoteRef,
      pdfUrls,
      count: internalDeliveries.length,
    }

    // Revalidate paths
    revalidatePath("/[lang]/dashboards/admin/bl")
    revalidatePath("/[lang]/dashboards/admin/delivery")
    revalidatePath("/[lang]/dashboards/warehouse/bl")
    revalidateTag("internal-deliveries")
    revalidateTag("bl-list")

    console.log(
      "[Internal BL] Successfully created BL:",
      result.deliveryNoteRef,
      "with",
      result.count,
      "parcels"
    )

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

// ============================================================================
// INTERNAL BL QUERIES
// ============================================================================

export type InternalBLWithParcels = Awaited<
  ReturnType<typeof getInternalBLList>
>["data"][number]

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
