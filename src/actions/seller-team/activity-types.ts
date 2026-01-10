/**
 * Common activity types for team member activity logging
 */
export const ActivityTypes = {
  // Orders
  ORDER_CREATED: "Order Created",
  ORDER_UPDATED: "Order Updated",
  ORDER_STATUS_CHANGED: "Order Status Changed",
  ORDER_PAYMENT_UPDATED: "Order Payment Updated",
  ORDER_DELETED: "Order Deleted",
} as const

export type ActivityType = (typeof ActivityTypes)[keyof typeof ActivityTypes]
