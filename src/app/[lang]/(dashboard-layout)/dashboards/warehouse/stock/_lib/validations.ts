import { z } from "zod"

export const getWarehouseStockSchema = z.object({
  page: z.coerce.number().default(1),
  limit: z.coerce.number().default(20),
  search: z.string().optional(),
  category: z.string().optional(),
  stockLevel: z.enum(["all", "in-stock", "low-stock", "out-of-stock"]).default("all"),
  sort: z.enum(["name", "quantity", "value", "code"]).default("name"),
  order: z.enum(["asc", "desc"]).default("asc"),
})

export const warehouseStockFiltersSchema = z.object({
  search: z.string().default(""),
  category: z.string().default("all"),
  stockLevel: z.enum(["all", "in-stock", "low-stock", "out-of-stock"]).default("all"),
  sort: z.enum(["name", "quantity", "value", "code"]).default("name"),
  order: z.enum(["asc", "desc"]).default("asc"),
})

export type GetWarehouseStockSchema = z.infer<typeof getWarehouseStockSchema>
export type WarehouseStockFiltersSchema = z.infer<typeof warehouseStockFiltersSchema>
