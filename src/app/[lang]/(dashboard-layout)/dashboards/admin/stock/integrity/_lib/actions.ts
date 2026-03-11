"use server"

import { revalidatePath, revalidateTag } from "next/cache"
import { auth } from "@/auth"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

/**
 * Fix a stock discrepancy by restoring stock for returned orders
 * that were not properly accounted for.
 *
 * This action:
 * 1. Finds all RETURNED orders for this warehouse stock item
 * 2. Creates stock movements (RETURN type) to restore stock
 * 3. Updates the warehouse stock quantity
 */
export async function fixStockDiscrepancy(
  warehouseStockId: number,
  productVariantAssignmentId: number,
  warehouseId: number,
  discrepancyAmount: number
): Promise<{ success: boolean; message: string; restoredQuantity?: number }> {
  await requirePermission("stock:manage")

  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, message: "User not authenticated" }
  }
  const userId = session.user.id

  try {
    // Find all RETURNED order items for this variant in this warehouse
    // that haven't been properly restored
    const returnedOrderItems = await db.orderItem.findMany({
      where: {
        productVariantAssignmentId,
        warehouseStockId,
        order: { status: "RETURNED" },
      },
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            status: true,
            fulfillmentWarehouseId: true,
          },
        },
      },
    })

    if (returnedOrderItems.length === 0) {
      // No returned orders found, apply manual correction
      return await applyManualCorrection(
        warehouseStockId,
        productVariantAssignmentId,
        warehouseId,
        discrepancyAmount,
        userId
      )
    }

    // Check if there's already a RETURN stock movement for these orders
    const existingReturnMovements = await db.stockMovement.findMany({
      where: {
        productVariantAssignmentId,
        type: "RETURN",
        orderId: { in: returnedOrderItems.map((item) => item.order.id) },
      },
    })

    const ordersAlreadyRestored = new Set(
      existingReturnMovements.map((m) => m.orderId)
    )

    // Filter to only orders that haven't been restored yet
    const ordersToRestore = returnedOrderItems.filter(
      (item) => !ordersAlreadyRestored.has(item.order.id)
    )

    if (ordersToRestore.length === 0) {
      // All orders already have return movements, apply manual correction
      return await applyManualCorrection(
        warehouseStockId,
        productVariantAssignmentId,
        warehouseId,
        discrepancyAmount,
        userId
      )
    }

    // Restore stock for each unreturned order
    const quantityToRestore = ordersToRestore.reduce(
      (sum, item) => sum + item.quantity,
      0
    )

    await db.$transaction(async (tx) => {
      // Increment warehouse stock
      await tx.warehouseStock.update({
        where: { id: warehouseStockId },
        data: {
          quantity: { increment: quantityToRestore },
        },
      })

      // Create stock movement records for each order
      for (const item of ordersToRestore) {
        await tx.stockMovement.create({
          data: {
            type: "RETURN",
            productVariantAssignmentId,
            quantity: item.quantity,
            fromLocation: "WAREHOUSE",
            toLocation: "WAREHOUSE",
            toWarehouseId: warehouseId,
            orderId: item.order.id,
            userId,
            notes: `Stock restored for returned order ${item.order.orderNumber} (integrity fix)`,
          },
        })
      }
    })

    // Revalidate caches
    revalidateTag("warehouse-stock")
    revalidateTag(`warehouse-${warehouseId}`)
    revalidatePath("/dashboards/admin/stock/integrity")

    return {
      success: true,
      message: `Successfully restored ${quantityToRestore} units from ${ordersToRestore.length} returned order(s)`,
      restoredQuantity: quantityToRestore,
    }
  } catch (error) {
    console.error("[fixStockDiscrepancy] Error:", error)
    return {
      success: false,
      message:
        error instanceof Error ? error.message : "Unknown error occurred",
    }
  }
}

/**
 * Apply a manual stock correction when the discrepancy cannot be
 * attributed to specific returned orders.
 */
async function applyManualCorrection(
  warehouseStockId: number,
  productVariantAssignmentId: number,
  warehouseId: number,
  discrepancyAmount: number,
  userId: string
): Promise<{ success: boolean; message: string; restoredQuantity?: number }> {
  // Discrepancy is negative when actual < expected (missing stock)
  // We need to ADD stock to fix a negative discrepancy
  const adjustmentQuantity = -discrepancyAmount

  if (adjustmentQuantity === 0) {
    return { success: true, message: "No adjustment needed" }
  }

  await db.$transaction(async (tx) => {
    // Update warehouse stock
    await tx.warehouseStock.update({
      where: { id: warehouseStockId },
      data: {
        quantity: { increment: adjustmentQuantity },
      },
    })

    // Create adjustment stock movement
    await tx.stockMovement.create({
      data: {
        type: "ADJUSTMENT",
        productVariantAssignmentId,
        quantity: Math.abs(adjustmentQuantity),
        fromLocation: adjustmentQuantity > 0 ? undefined : "WAREHOUSE",
        toLocation: adjustmentQuantity > 0 ? "WAREHOUSE" : undefined,
        toWarehouseId: adjustmentQuantity > 0 ? warehouseId : undefined,
        fromWarehouseId: adjustmentQuantity < 0 ? warehouseId : undefined,
        userId,
        notes: `Manual stock correction via integrity check (${adjustmentQuantity > 0 ? "+" : ""}${adjustmentQuantity} units)`,
      },
    })
  })

  // Revalidate caches
  revalidateTag("warehouse-stock")
  revalidateTag(`warehouse-${warehouseId}`)
  revalidatePath("/dashboards/admin/stock/integrity")

  return {
    success: true,
    message: `Applied manual correction of ${adjustmentQuantity > 0 ? "+" : ""}${adjustmentQuantity} units`,
    restoredQuantity: Math.abs(adjustmentQuantity),
  }
}

/**
 * Fix all discrepancies for a warehouse at once
 */
export async function fixAllDiscrepancies(
  warehouseId: number,
  discrepancies: Array<{
    warehouseStockId: number
    productVariantAssignmentId: number
    quantityDiscrepancy: number
  }>
): Promise<{ success: boolean; message: string; fixedCount: number }> {
  await requirePermission("stock:manage")

  let fixedCount = 0
  const errors: string[] = []

  for (const discrepancy of discrepancies) {
    const result = await fixStockDiscrepancy(
      discrepancy.warehouseStockId,
      discrepancy.productVariantAssignmentId,
      warehouseId,
      discrepancy.quantityDiscrepancy
    )

    if (result.success) {
      fixedCount++
    } else {
      errors.push(result.message)
    }
  }

  // Revalidate caches once at the end
  revalidateTag("warehouse-stock")
  revalidateTag(`warehouse-${warehouseId}`)
  revalidatePath("/dashboards/admin/stock/integrity")

  if (errors.length > 0) {
    return {
      success: false,
      message: `Fixed ${fixedCount}/${discrepancies.length}. Errors: ${errors.slice(0, 3).join(", ")}${errors.length > 3 ? "..." : ""}`,
      fixedCount,
    }
  }

  return {
    success: true,
    message: `Successfully fixed all ${fixedCount} discrepancies`,
    fixedCount,
  }
}
