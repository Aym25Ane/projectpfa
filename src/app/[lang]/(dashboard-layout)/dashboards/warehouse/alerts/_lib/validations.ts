import { z } from "zod"

export const alertsSearchParamsSchema = z.object({
  search: z.string().optional(),
  category: z.string().optional(),
  alertLevel: z.enum(["all", "low-stock", "out-of-stock"]).default("all"),
  page: z.coerce.number().default(1),
  limit: z.coerce.number().default(20),
  sort: z.string().default("name"),
  order: z.enum(["asc", "desc"]).default("asc"),
})

export const alertsFiltersSchema = z.object({
  search: z.string().default(""),
  category: z.string().default("all"),
  alertLevel: z.enum(["all", "low-stock", "out-of-stock"]).default("all"),
  sort: z.string().default("name"),
  order: z.enum(["asc", "desc"]).default("asc"),
})

export type AlertsSearchParamsSchema = z.infer<typeof alertsSearchParamsSchema>
export type AlertsFiltersSchema = z.infer<typeof alertsFiltersSchema>
