import { z } from "zod"

const variantTypeFilterSchema = z.preprocess(
  (value) => {
    if (typeof value === "string") {
      return value.split(",").filter(Boolean)
    }

    return value
  },
  z.array(z.enum(["color-size", "custom", "none"])).optional()
)

// Base product variant schema
const baseProductVariantSchema = z.object({
  name: z
    .string()
    .min(1, "Variant name is required")
    .max(100, "Name must be less than 100 characters"),
  sku: z
    .string()
    .min(1, "SKU is required")
    .max(50, "SKU must be less than 50 characters"),
  colorId: z.number().int().positive().optional(),
  sizeId: z.number().int().positive().optional(),
  customTypeId: z.number().int().positive().optional(),
  customValue: z
    .string()
    .max(100, "Custom value must be less than 100 characters")
    .optional(),
})

// Product variant schema with validation rules
export const createProductVariantSchema = baseProductVariantSchema.refine(
  (data) => {
    // For color-size variants, both color and size should be present
    if (data.colorId && !data.sizeId) return false
    if (data.sizeId && !data.colorId) return false

    // For custom variants, both customTypeId and customValue should be present
    if (data.customTypeId && !data.customValue) return false
    if (data.customValue && !data.customTypeId) return false

    // Cannot mix color-size with custom variants
    const hasColorSize = data.colorId && data.sizeId
    const hasCustom = data.customTypeId && data.customValue
    if (hasColorSize && hasCustom) return false

    return true
  },
  {
    message: "Invalid variant configuration",
    path: ["colorId"],
  }
)

export const updateProductVariantSchema = baseProductVariantSchema
  .extend({
    id: z.number().int().positive("Invalid variant ID"),
  })
  .refine(
    (data) => {
      // For color-size variants, both color and size should be present
      if (data.colorId && !data.sizeId) return false
      if (data.sizeId && !data.colorId) return false

      // For custom variants, both customTypeId and customValue should be present
      if (data.customTypeId && !data.customValue) return false
      if (data.customValue && !data.customTypeId) return false

      // Cannot mix color-size with custom variants
      const hasColorSize = data.colorId && data.sizeId
      const hasCustom = data.customTypeId && data.customValue
      if (hasColorSize && hasCustom) return false

      return true
    },
    {
      message: "Invalid variant configuration",
      path: ["colorId"],
    }
  )

export const deleteProductVariantSchema = z.object({
  id: z.number().int().positive("Invalid variant ID"),
})

// Form schema for the UI
export const productVariantFormSchema = z
  .object({
    name: z
      .string()
      .min(1, "Variant name is required")
      .max(100, "Name must be less than 100 characters"),
    sku: z
      .string()
      .min(1, "SKU is required")
      .max(50, "SKU must be less than 50 characters"),
    variantType: z.enum(["color-size", "custom", "none"]),
    colorId: z.number().int().positive().optional(),
    sizeId: z.number().int().positive().optional(),
    customTypeId: z.number().int().positive().optional(),
    customValue: z
      .string()
      .max(100, "Custom value must be less than 100 characters")
      .optional(),
  })
  .refine(
    (data) => {
      if (data.variantType === "color-size") {
        return data.colorId && data.sizeId
      }
      if (data.variantType === "custom") {
        return data.customTypeId && data.customValue
      }
      if (data.variantType === "none") {
        return (
          !data.colorId &&
          !data.sizeId &&
          !data.customTypeId &&
          !data.customValue
        )
      }
      return true
    },
    {
      message: "Variant configuration doesn't match the selected type",
      path: ["variantType"],
    }
  )

// Search/filter schema for data table
export const productVariantsSearchSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().optional(),
  variantType: variantTypeFilterSchema,
  colorId: z.coerce.number().int().positive().optional(),
  sizeId: z.coerce.number().int().positive().optional(),
  customTypeId: z.coerce.number().int().positive().optional(),
  sort: z
    .string()
    .optional()
    .default('[{"id":"createdAt","desc":true}]')
    .transform((val) => {
      try {
        return JSON.parse(val).map((item: any) => ({
          field: item.field || item.id || "createdAt",
          direction: item.direction || (item.desc ? "desc" : "asc"),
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

// Variant search schema for command palette (for product creation)
export const variantSearchSchema = z.object({
  search: z.string().optional(),
  colorId: z.number().int().positive().optional(),
  sizeId: z.number().int().positive().optional(),
  customTypeId: z.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
})

// Schema for creating variants on the fly (from command palette)
export const createVariantOnFlySchema = z
  .object({
    name: z.string().min(1, "Variant name is required").max(100),
    sku: z.string().min(1, "SKU is required").max(50),
    colorId: z.number().int().positive().optional(),
    sizeId: z.number().int().positive().optional(),
    customTypeId: z.number().int().positive().optional(),
    customValue: z.string().max(100).optional(),
  })
  .refine(
    (data) => {
      // For color-size variants, both color and size should be present
      if (data.colorId && !data.sizeId) return false
      if (data.sizeId && !data.colorId) return false

      // For custom variants, both customTypeId and customValue should be present
      if (data.customTypeId && !data.customValue) return false
      if (data.customValue && !data.customTypeId) return false

      // Cannot mix color-size with custom variants
      const hasColorSize = data.colorId && data.sizeId
      const hasCustom = data.customTypeId && data.customValue
      if (hasColorSize && hasCustom) return false

      return true
    },
    {
      message: "Invalid variant configuration",
      path: ["colorId"],
    }
  )

// Type exports
export type CreateProductVariantInput = z.infer<
  typeof createProductVariantSchema
>
export type UpdateProductVariantInput = z.infer<
  typeof updateProductVariantSchema
>
export type DeleteProductVariantInput = z.infer<
  typeof deleteProductVariantSchema
>
export type ProductVariantFormInput = z.infer<typeof productVariantFormSchema>
export type ProductVariantsSearchInput = z.infer<
  typeof productVariantsSearchSchema
>
export type VariantSearchInput = z.infer<typeof variantSearchSchema>
export type CreateVariantOnFlyInput = z.infer<typeof createVariantOnFlySchema>
