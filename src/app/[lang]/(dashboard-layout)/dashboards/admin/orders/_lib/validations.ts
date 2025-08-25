import { z } from "zod"

// Base search params schema for orders
const ordersSearchParamsSchema = z.object({
  page: z.coerce.number().default(1),
  per_page: z.coerce.number().default(10),
  search: z.string().optional(),
  orderNumber: z.string().optional(),
  customerPhone: z.string().optional(),
  status: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((val) => {
      if (!val) return undefined
      if (typeof val === "string") {
        return val.split(",").map((v) => v.trim()).filter(Boolean)
      }
      return val
    }),
  paymentStatus: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((val) => {
      if (!val) return undefined
      if (typeof val === "string") {
        return val.split(",").map((v) => v.trim()).filter(Boolean)
      }
      return val
    }),
  paymentMethod: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((val) => {
      if (!val) return undefined
      if (typeof val === "string") {
        return val.split(",").map((v) => v.trim()).filter(Boolean)
      }
      return val
    }),
  warehouseId: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((val) => {
      if (!val) return undefined
      if (typeof val === "string") {
        return val.split(",").map((v) => v.trim()).filter(Boolean)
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
  status: z.enum(["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"]).optional(),
  paymentStatus: z.enum(["UNPAID", "PAID", "REFUNDED"]).optional(),
  notes: z.string().optional(),
  deliveryPersonId: z.string().optional(),
})

// Bulk order update schema
export const updateOrdersSchema = z.object({
  ids: z.array(z.number()).min(1, "At least one order must be selected"),
  status: z.enum(["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"]).optional(),
  paymentStatus: z.enum(["UNPAID", "PAID", "REFUNDED"]).optional(),
})

// Delete orders schema
export const deleteOrdersSchema = z.object({
  ids: z.array(z.number()).min(1, "At least one order must be selected"),
})

export type GetOrdersSchema = z.infer<typeof getOrdersSchema>
export type UpdateOrderSchema = z.infer<typeof updateOrderSchema>
export type UpdateOrdersSchema = z.infer<typeof updateOrdersSchema>
export type DeleteOrdersSchema = z.infer<typeof deleteOrdersSchema>
