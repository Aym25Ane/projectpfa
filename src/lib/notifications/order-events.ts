"use server"

import type { NotificationPayload, NotificationResult } from "./client"
import {
  NotificationCategory,
  NotificationPriority,
  OrderEvents,
} from "./types"

import { db } from "@/lib/prisma"

import { sendNotification } from "./client"

/**
 * Order Notification Data
 */
interface OrderNotificationData {
  orderId: number
  orderNumber: string
  sellerId: string
  warehouseId: number
  totalPrice: number
  totalItems: number
  customerName?: string
  sellerStoreName?: string
}

/**
 * Generate idempotency key for order notifications
 */
function generateOrderIdempotencyKey(
  event: string,
  orderId: number,
  timestamp?: Date
): string {
  const time = timestamp?.getTime() || Date.now()
  return `order-${event}-${orderId}-${time}`
}

/**
 * Get all user IDs with admin dashboard access
 * Uses permission-based check (dashboard:admin:access) instead of role name
 * This correctly handles dynamic RBAC where permissions can be assigned to any role
 */
async function getAdminUserIds(): Promise<string[]> {
  const adminUsers = await db.user.findMany({
    where: {
      userRoles: {
        some: {
          role: {
            permissions: {
              some: {
                permission: {
                  name: "dashboard:admin:access",
                },
              },
            },
          },
        },
      },
    },
    select: {
      id: true,
    },
  })

  return adminUsers.map((user) => user.id)
}

/**
 * Get warehouse manager user ID
 * A warehouse manager is a user who has `managedWarehouseId` set to the warehouse
 */
async function getWarehouseManagerId(
  warehouseId: number
): Promise<string | null> {
  const user = await db.user.findFirst({
    where: {
      managedWarehouseId: warehouseId,
    },
    select: {
      id: true,
    },
  })

  return user?.id || null
}

/**
 * Get warehouse info
 */
async function getWarehouseInfo(
  warehouseId: number
): Promise<{ name: string } | null> {
  const warehouse = await db.warehouse.findUnique({
    where: { id: warehouseId },
    select: { name: true },
  })
  return warehouse
}

/**
 * Notify when a new order is created
 *
 * Sends notifications to:
 * - The warehouse manager where the order will be fulfilled
 * - All admin users
 */
export async function notifyNewOrder(
  data: OrderNotificationData
): Promise<NotificationResult> {
  try {
    // Get recipients
    const [adminIds, warehouseManagerId, warehouse] = await Promise.all([
      getAdminUserIds(),
      getWarehouseManagerId(data.warehouseId),
      getWarehouseInfo(data.warehouseId),
    ])

    // Combine all recipients (deduplicated)
    const allRecipientIds = new Set<string>(adminIds)
    if (warehouseManagerId) {
      allRecipientIds.add(warehouseManagerId)
    }

    const userIds = Array.from(allRecipientIds)

    if (userIds.length === 0) {
      console.warn(
        `[Notifications] No recipients found for new order ${data.orderNumber}`
      )
      return { success: true, message: "No recipients found" }
    }

    const warehouseName = warehouse?.name || "Unknown"
    const customerDisplay = data.customerName || "Customer"
    const sellerDisplay = data.sellerStoreName || "Seller"

    const payload: NotificationPayload = {
      user_ids: userIds,
      type: `${NotificationCategory.ORDER}.${OrderEvents.NEW_ORDER}`,
      title: `New Order: ${data.orderNumber}`,
      body: `${sellerDisplay} placed an order for ${customerDisplay}. ${data.totalItems} items - ${data.totalPrice.toFixed(2)} MAD. Fulfillment: ${warehouseName}`,
      url: `/dashboards/admin/orders/${data.orderId}`,
      priority: NotificationPriority.NORMAL,
      idempotency_key: generateOrderIdempotencyKey(
        OrderEvents.NEW_ORDER,
        data.orderId
      ),
      data: {
        orderId: data.orderId,
        orderNumber: data.orderNumber,
        warehouseId: data.warehouseId,
        warehouseName,
        sellerId: data.sellerId,
        totalPrice: data.totalPrice,
        totalItems: data.totalItems,
      },
    }

    return sendNotification(payload)
  } catch (error) {
    console.error("[Notifications] Error in notifyNewOrder:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    }
  }
}

/**
 * Notify when an order status changes to CONFIRMED
 *
 * Sends notifications to:
 * - The warehouse manager
 */
export async function notifyOrderConfirmed(
  data: OrderNotificationData
): Promise<NotificationResult> {
  try {
    const warehouseManagerId = await getWarehouseManagerId(data.warehouseId)

    if (!warehouseManagerId) {
      console.warn(
        `[Notifications] No warehouse manager found for order ${data.orderNumber}`
      )
      return { success: true, message: "No recipients found" }
    }

    const warehouse = await getWarehouseInfo(data.warehouseId)
    const warehouseName = warehouse?.name || "Unknown"

    const payload: NotificationPayload = {
      user_ids: [warehouseManagerId],
      type: `${NotificationCategory.ORDER}.${OrderEvents.ORDER_CONFIRMED}`,
      title: `Order Confirmed: ${data.orderNumber}`,
      body: `Order ${data.orderNumber} has been confirmed. ${data.totalItems} items ready for processing at ${warehouseName}.`,
      url: `/dashboards/warehouse/orders/${data.orderId}`,
      priority: NotificationPriority.HIGH,
      idempotency_key: generateOrderIdempotencyKey(
        OrderEvents.ORDER_CONFIRMED,
        data.orderId
      ),
      data: {
        orderId: data.orderId,
        orderNumber: data.orderNumber,
        warehouseId: data.warehouseId,
        warehouseName,
        totalItems: data.totalItems,
      },
    }

    return sendNotification(payload)
  } catch (error) {
    console.error("[Notifications] Error in notifyOrderConfirmed:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    }
  }
}

/**
 * Notify when an order moves to PROCESSING status
 *
 * Sends notifications to:
 * - All admin users (for visibility)
 */
export async function notifyOrderProcessing(
  data: OrderNotificationData
): Promise<NotificationResult> {
  try {
    const adminIds = await getAdminUserIds()

    if (adminIds.length === 0) {
      return { success: true, message: "No admin recipients found" }
    }

    const payload: NotificationPayload = {
      user_ids: adminIds,
      type: `${NotificationCategory.ORDER}.${OrderEvents.ORDER_PROCESSING}`,
      title: `Order Processing: ${data.orderNumber}`,
      body: `Order ${data.orderNumber} is now being processed. ${data.totalItems} items - ${data.totalPrice.toFixed(2)} MAD.`,
      url: `/dashboards/admin/orders/${data.orderId}`,
      priority: NotificationPriority.NORMAL,
      idempotency_key: generateOrderIdempotencyKey(
        OrderEvents.ORDER_PROCESSING,
        data.orderId
      ),
      data: {
        orderId: data.orderId,
        orderNumber: data.orderNumber,
        warehouseId: data.warehouseId,
        totalItems: data.totalItems,
      },
    }

    return sendNotification(payload)
  } catch (error) {
    console.error("[Notifications] Error in notifyOrderProcessing:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    }
  }
}
