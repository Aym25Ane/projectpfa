import { z } from "zod"

export const getCitiesSchema = z.object({
  page: z.coerce.number().default(1),
  perPage: z.coerce.number().default(10),
  search: z.string().optional(),
  isActive: z
    .union([z.array(z.string()), z.string()])
    .optional()
    .transform((value) => {
      if (!value) return undefined
      return Array.isArray(value) ? value : [value]
    }),
  sort: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((value) => {
      if (!value) return []
      if (typeof value === "string") {
        try {
          const parsed = JSON.parse(value)
          if (Array.isArray(parsed)) {
            return parsed.map((item: any) => {
              if (typeof item === "object" && item.id) {
                return `${item.id}.${item.desc ? "desc" : "asc"}`
              }
              return item
            })
          }
          return [value]
        } catch {
          return [value]
        }
      }
      return value
    }),
})

export const createCitySchema = z.object({
  name: z
    .string()
    .min(1, "City name is required")
    .max(120, "City name is too long"),
  isActive: z.boolean().default(true),
  baseFee: z.coerce.number().min(0, "Base fee must be >= 0"),
  localFee: z.union([z.coerce.number().min(0), z.null()]).default(null),
  returnFee: z.coerce.number().min(0, "Return fee must be >= 0").default(0),
  currency: z.string().trim().min(1).default("MAD"),
  linkedWarehouseIds: z.array(z.number().int().positive()).default([]),
})

export const updateCitySchema = z.object({
  id: z.coerce.number().int().positive(),
  name: z
    .string()
    .min(1, "City name is required")
    .max(120, "City name is too long"),
  isActive: z.boolean(),
  baseFee: z.coerce.number().min(0, "Base fee must be >= 0"),
  localFee: z.union([z.coerce.number().min(0), z.null()]).default(null),
  returnFee: z.coerce.number().min(0, "Return fee must be >= 0").default(0),
  currency: z.string().trim().min(1).default("MAD"),
  linkedWarehouseIds: z.array(z.number().int().positive()).default([]),
})

export const deleteCitySchema = z.object({
  id: z.coerce.number().int().positive(),
})

export const bulkUpdateCityPricingSchema = z.object({
  cityIds: z.array(z.number().int().positive()).default([]),
  applyToAll: z.boolean().default(false),
  baseFee: z.coerce.number().min(0, "Base fee must be >= 0"),
  localFee: z.union([z.coerce.number().min(0), z.null()]).default(null),
  returnFee: z.coerce.number().min(0, "Return fee must be >= 0"),
  currency: z.string().trim().min(1).default("MAD"),
})

export type GetCitiesSchema = z.infer<typeof getCitiesSchema>
export type CreateCitySchema = z.infer<typeof createCitySchema>
export type UpdateCitySchema = z.infer<typeof updateCitySchema>
export type DeleteCitySchema = z.infer<typeof deleteCitySchema>
export type BulkUpdateCityPricingSchema = z.infer<
  typeof bulkUpdateCityPricingSchema
>
