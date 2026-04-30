"use server"

import { revalidateTag } from "next/cache"
import { z } from "zod"

import { executeTransfer } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/stock/transfer/_lib/actions"
import { requirePermission } from "@/lib/authorize"
import {
  buildPurchaseBatchTransferPayload,
  isPurchaseBatchTransferred,
} from "@/lib/purchase-transfer"
import { db } from "@/lib/prisma"

const transferPurchaseBatchSchema = z.object({
  batchId: z.number().positive(),
  warehouseId: z.number().positive(),
  notes: z.string().trim().max(1000).optional(),
  lines: z
    .array(
      z.object({
        purchaseId: z.number().positive(),
        quantity: z.number().int().positive(),
      })
    )
    .min(1),
})

export async function transferPurchaseBatchStock(input: {
  batchId: number
  warehouseId: number
  notes?: string
  lines: Array<{
    purchaseId: number
    quantity: number
  }>
}) {
  await requirePermission("stock:transfer")

  try {
    const parsed = transferPurchaseBatchSchema.safeParse(input)
    if (!parsed.success) {
      return {
        success: false as const,
        error: "Invalid transfer request",
      }
    }

    const { batchId, warehouseId, notes, lines } = parsed.data

    const [warehouse, batch] = await Promise.all([
      db.warehouse.findFirst({
        where: {
          id: warehouseId,
          isActive: true,
          isSystem: false,
        },
        select: {
          id: true,
          name: true,
          city: true,
        },
      }),
      db.purchaseBatch.findUnique({
        where: {
          id: batchId,
        },
        include: {
          purchases: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  code: true,
                },
              },
              stockMovements: {
                where: {
                  type: "TRANSFER",
                },
                select: {
                  id: true,
                  quantity: true,
                  createdAt: true,
                  toWarehouse: {
                    select: {
                      id: true,
                      name: true,
                      city: true,
                    },
                  },
                },
              },
              productVariantAssignment: {
                select: {
                  id: true,
                },
              },
            },
          },
        },
      }),
    ])

    if (!warehouse) {
      return {
        success: false as const,
        error: "Warehouse not found or inactive",
      }
    }

    if (!batch || batch.purchases.length === 0) {
      return {
        success: false as const,
        error: "Purchase batch not found",
      }
    }

    if (isPurchaseBatchTransferred(batch)) {
      return {
        success: false as const,
        error: "This purchase batch has already been transferred",
      }
    }

    let payload
    try {
      payload = buildPurchaseBatchTransferPayload(batch, lines)
    } catch (error) {
      return {
        success: false as const,
        error: error instanceof Error ? error.message : "Invalid purchase batch",
      }
    }

    if (payload.items.length === 0 || payload.purchaseLinks.length === 0) {
      return {
        success: false as const,
        error: "Select at least one purchase line quantity to transfer",
      }
    }

    const result = await executeTransfer({
      warehouseId,
      notes,
      items: payload.items,
      purchaseLinks: payload.purchaseLinks,
    })

    if (!result.success) {
      return result
    }

    revalidateTag("purchase-batches")
    revalidateTag(`purchase-batch-${batchId}`)

    return {
      success: true as const,
      transferId: result.transferId,
      message:
        result.message || `Transferred purchase batch #${batchId} to ${warehouse.name}`,
    }
  } catch (error) {
    console.error("Error transferring purchase batch stock:", error)
    return {
      success: false as const,
      error: "Failed to transfer purchase batch stock",
    }
  }
}
