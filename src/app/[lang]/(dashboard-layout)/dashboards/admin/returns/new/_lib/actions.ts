"use server"

import { revalidateTag } from "next/cache"
import { getSession } from "@/lib/auth"
import { db } from "@/lib/prisma"
import { processReturnSchema, scanQRCodeForReturnSchema } from "./validations"
import { getPurchaseByQRCode, getPurchaseForReturn } from "./queries"
import type { ReturnScanResult, ReturnItem } from "../types"

// Scan QR code for return
export async function scanQRCodeForReturn(qrCode: string): Promise<ReturnScanResult> {
  try {
    const validatedData = scanQRCodeForReturnSchema.parse({ code: qrCode })
    
    const purchase = await getPurchaseByQRCode(validatedData.code)
    
    if (!purchase) {
      return {
        barcode: validatedData.code,
        success: false,
        message: "No purchase found for this QR code",
      }
    }

    // Calculate available quantity for return (purchase includes returns relation)
    const totalReturned = (purchase as any).returns.reduce((sum: number, ret: any) => sum + ret.quantity, 0)
    const availableQuantity = purchase.quantity - totalReturned

    if (availableQuantity <= 0) {
      return {
        barcode: validatedData.code,
        success: false,
        message: "This item has already been fully returned",
      }
    }

    // Create variant name
    let variantName = "No Variant"
    if (purchase.productVariantAssignment?.productVariant) {
      const variant = purchase.productVariantAssignment.productVariant
      const parts: string[] = []
      if (variant.color?.name) parts.push(variant.color.name)
      if (variant.size?.name) parts.push(variant.size.name)
      if (variant.customType?.name && variant.customValue) {
        parts.push(`${variant.customType.name}: ${variant.customValue}`)
      }
      variantName = parts.length > 0 ? parts.join(" - ") : "No Variant"
    }

    // Calculate unit price from purchase
    const unitPrice = purchase.totalPrice / purchase.quantity

    const returnItem: ReturnItem = {
      purchaseId: purchase.id,
      productId: purchase.productId,
      productVariantAssignmentId: purchase.productVariantAssignmentId,
      productName: purchase.product.name,
      variantName,
      barcode: validatedData.code,
      originalQuantity: purchase.quantity,
      returnedQuantity: totalReturned,
      availableQuantity,
      quantity: 1, // Default return quantity
      unitPrice,
      totalPrice: unitPrice,
    }

    return {
      barcode: validatedData.code,
      success: true,
      message: "Item found and ready for return",
      returnItem,
    }
  } catch (error) {
    console.error("Error scanning QR code for return:", error)
    return {
      barcode: qrCode,
      success: false,
      message: "Error processing QR code scan",
    }
  }
}

// Process return batch
export async function processReturn(data: any) {
  try {
    const session = await getSession()
    if (!session?.user?.id) {
      throw new Error("Unauthorized")
    }

    const validatedData = processReturnSchema.parse(data)

    // Validate all items and collect purchase data
    const returnItems: Array<{
      purchaseId: number
      quantity: number
      reason?: string
      unitPrice: number
      totalPrice: number
    }> = []

    for (const item of validatedData.items) {
      const purchaseDetails = await getPurchaseForReturn(item.purchaseId)
      if (!purchaseDetails) {
        throw new Error(`Purchase ${item.purchaseId} not found`)
      }

      if (purchaseDetails.returnStats.availableToReturn < item.quantity) {
        throw new Error(
          `Cannot return ${item.quantity} items from purchase ${item.purchaseId}. Only ${purchaseDetails.returnStats.availableToReturn} available.`
        )
      }

      const unitPrice = purchaseDetails.totalPrice / purchaseDetails.quantity
      returnItems.push({
        ...item,
        unitPrice,
        totalPrice: item.quantity * unitPrice,
      })
    }

    // Calculate total return amount
    const totalPrice = returnItems.reduce((sum, item) => sum + item.totalPrice, 0)

    // Create return batch and returns in a transaction
    const result = await db.$transaction(async (tx) => {
      // Create return batch
      const returnBatch = await tx.returnBatch.create({
        data: {
          adminId: session.user.id,
          totalPrice,
          notes: validatedData.notes,
        },
      })

      // Create individual returns
      const returns = await Promise.all(
        returnItems.map((item) =>
          tx.return.create({
            data: {
              batchId: returnBatch.id,
              purchaseId: item.purchaseId,
              quantity: item.quantity,
              returnPrice: item.unitPrice,
              totalPrice: item.totalPrice,
              reason: item.reason,
              status: "PENDING",
            },
          })
        )
      )

      // Update stock levels - remove returned items from stock
      for (const item of returnItems) {
        const purchase = await tx.purchase.findUnique({
          where: { id: item.purchaseId },
          include: { productVariantAssignment: true },
        })

        if (purchase?.productVariantAssignmentId) {
          // Update main stock
          await tx.mainStock.updateMany({
            where: {
              productVariantAssignmentId: purchase.productVariantAssignmentId,
            },
            data: {
              quantity: {
                decrement: item.quantity,
              },
              reservedQuantity: {
                decrement: Math.min(item.quantity, 0), // Don't go negative
              },
            },
          })

          // Create stock movement record
          await tx.stockMovement.create({
            data: {
              productVariantAssignmentId: purchase.productVariantAssignmentId,
              type: "RETURN",
              quantity: -item.quantity, // Negative for return (stock reduction)
              fromLocation: "MAIN_STOCK",
              toLocation: "MAIN_STOCK", // Conceptually removing from system
              userId: session.user.id,
              notes: `Return from batch ${returnBatch.id}: ${item.reason || "No reason provided"}`,
            },
          })
        }
      }

      return { returnBatch, returns }
    })

    // Revalidate relevant caches
    revalidateTag("return-batches")
    revalidateTag("returns")
    revalidateTag("stock")
    revalidateTag("purchases")

    // Return the batch ID for redirection (handle redirect in the component)
    return { success: true, batchId: result.returnBatch.id }
  } catch (error) {
    console.error("Error processing return:", error)
    return { 
      success: false, 
      error: error instanceof Error ? error.message : "Failed to process return" 
    }
  }
}
