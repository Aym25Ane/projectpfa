/**
 * Notification Service SDK
 *
 * A clean, reusable notification system that integrates with the Go notification microservice.
 *
 * Usage:
 * ```typescript
 * import { notifyNewOrder } from "@/lib/notifications"
 *
 * // After creating an order
 * await notifyNewOrder({
 *   orderId: order.id,
 *   orderNumber: order.orderNumber,
 *   sellerId: order.sellerId,
 *   warehouseId: order.fulfillmentWarehouseId,
 *   totalPrice: order.totalPrice,
 *   totalItems: 5,
 * })
 * ```
 *
 * Configuration:
 * Set these environment variables:
 * - NOTIFICATION_SERVICE_URL: URL of the notification service (default: http://localhost:8080)
 * - NOTIFICATION_SERVICE_HMAC_SECRET: HMAC secret for authentication
 */

// Core client
export {
  sendNotification,
  sendNotifications,
  isNotificationServiceHealthy,
} from "./client"
export type { NotificationPayload, NotificationResult } from "./client"

// Types and constants
export {
  NotificationCategory,
  NotificationPriority,
  OrderEvents,
  StockEvents,
  DeliveryEvents,
  SystemEvents,
} from "./types"
export type {
  NotificationCategoryType,
  NotificationPriorityType,
  NotificationEventType,
  OrderEventType,
  StockEventType,
  DeliveryEventType,
  SystemEventType,
} from "./types"

// Order notification events
export {
  notifyNewOrder,
  notifyOrderConfirmed,
  notifyOrderProcessing,
} from "./order-events"
