import { z } from "zod"

// Base search params schema
const searchParamsSchema = z.object({
  page: z.coerce.number().default(1),
  perPage: z.coerce.number().default(12), // Cards layout, so fewer items per page
  search: z.string().optional(),
})

// Main stock search schema
export const getMainStockSchema = searchParamsSchema.extend({
  // Category filter
  category: z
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
    
  // Stock status filter
  status: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((val) => {
      if (!val) return undefined
      if (typeof val === "string") {
        return val
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean) as ("IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK")[]
      }
      return val as ("IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK")[]
    }),
    
  // Sort parameter
  sort: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((val) => {
      if (!val) return []
      if (typeof val === "string") {
        try {
          const parsed = JSON.parse(val)
          if (Array.isArray(parsed)) {
            return parsed.map((item: any) => {
              if (typeof item === "object" && item.id) {
                return `${item.id}.${item.desc ? "desc" : "asc"}`
              }
              return item
            })
          }
          return [val]
        } catch {
          return [val]
        }
      }
      return val
    }),
})

// Product stock detail schema
export const getProductStockSchema = z.object({
  productId: z.coerce.number(),
})

export type GetMainStockSchema = z.infer<typeof getMainStockSchema>
export type GetProductStockSchema = z.infer<typeof getProductStockSchema>
