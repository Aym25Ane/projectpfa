import { z } from "zod"

import { VariantCategory } from "../types"

// Color variant schemas
export const createColorVariantSchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .max(50, "Name must be less than 50 characters"),
  hexCode: z
    .string()
    .regex(/^#[0-9A-F]{6}$/i, "Invalid hex color code")
    .optional(),
})

export const updateColorVariantSchema = createColorVariantSchema.extend({
  id: z.number().int().positive("Invalid variant ID"),
})

// Size variant schemas
export const createSizeVariantSchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .max(10, "Name must be less than 10 characters"),
  sortOrder: z.number().int().min(0, "Sort order must be a positive number"),
})

export const updateSizeVariantSchema = createSizeVariantSchema.extend({
  id: z.number().int().positive("Invalid variant ID"),
})

// Custom variant type schemas
export const createCustomVariantTypeSchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .max(50, "Name must be less than 50 characters"),
})

export const updateCustomVariantTypeSchema =
  createCustomVariantTypeSchema.extend({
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
    name: z
      .string()
      .min(1, "Name is required")
      .max(50, "Name must be less than 50 characters"),
    hexCode: z
      .string()
      .regex(/^#[0-9A-F]{6}$/i, "Invalid hex color code")
      .optional(),
  }),
  z.object({
    category: z.literal(VariantCategory.SIZE),
    name: z
      .string()
      .min(1, "Name is required")
      .max(10, "Name must be less than 10 characters"),
    sortOrder: z.number().int().min(0, "Sort order must be a positive number"),
  }),
  z.object({
    category: z.literal(VariantCategory.CUSTOM),
    name: z
      .string()
      .min(1, "Name is required")
      .max(50, "Name must be less than 50 characters"),
  }),
])

// Base search params schema matching products pattern exactly
const searchParamsSchema = z.object({
  page: z.coerce.number().default(1),
  perPage: z.coerce.number().default(10),
  search: z.string().optional(),
  name: z.string().optional(),
  category: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((val) => {
      if (!val) return undefined
      if (typeof val === "string") {
        // Handle comma-separated string like "COLOR,SIZE"
        return val
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean)
      }
      return val
    }),
})

// Extend the search params schema for the data table exactly like products
export const getVariantsSchema = searchParamsSchema.extend({
  // Handle sort parameter as JSON string array exactly like products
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
  // Handle createdAt as either array or string (for URL parsing) exactly like products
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

export type GetVariantsSchema = z.infer<typeof getVariantsSchema>

// Schema for deleting variants
export const deleteVariantsSchema = z.object({
  ids: z.array(
    z.object({
      id: z.number(),
      category: z.enum(["COLOR", "SIZE", "CUSTOM"]),
    })
  ),
})

export type DeleteVariantsSchema = z.infer<typeof deleteVariantsSchema>

// Type exports
export type CreateColorVariantInput = z.infer<typeof createColorVariantSchema>
export type UpdateColorVariantInput = z.infer<typeof updateColorVariantSchema>
export type CreateSizeVariantInput = z.infer<typeof createSizeVariantSchema>
export type UpdateSizeVariantInput = z.infer<typeof updateSizeVariantSchema>
export type CreateCustomVariantTypeInput = z.infer<
  typeof createCustomVariantTypeSchema
>
export type UpdateCustomVariantTypeInput = z.infer<
  typeof updateCustomVariantTypeSchema
>
export type DeleteVariantInput = z.infer<typeof deleteVariantSchema>
export type VariantFormInput = z.infer<typeof variantFormSchema>
