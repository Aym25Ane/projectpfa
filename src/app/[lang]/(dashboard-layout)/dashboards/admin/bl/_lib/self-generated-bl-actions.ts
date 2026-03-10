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
// RETRY HELPER (shared pattern with internal-bl-actions.ts)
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

      if (result.data?.ufsUrl) {
        return result as UploadResult
      }

      if (result.error?.code === "UPLOAD_FAILED" && attempt < maxRetries) {
        console.warn(
          `[Upload] Attempt ${attempt} failed for ${file.name}, retrying in ${delayMs}ms...`
        )
        await new Promise((resolve) => setTimeout(resolve, delayMs * attempt))
        continue
      }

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

export interface SelfGeneratedBLResult {
  deliveryNoteRef: string
  pdfUrls: {
    standard: string
    labelsA4: string
    labels10x10: string
  }
  count: number
}

// ============================================================================
// BL REFERENCE GENERATION
// ============================================================================

/**
 * Generate unique BL reference for self-generated external delivery BLs.
 * Format: BL-{companyCode}-{warehouseId}-{date}-{seq}
 */
async function generateSelfGeneratedBLReference(
  companyCode: string,
  warehouseId: number,
  tx: Parameters<Parameters<typeof db.$transaction>[0]>[0]
): Promise<string> {
  const today = new Date()
  const dateStr = today.toISOString().slice(0, 10).replace(/-/g, "")

  const todayStart = new Date(today)
  todayStart.setHours(0, 0, 0, 0)

  // Count today's self-generated BLs for this warehouse+company
  const count = await tx.deliveryOrder.count({
    where: {
      warehouseId,
      deliveryNoteRef: { startsWith: `BL-${companyCode}-` },
      updatedAt: { gte: todayStart },
    },
  })

  const seq = String(count + 1).padStart(4, "0")
  return `BL-${companyCode}-${warehouseId}-${dateStr}-${seq}`
}

// ============================================================================
// SELF-GENERATED BL FOR EXTERNAL DELIVERY ORDERS
// ============================================================================

/**
 * Create a self-generated Bon de Livraison (BL) for external delivery orders
 * whose company doesn't have a BL API (blMode = SELF_GENERATED).
 *
 * Uses the same PDF generator as internal deliveries but stores results
 * on DeliveryOrder records instead of InternalDelivery.
 *
 * All selected delivery orders must:
 * 1. Be in NEW_PARCEL status
 * 2. Belong to the same warehouse
 * 3. Belong to a company with blMode = SELF_GENERATED
 * 4. Not already have a BL reference
 */
export async function createSelfGeneratedBLForDeliveryOrders(input: {
  deliveryOrderIds: string[]
}): Promise<ActionResponse<SelfGeneratedBLResult>> {
  await requirePermission("bl:manage")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    if (input.deliveryOrderIds.length === 0) {
      return { success: false, error: "No delivery orders selected" }
    }

    // Fetch delivery orders with all required data
    const deliveryOrders = await db.deliveryOrder.findMany({
      where: {
        id: { in: input.deliveryOrderIds },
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
        company: true,
      },
    })

    if (deliveryOrders.length === 0) {
      return { success: false, error: "No delivery orders found" }
    }

    // Validate all orders are NEW_PARCEL status
    const nonNewParcel = deliveryOrders.filter(
      (d) => d.currentInternalStatus !== "NEW_PARCEL"
    )
    if (nonNewParcel.length > 0) {
      return {
        success: false,
        error: `${nonNewParcel.length} order(s) are not in NEW_PARCEL status. Only NEW_PARCEL orders can be added to a BL.`,
      }
    }

    // Validate all orders belong to the same warehouse
    const warehouses = new Set(deliveryOrders.map((d) => d.warehouseId))
    if (warehouses.size > 1) {
      return {
        success: false,
        error:
          "Selected orders belong to different warehouses. Please select orders from the same warehouse.",
      }
    }

    // Validate all orders belong to the same company
    const companies = new Set(deliveryOrders.map((d) => d.companyId))
    if (companies.size > 1) {
      return {
        success: false,
        error:
          "Selected orders belong to different delivery companies. Please select orders from the same company.",
      }
    }

    // Validate company uses SELF_GENERATED BL mode
    const company = deliveryOrders[0]!.company
    if (company.blMode !== "SELF_GENERATED") {
      return {
        success: false,
        error: `Delivery company "${company.name}" does not use self-generated BL mode. Use the standard BL creation for API-based companies.`,
      }
    }

    // Validate no order already has a BL
    const hasExistingBL = deliveryOrders.filter((d) => d.deliveryNoteRef)
    if (hasExistingBL.length > 0) {
      return {
        success: false,
        error: `${hasExistingBL.length} order(s) already have a Bon de Livraison assigned`,
      }
    }

    const warehouse = deliveryOrders[0]!.warehouse

    // Phase 1: Generate BL reference and update statuses in a fast transaction
    const deliveryNoteRef = await db.$transaction(async (tx) => {
      const ref = await generateSelfGeneratedBLReference(
        company.code,
        warehouse.id,
        tx
      )

      // Update all delivery orders with BL reference and status
      await tx.deliveryOrder.updateMany({
        where: {
          id: { in: input.deliveryOrderIds },
        },
        data: {
          deliveryNoteRef: ref,
          currentInternalStatus: "WAITING_PICKUP",
        },
      })

      // Create status history for each delivery order
      await tx.deliveryStatusHistory.createMany({
        data: input.deliveryOrderIds.map((deliveryOrderId) => ({
          deliveryOrderId,
          previousInternalStatus: "NEW_PARCEL" as const,
          newInternalStatus: "WAITING_PICKUP" as const,
          source: "SYSTEM" as const,
          notes: `Self-generated BL created: ${ref}`,
          changedById: session.user.id,
        })),
      })

      return ref
    })

    // Phase 2: Generate PDFs and upload outside the transaction (slow I/O)
    const warehouseInfo: WarehouseInfo = {
      id: warehouse.id,
      name: warehouse.name,
      city: warehouse.city,
      address: warehouse.address,
    }

    const parcels: InternalParcelData[] = deliveryOrders.map(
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
          deliveryNumber:
            delivery.trackingNumber || delivery.order.orderNumber,
          recipientName: delivery.recipientName,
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
        name: company.name,
        phone: "0600000000",
      },
      parcels,
      totalCodAmount: parcels.reduce((sum, p) => sum + p.codAmount, 0),
    }

    // Generate PDFs
    console.log(
      "[Self-Gen BL] Generating PDFs for",
      parcels.length,
      "parcels via",
      company.name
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

    // Upload PDFs to Uploadthing
    console.log("[Self-Gen BL] Uploading PDFs to Uploadthing")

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
      console.error("[Self-Gen BL] Upload failed:", {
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

    console.log("[Self-Gen BL] PDFs uploaded:", pdfUrls)

    // Phase 3: Update delivery orders with PDF URLs
    await db.deliveryOrder.updateMany({
      where: {
        id: { in: input.deliveryOrderIds },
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
      count: deliveryOrders.length,
    }

    // Revalidate paths
    revalidatePath("/[lang]/dashboards/admin/bl")
    revalidatePath("/[lang]/dashboards/admin/delivery")
    revalidatePath("/[lang]/dashboards/warehouse/bl")
    revalidateTag("delivery-orders")
    revalidateTag("bl-list")

    console.log(
      "[Self-Gen BL] Successfully created BL:",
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
    console.error("[Self-Gen BL] Error creating delivery note:", error)
    return {
      success: false,
      error: getErrorMessage(error),
    }
  }
}

// ============================================================================
// QUERIES
// ============================================================================

/**
 * Get count of NEW_PARCEL external delivery orders without a BL
 * from companies that use SELF_GENERATED BL mode
 */
export async function getSelfGenNewParcelCount(
  warehouseId?: number
): Promise<number> {
  await requirePermission("bl:view")

  const count = await db.deliveryOrder.count({
    where: {
      currentInternalStatus: "NEW_PARCEL",
      deliveryNoteRef: null,
      company: {
        blMode: "SELF_GENERATED",
      },
      ...(warehouseId ? { warehouseId } : {}),
    },
  })
  return count
}

/**
 * Get NEW_PARCEL external delivery orders without a BL
 * from companies that use SELF_GENERATED BL mode (for selection)
 */
export async function getSelfGenNewParcelsForBL(warehouseId?: number) {
  await requirePermission("bl:view")

  const parcels = await db.deliveryOrder.findMany({
    where: {
      currentInternalStatus: "NEW_PARCEL",
      deliveryNoteRef: null,
      company: {
        blMode: "SELF_GENERATED",
      },
      ...(warehouseId ? { warehouseId } : {}),
    },
    select: {
      id: true,
      trackingNumber: true,
      recipientName: true,
      recipientPhone: true,
      recipientCity: true,
      recipientAddress: true,
      codAmount: true,
      deliveryFeeAmount: true,
      warehouseId: true,
      createdAt: true,
      company: {
        select: {
          id: true,
          name: true,
          code: true,
          blMode: true,
        },
      },
      warehouse: {
        select: {
          id: true,
          name: true,
          city: true,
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

export type SelfGenNewParcelForBL = Awaited<
  ReturnType<typeof getSelfGenNewParcelsForBL>
>[number]
