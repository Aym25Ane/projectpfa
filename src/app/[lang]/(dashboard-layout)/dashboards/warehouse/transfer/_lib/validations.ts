import { z } from "zod"

// Base search params schema following the products pattern
const searchParamsSchema = z.object({
  page: z.coerce.number().default(1),
  perPage: z.coerce.number().default(10),
  search: z.string().optional(),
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
  period: z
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
  newOnly: z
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
export const getTransferHistorySchema = searchParamsSchema.extend({
  // Handle sort parameter as JSON string array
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
  // Handle transferredAt as either array or string (for date range filtering)
  transferredAt: z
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
  filters: z.array(z.any()).optional().default([]),
})

export type GetTransferHistorySchema = z.infer<typeof getTransferHistorySchema>

// Legacy schema for backward compatibility
export const transferHistorySearchParamsSchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(10),
  search: z.string().optional(),
  category: z.string().optional(),
  period: z.enum(["24h", "48h", "week", "month", "all"]).default("all"),
  newOnly: z
    .string()
    .optional()
    .transform((val) => val === "true"),
})

export type TransferHistorySearchParams = z.infer<
  typeof transferHistorySearchParamsSchema
>
