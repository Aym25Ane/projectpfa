/**
 * Notification Categories and Event Types
 *
 * This file defines all notification types used in the platform.
 * When adding a new notification type:
 * 1. Add the event type constant
 * 2. Add the corresponding function in the events file
 */

// Notification Categories
export const NotificationCategory = {
  ORDER: "ORDER",
  STOCK: "STOCK",
  DELIVERY: "DELIVERY",
  SYSTEM: "SYSTEM",
  USER: "USER",
} as const

export type NotificationCategoryType =
  (typeof NotificationCategory)[keyof typeof NotificationCategory]

// Order Events
export const OrderEvents = {
  NEW_ORDER: "NEW_ORDER",
  ORDER_CONFIRMED: "ORDER_CONFIRMED",
  ORDER_PROCESSING: "ORDER_PROCESSING",
  ORDER_CANCELLED: "ORDER_CANCELLED",
  ORDER_DELIVERED: "ORDER_DELIVERED",
  ORDER_RETURNED: "ORDER_RETURNED",
} as const

export type OrderEventType = (typeof OrderEvents)[keyof typeof OrderEvents]

// Stock Events
export const StockEvents = {
  LOW_STOCK: "LOW_STOCK",
  OUT_OF_STOCK: "OUT_OF_STOCK",
  STOCK_RECEIVED: "STOCK_RECEIVED",
  STOCK_TRANSFERRED: "STOCK_TRANSFERRED",
  STOCK_REQUEST_CREATED: "STOCK_REQUEST_CREATED",
  STOCK_REQUEST_APPROVED: "STOCK_REQUEST_APPROVED",
  STOCK_REQUEST_REJECTED: "STOCK_REQUEST_REJECTED",
  STOCK_REQUEST_FULFILLED: "STOCK_REQUEST_FULFILLED",
} as const

export type StockEventType = (typeof StockEvents)[keyof typeof StockEvents]

// Delivery Events
export const DeliveryEvents = {
  PARCEL_PICKED_UP: "PARCEL_PICKED_UP",
  PARCEL_IN_TRANSIT: "PARCEL_IN_TRANSIT",
  PARCEL_DELIVERED: "PARCEL_DELIVERED",
  PARCEL_RETURNED: "PARCEL_RETURNED",
  DELIVERY_ISSUE: "DELIVERY_ISSUE",
} as const

export type DeliveryEventType =
  (typeof DeliveryEvents)[keyof typeof DeliveryEvents]

// System Events
export const SystemEvents = {
  ANNOUNCEMENT: "ANNOUNCEMENT",
  MAINTENANCE: "MAINTENANCE",
  FEATURE_UPDATE: "FEATURE_UPDATE",
} as const

export type SystemEventType = (typeof SystemEvents)[keyof typeof SystemEvents]

// Notification Priorities (matches Go service)
export const NotificationPriority = {
  LOW: "low",
  NORMAL: "normal",
  HIGH: "high",
  URGENT: "urgent",
} as const

export type NotificationPriorityType =
  (typeof NotificationPriority)[keyof typeof NotificationPriority]

// All Event Types combined
export type NotificationEventType =
  | OrderEventType
  | StockEventType
  | DeliveryEventType
  | SystemEventType
