import { z } from "zod"

// Search schema for warehouses data table
export const getWarehousesSchema = z.object({
  page: z.coerce.number().default(1),
  per_page: z.coerce.number().default(10),
  search: z.string().optional(),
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
  isActive: z
    .union([z.array(z.string()), z.string()])
    .optional()
    .transform((val) => {
      if (!val) return undefined
      if (typeof val === "string") {
        return val
      }
      return val
    }),
  isVisibleToSeller: z
    .union([z.array(z.string()), z.string()])
    .optional()
    .transform((val) => {
      if (!val) return undefined
      if (typeof val === "string") {
        return val
      }
      return val
    }),
  createdAt: z
    .union([z.array(z.string()), z.string()])
    .optional()
    .transform((val) => {
      if (!val) return []
      if (typeof val === "string") {
        // Handle comma-separated string like "1754866800000,1754866800000"
        return val
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean)
      }
      return val
    }),
  filters: z.array(z.any()).optional().default([]),
})

// Create warehouse schema
export const createWarehouseSchema = z.object({
  name: z.string().min(1, "Name is required").max(100, "Name is too long"),
  address: z
    .string()
    .min(1, "Address is required")
    .max(255, "Address is too long"),
  city: z.string().min(1, "City is required").max(100, "City is too long"),
  managerIds: z.array(z.string()).min(1, "At least one manager is required"),
  deliveryCompanyId: z.number().nullable().optional(),
  isVisibleToSeller: z.boolean().default(true),
  routingPriority: z.coerce.number().int().min(0).default(0),
})

// Update warehouse schema
export const updateWarehouseSchema = createWarehouseSchema.partial().extend({
  id: z.number(),
  isActive: z.boolean().optional(),
})

export type GetWarehousesSchema = z.infer<typeof getWarehousesSchema>
export type CreateWarehouseSchema = z.infer<typeof createWarehouseSchema>
export type UpdateWarehouseSchema = z.infer<typeof updateWarehouseSchema>
