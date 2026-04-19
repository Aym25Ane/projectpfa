"use server"

import { revalidateTag } from "next/cache"

import type { ReturnScanResult } from "../types"

import { getSession } from "@/lib/auth"
import { requirePermission } from "@/lib/authorize"
import { getMainWarehouseId } from "@/lib/main-warehouse"
import { db } from "@/lib/prisma"

import { buildReturnItemFromVariant, getVariantStockByQRCode } from "./queries"
import { processReturnSchema, scanQRCodeForReturnSchema } from "./validations"

// Scan QR code for return
export async function scanQRCodeForReturn(
  qrCode: string
): Promise<ReturnScanResult> {
  await requirePermission("returns:create")

  try {
    const validatedData = scanQRCodeForReturnSchema.parse({ code: qrCode })

    const variant = await getVariantStockByQRCode(validatedData.code)
    if (!variant) {
      return {
        barcode: validatedData.code,
        success: false,
        message: "No stock found for this QR code",
      }
    }
    if (variant.availableQuantity <= 0) {
      return {
        barcode: validatedData.code,
        success: false,
        message: "This variant is out of stock",
      }
    }

    const returnItem = await buildReturnItemFromVariant(variant, 1)
    returnItem.barcode = validatedData.code
    returnItem.totalPrice = returnItem.unitPrice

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
  await requirePermission("returns:create")

  try {
    const session = await getSession()
    if (!session?.user?.id) {
      throw new Error("Unauthorized")
    }

    const validatedData = processReturnSchema.parse(data)
    const mainWarehouseId = await getMainWarehouseId()

    type Allocation = {
      assignmentId: number
      productId: number
      productName: string
      variantName: string
      reason?: string
      quantity: number
      averageUnitPrice: number
      totalPrice: number
      purchases: Array<{
        purchaseId: number
        quantity: number
        unitPrice: number
        totalPrice: number
      }>
    }

    const allocations: Allocation[] = []

    for (const item of validatedData.items) {
      const assignment = await db.productVariantAssignment.findUnique({
        where: { id: item.productVariantAssignmentId },
        include: {
          product: true,
          productVariant: {
            include: {
              color: true,
              size: true,
              customType: true,
            },
          },
          warehouseStocks: {
            where: {
              warehouseId: mainWarehouseId,
            },
            select: {
              id: true,
              quantity: true,
              reservedQuantity: true,
            },
            take: 1,
          },
          purchases: {
            where: { status: "CONFIRMED" },
            include: {
              returns: true,
            },
            orderBy: {
              createdAt: "asc",
            },
          },
        },
      })

      const mainWarehouseStock = assignment?.warehouseStocks[0]

      if (!assignment || !mainWarehouseStock || !assignment.product) {
        throw new Error("Variant not available in main warehouse")
      }

      const availableQuantity =
        mainWarehouseStock.quantity - mainWarehouseStock.reservedQuantity
      if (availableQuantity < item.quantity) {
        throw new Error(
          `Only ${availableQuantity} units available for ${assignment.product.name}`
        )
      }

      let remaining = item.quantity
      const purchaseAllocations: Allocation["purchases"] = []

      for (const purchase of assignment.purchases) {
        const activeReturns = purchase.returns.filter(
          (ret) => ret.status !== "REJECTED"
        )
        const returnedQuantity = activeReturns.reduce(
          (sum, ret) => sum + ret.quantity,
          0
        )
        const purchAvailable = purchase.quantity - returnedQuantity
        if (purchAvailable <= 0) {
          continue
        }

        const allocated = Math.min(purchAvailable, remaining)
        if (allocated <= 0) {
          continue
        }

        const unitPrice = purchase.totalPrice / purchase.quantity
        purchaseAllocations.push({
          purchaseId: purchase.id,
          quantity: allocated,
          unitPrice,
          totalPrice: allocated * unitPrice,
        })

        remaining -= allocated
        if (remaining === 0) {
          break
        }
      }

      if (remaining > 0) {
        throw new Error(
          `Not enough confirmed purchases to cover ${item.quantity} units for ${assignment.product.name}`
        )
      }

      const totalAllocatedPrice = purchaseAllocations.reduce(
        (sum, alloc) => sum + alloc.totalPrice,
        0
      )
      const averageUnitPrice = totalAllocatedPrice / item.quantity

      const variantNameParts: string[] = []
      if (assignment.productVariant.color?.name) {
        variantNameParts.push(assignment.productVariant.color.name)
      }
      if (assignment.productVariant.size?.name) {
        variantNameParts.push(assignment.productVariant.size.name)
      }
      if (
        assignment.productVariant.customType?.name &&
        assignment.productVariant.customValue
      ) {
        variantNameParts.push(
          `${assignment.productVariant.customType.name}: ${assignment.productVariant.customValue}`
        )
      }

      allocations.push({
        assignmentId: assignment.id,
        productId: assignment.product.id,
        productName: assignment.product.name,
        variantName:
          variantNameParts.length > 0
            ? variantNameParts.join(" / ")
            : (assignment.productVariant.name ?? "Standard"),
        reason: item.reason,
        quantity: item.quantity,
        averageUnitPrice,
        totalPrice: totalAllocatedPrice,
        purchases: purchaseAllocations,
      })
    }

    const totalPrice = allocations.reduce(
      (sum, allocation) => sum + allocation.totalPrice,
      0
    )

    const result = await db.$transaction(async (tx) => {
      const returnBatch = await tx.returnBatch.create({
        data: {
          adminId: session.user.id,
          totalPrice,
          notes: validatedData.notes,
        },
      })

      for (const allocation of allocations) {
        for (const purchase of allocation.purchases) {
          await tx.return.create({
            data: {
              batchId: returnBatch.id,
              purchaseId: purchase.purchaseId,
              quantity: purchase.quantity,
              returnPrice: purchase.unitPrice,
              totalPrice: purchase.totalPrice,
              reason: allocation.reason,
              status: "CONFIRMED",
            },
          })
        }

        await tx.warehouseStock.update({
          where: {
            warehouseId_productVariantAssignmentId: {
              warehouseId: mainWarehouseId,
              productVariantAssignmentId: allocation.assignmentId,
            },
          },
          data: {
            quantity: {
              decrement: allocation.quantity,
            },
          },
        })

        await tx.stockMovement.create({
          data: {
            productVariantAssignmentId: allocation.assignmentId,
            type: "RETURN",
            quantity: -allocation.quantity,
            fromLocation: "WAREHOUSE",
            fromWarehouseId: mainWarehouseId,
            toLocation: "WAREHOUSE",
            toWarehouseId: mainWarehouseId,
            userId: session.user.id,
            notes: `Return from batch ${returnBatch.id}: ${allocation.reason || "No reason provided"}`,
          },
        })
      }

      return { returnBatch }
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
      error:
        error instanceof Error ? error.message : "Failed to process return",
    }
  }
}
