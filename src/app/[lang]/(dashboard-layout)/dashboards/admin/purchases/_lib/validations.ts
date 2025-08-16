import { z } from "zod"

// Base search params schema
const searchParamsSchema = z.object({
  page: z.coerce.number().default(1),
  per_page: z.coerce.number().default(10),
  search: z.string().optional(),
  adminId: z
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
})

// Extend the search params schema for the data table
export const getPurchaseBatchesSchema = searchParamsSchema.extend({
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
  // Handle createdAt as either array or string (for URL parsing)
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

export type GetPurchaseBatchesSchema = z.infer<typeof getPurchaseBatchesSchema>
