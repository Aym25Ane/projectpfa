import { z } from "zod"

const moroccanPhoneRegex = /^(?:\+212|0)[5-7]\d{8}$/

// Base search params schema for orders
const ordersSearchParamsSchema = z.object({
  page: z.coerce.number().default(1),
  perPage: z.coerce.number().default(10),
  search: z.string().optional(),
  orderNumber: z.string().optional(),
  customerPhone: z.string().optional(),
  status: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((val) => {
      if (!val) return undefined
      if (typeof val === "string") {
        return val
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean)
      }
      return val
    }),
  paymentStatus: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((val) => {
      if (!val) return undefined
      if (typeof val === "string") {
        return val
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean)
      }
      return val
    }),
  paymentMethod: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((val) => {
      if (!val) return undefined
      if (typeof val === "string") {
        return val
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean)
      }
      return val
    }),
  warehouseId: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((val) => {
      if (!val) return undefined
      if (typeof val === "string") {
        return val
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean)
      }
      return val
    }),
  createdAt: z
    .union([z.array(z.string()), z.string()])
    .optional()
    .transform((val) => {
      if (!val) return []
      if (typeof val === "string") {
        return val
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean)
      }
      return val
    }),
})

// Extend the search params schema for the data table
export const getOrdersSchema = ordersSearchParamsSchema.extend({
  // Handle sort parameter as JSON string array
  sort: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((val) => {
      if (!val) return []
      if (typeof val === "string") {
        try {
          // Try to parse as JSON array first
          const parsed = JSON.parse(val)
          if (Array.isArray(parsed)) {
            // Convert JSON objects to string format: "columnId.desc"
            return parsed.map((item: any) => {
              if (typeof item === "object" && item.id) {
                return `${item.id}.${item.desc ? "desc" : "asc"}`
              }
              return item
            })
          }
          return [val]
        } catch {
          // If not JSON, treat as regular string
          return [val]
        }
      }
      return val
    }),
  filters: z.array(z.any()).optional().default([]),
})

// Order update schema
export const updateOrderSchema = z.object({
  id: z.number(),
  status: z
    .enum(["NOT_CONFIRMED", "FORCE_CONFIRMED", "CONFIRMED", "PROCESSING"])
    .optional(),
  paymentStatus: z.enum(["UNPAID", "PAID", "REFUNDED"]).optional(),
  notes: z.string().optional(),
  deliveryPersonId: z.string().optional(),
})

// Order item update schema
export const updateOrderItemSchema = z.object({
  id: z.number(),
  quantity: z.number().min(1, "Quantity must be at least 1"),
  price: z.number().min(0, "Price must be positive"),
})

// Order update with items schema
export const updateOrderWithItemsSchema = z.object({
  id: z.number(),
  status: z
    .enum(["NOT_CONFIRMED", "FORCE_CONFIRMED", "CONFIRMED", "PROCESSING"])
    .optional(),
  paymentStatus: z.enum(["UNPAID", "PAID", "REFUNDED"]).optional(),
  notes: z.string().optional(),
  deliveryPersonId: z.string().optional(),
  orderItems: z.array(updateOrderItemSchema).optional(),
})

// Bulk order update schema
export const updateOrdersSchema = z.object({
  ids: z.array(z.number()).min(1, "At least one order must be selected"),
  status: z
    .enum([
      "NOT_CONFIRMED",
      "FORCE_CONFIRMED",
      "CONFIRMED",
      "PROCESSING",
      "IN_DELIVERY",
    ])
    .optional(),
  paymentStatus: z.enum(["UNPAID", "PAID", "REFUNDED"]).optional(),
})

// Delete orders schema
export const deleteOrdersSchema = z.object({
  ids: z.array(z.number()).min(1, "At least one order must be selected"),
})

// Add order item schema
export const addOrderItemSchema = z.object({
  orderId: z.number(),
  productVariantAssignmentId: z.number(),
  warehouseStockId: z.number(),
  quantity: z.number().min(1, "Quantity must be at least 1"),
  price: z.number().min(0, "Price must be positive"),
})

// Remove order item schema
export const removeOrderItemSchema = z.object({
  orderItemId: z.number(),
})

// Update order item quantity schema
export const updateOrderItemQuantitySchema = z.object({
  orderItemId: z.number(),
  quantity: z.number().min(1, "Quantity must be at least 1"),
})

// Update order item price schema
export const updateOrderItemPriceSchema = z.object({
  orderItemId: z.number(),
  price: z.number().min(0, "Price must be positive"),
})

// Update order delivery city schema
export const updateOrderDeliveryCitySchema = z.object({
  orderId: z.number(),
  destinationCityId: z.number().int().positive(),
})

// Send to processing schema - only for confirmed orders
export const sendToProcessingSchema = z.object({
  ids: z.array(z.number()).min(1, "At least one order must be selected"),
})

// Return to confirmed schema - only for processing orders
export const returnToConfirmedSchema = z.object({
  ids: z.array(z.number()).min(1, "At least one order must be selected"),
})

const editOrderGroupCustomerInfoSchema = z.object({
  name: z.string().min(1, "Customer name is required"),
  phone: z
    .string()
    .min(10, "Phone number must be at least 10 digits")
    .regex(
      moroccanPhoneRegex,
      "Phone must be a valid Moroccan number (+212XXXXXXXXX or 0XXXXXXXXX)"
    ),
  address: z.string().min(1, "Address is required"),
  city: z.string().min(1, "City is required"),
  notes: z.string().optional(),
})

export const editOrderGroupSchema = z.object({
  splitGroupId: z.string().min(1, "Split group is required"),
  customerId: z.number().int().positive().optional(),
  customerInfo: editOrderGroupCustomerInfoSchema,
  destinationCityId: z.number().int().positive(),
  items: z
    .array(
      z.object({
        productId: z.number().int().positive(),
        variantAssignmentId: z.number().int().positive(),
        quantity: z.number().int().min(1),
        sellingPrice: z.number().positive(),
      })
    )
    .min(1, "At least one item is required"),
  paymentMethod: z.enum([
    "CASH_ON_DELIVERY",
    "CASH",
    "CREDIT_CARD",
    "DEBIT_CARD",
    "BANK_TRANSFER",
    "MOBILE_PAYMENT",
    "CHEQUE",
  ]),
  paymentStatus: z.enum(["UNPAID", "PAID", "REFUNDED"]).optional(),
  status: z.enum(["NOT_CONFIRMED", "FORCE_CONFIRMED", "CONFIRMED"]),
  notes: z.string().optional(),
  maxSplitOrders: z.number().int().min(2).max(5).optional().default(3),
})

export type GetOrdersSchema = z.infer<typeof getOrdersSchema>
export type UpdateOrderSchema = z.infer<typeof updateOrderSchema>
export type UpdateOrderItemSchema = z.infer<typeof updateOrderItemSchema>
export type UpdateOrderWithItemsSchema = z.infer<
  typeof updateOrderWithItemsSchema
>
export type UpdateOrdersSchema = z.infer<typeof updateOrdersSchema>
export type DeleteOrdersSchema = z.infer<typeof deleteOrdersSchema>
export type AddOrderItemSchema = z.infer<typeof addOrderItemSchema>
export type RemoveOrderItemSchema = z.infer<typeof removeOrderItemSchema>
export type UpdateOrderItemQuantitySchema = z.infer<
  typeof updateOrderItemQuantitySchema
>
export type UpdateOrderItemPriceSchema = z.infer<
  typeof updateOrderItemPriceSchema
>
export type UpdateOrderDeliveryCitySchema = z.infer<
  typeof updateOrderDeliveryCitySchema
>
export type SendToProcessingSchema = z.infer<typeof sendToProcessingSchema>
export type ReturnToConfirmedSchema = z.infer<typeof returnToConfirmedSchema>
export type EditOrderGroupSchema = z.infer<typeof editOrderGroupSchema>
