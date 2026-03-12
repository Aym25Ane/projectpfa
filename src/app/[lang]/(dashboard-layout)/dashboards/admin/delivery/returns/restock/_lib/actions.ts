"use server"

import { revalidatePath } from "next/cache"
import { auth } from "@/auth"

import type { ScannedOrderData } from "./queries"
import type { ProcessRestockInput, ScanTrackingNumberInput } from "./schemas"

import { requirePermission } from "@/lib/authorize"
import { getErrorMessage } from "@/lib/handle-error"
import { db } from "@/lib/prisma"

import {
  findDeliveryByTrackingNumber,
  isDeliveryAlreadyRestocked,
  validateDeliveryForRestock,
} from "./queries"
import { processRestockSchema, scanTrackingNumberSchema } from "./schemas"

// ============================================================================
// SCAN TRACKING NUMBER ACTION
// ============================================================================

export type ScanResult = {
  success: boolean
  data?: ScannedOrderData
  error?: string
}

/**
 * Scan a tracking number to find a returned order for restocking
 */
export async function scanTrackingNumber(
  input: ScanTrackingNumberInput
): Promise<ScanResult> {
  try {
    await requirePermission("delivery:manage")

    // Validate input
    const validatedInput = scanTrackingNumberSchema.safeParse(input)
    if (!validatedInput.success) {
      return {
        success: false,
        error: validatedInput.error.errors[0]?.message || "Invalid input",
      }
    }

    const { trackingNumber } = validatedInput.data

    // Find the delivery
    const delivery = await findDeliveryByTrackingNumber(trackingNumber)

    if (!delivery) {
      return {
        success: false,
        error: `No delivery found with tracking number: ${trackingNumber}`,
      }
    }

    // Validate the delivery is eligible for restocking
    const validation = validateDeliveryForRestock(delivery)
    if (!validation.valid) {
      return {
        success: false,
        error: validation.error,
      }
    }

    // Check if already restocked
    const alreadyRestocked = await isDeliveryAlreadyRestocked(
      delivery.deliveryId,
      delivery.deliveryType
    )

    if (alreadyRestocked) {
      return {
        success: false,
        error: "This return has already been processed and restocked",
      }
    }

    return {
      success: true,
      data: delivery,
    }
  } catch (err) {
    return {
      success: false,
      error: getErrorMessage(err),
    }
  }
}

// ============================================================================
// PROCESS RESTOCK ACTION
// ============================================================================

export type ProcessRestockResult = {
  success: boolean
  data?: {
    restockedItems: number
    damagedItems: number
    totalQuantityRestocked: number
    totalQuantityDamaged: number
  }
  error?: string
}

/**
 * Process the return restocking - restore stock for good items,
 * record damaged items
 */
export async function processRestock(
  input: ProcessRestockInput
): Promise<ProcessRestockResult> {
  try {
    await requirePermission("delivery:manage")

    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    // Validate input
    const validatedInput = processRestockSchema.safeParse(input)
    if (!validatedInput.success) {
      return {
        success: false,
        error: validatedInput.error.errors[0]?.message || "Invalid input",
      }
    }

    const { deliveryId, deliveryType, orderId, items } = validatedInput.data
    const userId = session.user.id

    // Verify the delivery exists and is not already restocked
    const alreadyRestocked = await isDeliveryAlreadyRestocked(
      deliveryId,
      deliveryType
    )

    if (alreadyRestocked) {
      return {
        success: false,
        error: "This return has already been processed",
      }
    }

    // Get the order with fulfillment warehouse
    const order = await db.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        orderNumber: true,
        fulfillmentWarehouseId: true,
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
      return { success: false, error: "Order not found" }
    }

    if (!order.fulfillmentWarehouseId) {
      return { success: false, error: "Order has no fulfillment warehouse" }
    }

    // Validate all items are accounted for
    const orderItemIds = new Set(order.orderItems.map((i) => i.id))
    const inputItemIds = new Set(items.map((i) => i.orderItemId))

    if (orderItemIds.size !== inputItemIds.size) {
      return {
        success: false,
        error: "All items must be accounted for",
      }
    }

    for (const itemId of orderItemIds) {
      if (!inputItemIds.has(itemId)) {
        return {
          success: false,
          error: `Item ${itemId} is missing from the restock submission`,
        }
      }
    }

    // Validate quantities match
    for (const item of items) {
      const orderItem = order.orderItems.find(
        (oi) => oi.id === item.orderItemId
      )
      if (!orderItem) {
        return {
          success: false,
          error: `Order item ${item.orderItemId} not found`,
        }
      }

      if (
        item.restockedQuantity + item.damagedQuantity !==
        orderItem.quantity
      ) {
        return {
          success: false,
          error: `Quantities for item ${item.orderItemId} don't add up to original quantity (${orderItem.quantity})`,
        }
      }

      // Validate damaged items have a reason
      if (item.damagedQuantity > 0 && !item.damageReason) {
        return {
          success: false,
          error: `Damaged items must have a damage reason`,
        }
      }
    }

    // Process the restock in a transaction
    let restockedItems = 0
    let damagedItems = 0
    let totalQuantityRestocked = 0
    let totalQuantityDamaged = 0

    await db.$transaction(async (tx) => {
      for (const item of items) {
        const orderItem = order.orderItems.find(
          (oi) => oi.id === item.orderItemId
        )!

        // Create the OrderItemReturn record
        await tx.orderItemReturn.create({
          data: {
            orderItemId: item.orderItemId,
            orderId: order.id,
            productVariantAssignmentId: item.productVariantAssignmentId,
            quantity: item.quantity,
            condition: item.condition,
            restockedQuantity: item.restockedQuantity,
            damagedQuantity: item.damagedQuantity,
            damageReason: item.damageReason,
            damageNotes: item.damageNotes,
            processedBy: userId,
          },
        })

        // Restore stock for good items
        if (item.restockedQuantity > 0) {
          // Increment warehouse stock
          await tx.warehouseStock.update({
            where: { id: orderItem.warehouseStockId },
            data: {
              quantity: {
                increment: item.restockedQuantity,
              },
            },
          })

          // Create stock movement for the restocked items
          await tx.stockMovement.create({
            data: {
              type: "RETURN",
              productVariantAssignmentId: item.productVariantAssignmentId,
              quantity: item.restockedQuantity,
              fromLocation: "WAREHOUSE",
              toLocation: "WAREHOUSE",
              toWarehouseId: order.fulfillmentWarehouseId,
              orderId: order.id,
              userId,
              notes: `Stock restored for returned order ${order.orderNumber}`,
            },
          })

          restockedItems++
          totalQuantityRestocked += item.restockedQuantity
        }

        // Record damaged items as stock adjustment (loss)
        if (item.damagedQuantity > 0) {
          // Create stock movement for damaged items (adjustment/loss)
          await tx.stockMovement.create({
            data: {
              type: "ADJUSTMENT",
              productVariantAssignmentId: item.productVariantAssignmentId,
              quantity: -item.damagedQuantity, // Negative because it's a loss
              fromLocation: "WAREHOUSE",
              fromWarehouseId: order.fulfillmentWarehouseId,
              orderId: order.id,
              userId,
              notes: `Damaged item from return ${order.orderNumber}: ${item.damageReason}${item.damageNotes ? ` - ${item.damageNotes}` : ""}`,
            },
          })

          damagedItems++
          totalQuantityDamaged += item.damagedQuantity
        }
      }

      // Mark the delivery as restocked
      if (deliveryType === "EXTERNAL") {
        await tx.deliveryOrder.update({
          where: { id: deliveryId },
          data: {
            stockRestored: true,
            returnReceivedAt: new Date(),
          },
        })
      } else {
        await tx.internalDelivery.update({
          where: { id: deliveryId },
          data: {
            stockRestored: true,
          },
        })
      }
    })

    // Revalidate paths
    revalidatePath("/[lang]/dashboards/admin/delivery/returns")
    revalidatePath("/[lang]/dashboards/admin/delivery/returns/restock")
    revalidatePath("/[lang]/dashboards/admin/stock")

    return {
      success: true,
      data: {
        restockedItems,
        damagedItems,
        totalQuantityRestocked,
        totalQuantityDamaged,
      },
    }
  } catch (err) {
    return {
      success: false,
      error: getErrorMessage(err),
    }
  }
}
