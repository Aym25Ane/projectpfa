"use server"

import { UTApi } from "uploadthing/server"

import type {
  InternalBLData,
  InternalParcelData,
  WarehouseInfo,
} from "@/lib/internal-delivery-pdf"
import type { InternalDeliveryStatus } from "@prisma/client"

import {
  generateInternalBLPdf,
  generateInternalLabelsA4Pdf,
  generateInternalLabelsPdf,
} from "@/lib/internal-delivery-pdf"
import { db } from "@/lib/prisma"

const utapi = new UTApi()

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

export interface InternalBLResult {
  deliveryNoteRef: string
  pdfUrls: {
    standard: string
    labelsA4: string
    labels10x10: string
  }
  count: number
}

interface CreateInternalDeliveryBLInput {
  internalDeliveryIds: string[]
  changedById: string
  changedByType?: "ADMIN" | "SYSTEM"
  historyNotes?: string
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
        await new Promise((resolve) => setTimeout(resolve, delayMs * attempt))
        continue
      }

      return result as UploadResult
    } catch (error) {
      lastError = error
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

async function generateInternalBLReference(warehouseId: number): Promise<string> {
  const today = new Date()
  const dateStr = today.toISOString().slice(0, 10).replace(/-/g, "")
  const todayStart = new Date(today)
  todayStart.setHours(0, 0, 0, 0)

  const count = await db.internalDelivery.count({
    where: {
      warehouseId,
      deliveryNoteRef: { not: null },
      updatedAt: { gte: todayStart },
    },
  })

  const seq = String(count + 1).padStart(4, "0")
  return `BL-INT-${warehouseId}-${dateStr}-${seq}`
}

function buildHistoryNote(
  historyNotes: string | undefined,
  deliveryNoteRef: string
) {
  return historyNotes?.trim()
    ? `${historyNotes.trim()} - BL created: ${deliveryNoteRef}`
    : `BL created: ${deliveryNoteRef}`
}

export async function createInternalDeliveryBL(
  input: CreateInternalDeliveryBLInput
): Promise<InternalBLResult> {
  if (input.internalDeliveryIds.length === 0) {
    throw new Error("No internal deliveries selected")
  }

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
    throw new Error("No internal deliveries found")
  }

  const nonNewParcel = internalDeliveries.filter(
    (delivery) => delivery.status !== "NEW_PARCEL"
  )
  if (nonNewParcel.length > 0) {
    throw new Error(
      `${nonNewParcel.length} delivery(ies) are not in NEW_PARCEL status. Only NEW_PARCEL deliveries can be added to a BL.`
    )
  }

  const warehouseIds = new Set(internalDeliveries.map((delivery) => delivery.warehouseId))
  if (warehouseIds.size > 1) {
    throw new Error(
      "Selected deliveries belong to different warehouses. Please select deliveries from the same warehouse."
    )
  }

  const hasExistingBL = internalDeliveries.filter(
    (delivery) => delivery.deliveryNoteRef
  )
  if (hasExistingBL.length > 0) {
    throw new Error(
      `${hasExistingBL.length} delivery(ies) already have a Bon de Livraison assigned`
    )
  }

  const warehouse = internalDeliveries[0]!.warehouse
  const deliveryNoteRef = await generateInternalBLReference(warehouse.id)

  const warehouseInfo: WarehouseInfo = {
    id: warehouse.id,
    name: warehouse.name,
    city: warehouse.city,
    address: warehouse.address,
  }

  const parcels: InternalParcelData[] = internalDeliveries.map((delivery) => {
    const articles = delivery.order.orderItems
      .map((item) => {
        const productName =
          item.productVariantAssignment?.product?.name || "Article"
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
  })

  const blData: InternalBLData = {
    blReference: deliveryNoteRef,
    date: new Date(),
    warehouse: warehouseInfo,
    client: {
      name: warehouse.name,
      phone: "0600000000",
    },
    parcels,
    totalCodAmount: parcels.reduce((sum, parcel) => sum + parcel.codAmount, 0),
  }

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

  const [blUpload, labelsUpload, labelsA4Upload] = await Promise.all([
    uploadWithRetry(
      new File([new Blob([blPdfBuffer], { type: "application/pdf" })], `${deliveryNoteRef}-bl.pdf`, {
        type: "application/pdf",
      })
    ),
    uploadWithRetry(
      new File(
        [new Blob([labelsPdfBuffer], { type: "application/pdf" })],
        `${deliveryNoteRef}-labels-10x10.pdf`,
        {
          type: "application/pdf",
        }
      )
    ),
    uploadWithRetry(
      new File(
        [new Blob([labelsA4PdfBuffer], { type: "application/pdf" })],
        `${deliveryNoteRef}-labels-a4.pdf`,
        {
          type: "application/pdf",
        }
      )
    ),
  ])

  if (
    !blUpload.data?.ufsUrl ||
    !labelsUpload.data?.ufsUrl ||
    !labelsA4Upload.data?.ufsUrl
  ) {
    throw new Error("Failed to upload one or more PDF files")
  }

  const pdfUrls = {
    standard: blUpload.data.ufsUrl,
    labels10x10: labelsUpload.data.ufsUrl,
    labelsA4: labelsA4Upload.data.ufsUrl,
  }

  const historyNote = buildHistoryNote(input.historyNotes, deliveryNoteRef)
  const status: InternalDeliveryStatus = "WAITING_PICKUP"

  await db.$transaction(async (tx) => {
    await tx.internalDelivery.updateMany({
      where: {
        id: { in: input.internalDeliveryIds },
      },
      data: {
        deliveryNoteRef,
        status,
        blPdfUrl: pdfUrls.standard,
        labelPdfUrl: pdfUrls.labels10x10,
        labelA4PdfUrl: pdfUrls.labelsA4,
      },
    })

    for (const delivery of internalDeliveries) {
      await tx.internalDeliveryStatusHistory.create({
        data: {
          internalDeliveryId: delivery.id,
          previousStatus: "NEW_PARCEL",
          newStatus: status,
          changedById: input.changedById,
          changedByType: input.changedByType ?? "ADMIN",
          notes: historyNote,
        },
      })
    }
  })

  return {
    deliveryNoteRef,
    pdfUrls,
    count: internalDeliveries.length,
  }
}
