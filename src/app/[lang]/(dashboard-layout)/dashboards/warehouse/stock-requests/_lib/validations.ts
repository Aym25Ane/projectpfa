import { StockRequestStatus } from "@prisma/client"
import { z } from "zod"

// Base search params schema
const searchParamsSchema = z.object({
  page: z.coerce.number().default(1),
  perPage: z.coerce.number().default(10),
  search: z.string().optional(),
  requestNumber: z.string().optional(),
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
  priority: z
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
  sourceType: z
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
export const getStockRequestsSchema = searchParamsSchema.extend({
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
  // Handle createdAt as either array or string (for URL parsing)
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
  filters: z.array(z.any()).optional().default([]),
})

export type GetStockRequestsSchema = z.infer<typeof getStockRequestsSchema>

// Schema for deleting stock requests
export const deleteStockRequestsSchema = z.object({
  ids: z.array(z.string()),
})

export type DeleteStockRequestsSchema = z.infer<
  typeof deleteStockRequestsSchema
>

// Schema for updating stock request status
export const updateStockRequestStatusSchema = z.object({
  ids: z.array(z.string()),
  status: z.nativeEnum(StockRequestStatus),
})

export type UpdateStockRequestStatusSchema = z.infer<
  typeof updateStockRequestStatusSchema
>

// Schema for cancelling a stock request
export const cancelStockRequestSchema = z.object({
  id: z.string(),
  reason: z.string().optional(),
})

export type CancelStockRequestSchema = z.infer<typeof cancelStockRequestSchema>
