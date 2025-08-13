import { z } from "zod"
import { VariantCategory } from "../types"

// Color variant schemas
export const createColorVariantSchema = z.object({
  name: z.string().min(1, "Name is required").max(50, "Name must be less than 50 characters"),
  hexCode: z.string().regex(/^#[0-9A-F]{6}$/i, "Invalid hex color code").optional(),
})

export const updateColorVariantSchema = createColorVariantSchema.extend({
  id: z.number().int().positive("Invalid variant ID"),
})

// Size variant schemas
export const createSizeVariantSchema = z.object({
  name: z.string().min(1, "Name is required").max(10, "Name must be less than 10 characters"),
  sortOrder: z.number().int().min(0, "Sort order must be a positive number"),
})

export const updateSizeVariantSchema = createSizeVariantSchema.extend({
  id: z.number().int().positive("Invalid variant ID"),
})

// Custom variant type schemas
export const createCustomVariantTypeSchema = z.object({
  name: z.string().min(1, "Name is required").max(50, "Name must be less than 50 characters"),
})

export const updateCustomVariantTypeSchema = createCustomVariantTypeSchema.extend({
  id: z.number().int().positive("Invalid variant ID"),
})

// Delete schema
export const deleteVariantSchema = z.object({
  id: z.number().int().positive("Invalid variant ID"),
  category: z.nativeEnum(VariantCategory),
})

// Unified variant form schema
export const variantFormSchema = z.discriminatedUnion("category", [
  z.object({
    category: z.literal(VariantCategory.COLOR),
    name: z.string().min(1, "Name is required").max(50, "Name must be less than 50 characters"),
    hexCode: z.string().regex(/^#[0-9A-F]{6}$/i, "Invalid hex color code").optional(),
  }),
  z.object({
    category: z.literal(VariantCategory.SIZE),
    name: z.string().min(1, "Name is required").max(10, "Name must be less than 10 characters"),
    sortOrder: z.number().int().min(0, "Sort order must be a positive number"),
  }),
  z.object({
    category: z.literal(VariantCategory.CUSTOM),
    name: z.string().min(1, "Name is required").max(50, "Name must be less than 50 characters"),
  }),
])

// Search/filter schema for data table
export const variantsSearchSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().optional(),
  category: z.nativeEnum(VariantCategory).optional(),
  sort: z
    .string()
    .optional()
    .default("createdAt:desc")
    .transform((val) => {
      try {
        return JSON.parse(val).map((item: any) => ({
          field: item.field || "createdAt",
          direction: item.direction || "desc",
        }))
      } catch {
        return [{ field: "createdAt", direction: "desc" }]
      }
    }),
  createdAt: z
    .string()
    .optional()
    .transform((val) => {
      if (!val) return undefined
      try {
        const dates = val.split(",").map(Number)
        return [
          dates[0] ? new Date(dates[0]) : undefined,
          dates[1] ? new Date(dates[1]) : undefined,
        ] as [Date | undefined, Date | undefined]
      } catch {
        return undefined
      }
    }),
})

// Type exports
export type CreateColorVariantInput = z.infer<typeof createColorVariantSchema>
export type UpdateColorVariantInput = z.infer<typeof updateColorVariantSchema>
export type CreateSizeVariantInput = z.infer<typeof createSizeVariantSchema>
export type UpdateSizeVariantInput = z.infer<typeof updateSizeVariantSchema>
export type CreateCustomVariantTypeInput = z.infer<typeof createCustomVariantTypeSchema>
export type UpdateCustomVariantTypeInput = z.infer<typeof updateCustomVariantTypeSchema>
export type DeleteVariantInput = z.infer<typeof deleteVariantSchema>
export type VariantFormInput = z.infer<typeof variantFormSchema>
