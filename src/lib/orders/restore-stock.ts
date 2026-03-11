import type { Prisma } from "@prisma/client"

import { db } from "@/lib/prisma"

// System user ID for automated operations (webhooks, crons, etc.)
const SYSTEM_USER_ID = "system"

/**
 * Restore warehouse stock for a returned order.
 *
 * When an order is marked as RETURNED, REFUSED, CANCELLED, etc.,
 * the stock that was deducted when the order was confirmed should be
 * restored back to the warehouse.
 *
 * This function:
 * 1. Finds all order items for the order
 * 2. Increments the warehouse stock quantity for each item
 * 3. Creates stock movement records for audit trail
 *
 * @param orderId - The ID of the order being returned
 * @param tx - Optional Prisma transaction client
 * @param reason - Optional reason for the return (for stock movement notes)
 * @param userId - Optional user ID who performed the action (defaults to system)
 */
export async function restoreStockForReturnedOrder(
  orderId: number,
  tx?: Prisma.TransactionClient,
  reason?: string,
  userId?: string
): Promise<void> {
  const prisma = tx ?? db

  // Get the order with its items and warehouse info
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      orderNumber: true,
      status: true,
      fulfillmentWarehouseId: true,
      sellerId: true, // Use the seller as fallback for userId
      orderItems: {
        select: {
          id: true,
          quantity: true,
          productVariantAssignmentId: true,
          warehouseStockId: true,
        },
      },
    },
  })

  if (!order) {
    console.warn(`[restoreStockForReturnedOrder] Order ${orderId} not found`)
    return
  }

  // Only restore stock for orders that were previously confirmed (stock was deducted)
  // Orders in NOT_CONFIRMED status never had stock deducted, only reserved
  // RETURNED orders should be processed only once
  if (order.status === "NOT_CONFIRMED") {
    console.log(
      `[restoreStockForReturnedOrder] Order ${order.orderNumber} was NOT_CONFIRMED, no stock to restore`
    )
    return
  }

  if (!order.fulfillmentWarehouseId) {
    console.warn(
      `[restoreStockForReturnedOrder] Order ${order.orderNumber} has no fulfillment warehouse`
    )
    return
  }

  // Use provided userId, or seller, or system user as fallback
  const effectiveUserId = userId || order.sellerId || SYSTEM_USER_ID

  // Restore stock for each item
  for (const item of order.orderItems) {
    if (!item.warehouseStockId) {
      console.warn(
        `[restoreStockForReturnedOrder] Order item ${item.id} has no warehouseStockId`
      )
      continue
    }

    // Increment warehouse stock quantity
    await prisma.warehouseStock.update({
      where: { id: item.warehouseStockId },
      data: {
        quantity: {
          increment: item.quantity,
        },
      },
    })

    // Create stock movement record for audit trail
    await prisma.stockMovement.create({
      data: {
        type: "RETURN",
        productVariantAssignmentId: item.productVariantAssignmentId,
        quantity: item.quantity,
        fromLocation: "WAREHOUSE", // Returned to warehouse
        toLocation: "WAREHOUSE",
        toWarehouseId: order.fulfillmentWarehouseId,
        orderId: order.id,
        userId: effectiveUserId,
        notes: `Stock restored for returned order ${order.orderNumber}${reason ? `: ${reason}` : ""}`,
      },
    })
  }

  console.log(
    `[restoreStockForReturnedOrder] Restored stock for order ${order.orderNumber} (${order.orderItems.length} items)`
  )
}
