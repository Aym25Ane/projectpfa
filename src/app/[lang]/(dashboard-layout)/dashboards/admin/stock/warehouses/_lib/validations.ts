import { z } from "zod"

export const warehouseStockSearchParamsSchema = z.object({
  warehouseId: z.coerce.number().optional(),
  search: z.string().optional(),
  category: z.string().optional(),
  stockLevel: z
    .enum(["all", "in-stock", "low-stock", "out-of-stock"])
    .default("all"),
  page: z.coerce.number().default(1),
  limit: z.coerce.number().default(20),
  sort: z.string().default("name"),
  order: z.enum(["asc", "desc"]).default("asc"),
})

export const requestStockSchema = z.object({
  warehouseId: z.number(),
  items: z.array(
    z.object({
      variantAssignmentId: z.number(),
      quantity: z.number().min(1, "Quantity must be at least 1"),
    })
  ),
  notes: z.string().optional(),
})

export const adjustStockSchema = z.object({
  warehouseId: z.number(),
  variantAssignmentId: z.number(),
  quantity: z.number(),
  reason: z.string().min(1, "Reason is required"),
  type: z.enum(["ADD", "SUBTRACT", "SET"]),
})

export type WarehouseStockSearchParams = z.infer<
  typeof warehouseStockSearchParamsSchema
>
export type RequestStockInput = z.infer<typeof requestStockSchema>
export type AdjustStockInput = z.infer<typeof adjustStockSchema>
