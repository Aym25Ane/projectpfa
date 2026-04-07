import { z } from "zod"

// Schema for creating a new category
export const createCategorySchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .max(100, "Name must be less than 100 characters")
    .refine((val) => val.trim().length > 0, "Name cannot be empty"),
  slug: z
    .string()
    .min(1, "Slug is required")
    .max(100, "Slug must be less than 100 characters")
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Slug must be lowercase letters, numbers, and hyphens only"
    )
    .refine((val) => val.trim().length > 0, "Slug cannot be empty"),
  description: z
    .string()
    .max(500, "Description must be less than 500 characters")
    .optional()
    .nullable()
    .transform((val) => val || undefined),
})

// Schema for updating a category
export const updateCategorySchema = createCategorySchema.extend({
  id: z.number().positive("Invalid category ID"),
})

// Schema for deleting a category
export const deleteCategorySchema = z.object({
  id: z.number().positive("Invalid category ID"),
})

// Schema for search and filtering
export const categoriesSearchSchema = z.object({
  search: z.string().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(10),
  sort: z
    .string()
    .optional()
    .transform((val) => {
      if (!val) return [{ field: "createdAt", direction: "desc" }]
      try {
        const parsed = JSON.parse(val)
        return Array.isArray(parsed) ? parsed : [parsed]
      } catch {
        return [{ field: "createdAt", direction: "desc" }]
      }
    }),
  createdAt: z
    .string()
    .optional()
    .transform((val) => {
      if (!val) return undefined
      const [start, end] = val.split(",")
      const startDate = start ? new Date(parseInt(start)) : undefined
      const endDate = end ? new Date(parseInt(end)) : undefined
      return [startDate, endDate] as [Date | undefined, Date | undefined]
    }),
})

// Type exports
export type CreateCategoryInput = z.infer<typeof createCategorySchema>
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>
export type DeleteCategoryInput = z.infer<typeof deleteCategorySchema>
export type CategoriesSearchInput = z.infer<typeof categoriesSearchSchema>
