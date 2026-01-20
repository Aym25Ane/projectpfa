import { z } from "zod"

// Search and pagination schema
export const getDeliveryFeesSchema = z.object({
  page: z.coerce.number().default(1),
  perPage: z.coerce.number().default(10),
  search: z.string().optional(),
  city: z.string().optional(),
  warehouseId: z.string().optional(),
  companyId: z.coerce.number().optional(), // Filter by delivery company
  deliveryType: z.enum(["LOCAL", "INTER_CITY"]).optional(),
  isDefault: z.string().optional(),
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

// Create delivery fee schema
export const createDeliveryFeeSchema = z.object({
  reference: z
    .string()
    .min(1, "Reference is required")
    .max(50, "Reference too long"),
  city: z.string().min(1, "City is required").max(100, "City name too long"),
  warehouseIds: z.array(z.coerce.number()).optional().default([]), // Multiple warehouses for local fee
  fee: z.coerce.number().min(0, "Fee must be positive"),
  localFee: z.coerce
    .number()
    .min(0, "Local fee must be positive")
    .nullable()
    .optional(),
  returnFee: z.coerce.number().min(0, "Return fee must be positive"),
  deliveryType: z.enum(["LOCAL", "INTER_CITY"]).default("INTER_CITY"),
  isDefault: z.boolean().default(false),
})

// Update delivery fee schema
export const updateDeliveryFeeSchema = createDeliveryFeeSchema.extend({
  id: z.coerce.number(),
})

// Delete delivery fee schema
export const deleteDeliveryFeeSchema = z.object({
  id: z.coerce.number(),
})

// Bulk delete schema
export const bulkDeleteDeliveryFeesSchema = z.object({
  ids: z
    .array(z.coerce.number())
    .min(1, "At least one delivery fee must be selected"),
})

// Export types
export type GetDeliveryFeesSchema = z.infer<typeof getDeliveryFeesSchema>
export type CreateDeliveryFeeSchema = z.infer<typeof createDeliveryFeeSchema>
export type UpdateDeliveryFeeSchema = z.infer<typeof updateDeliveryFeeSchema>
export type DeleteDeliveryFeeSchema = z.infer<typeof deleteDeliveryFeeSchema>
export type BulkDeleteDeliveryFeesSchema = z.infer<
  typeof bulkDeleteDeliveryFeesSchema
>
