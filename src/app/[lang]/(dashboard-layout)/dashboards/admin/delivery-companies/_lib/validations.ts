import { z } from "zod"

const ALLOWED_DELIVERY_COMPANY_SORT_FIELDS = new Set([
  "createdAt",
  "updatedAt",
  "name",
  "code",
  "isActive",
])

// Schema for creating a new delivery company
export const createDeliveryCompanySchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .max(100, "Name must be less than 100 characters")
    .refine((val) => val.trim().length > 0, "Name cannot be empty"),
  code: z
    .string()
    .min(2, "Code must be at least 2 characters")
    .max(10, "Code must be less than 10 characters")
    .regex(/^[A-Z0-9]+$/, "Code must be uppercase letters and numbers only")
    .transform((val) => val.toUpperCase()),
  description: z
    .string()
    .max(500, "Description must be less than 500 characters")
    .optional()
    .nullable()
    .transform((val) => val || undefined),
  logo: z
    .string()
    .url("Logo must be a valid URL")
    .optional()
    .nullable()
    .transform((val) => val || undefined),
  website: z
    .string()
    .url("Website must be a valid URL")
    .optional()
    .nullable()
    .transform((val) => val || undefined),
  apiBaseUrl: z
    .string()
    .url("API Base URL must be a valid URL")
    .optional()
    .nullable()
    .transform((val) => val || undefined),
  isActive: z.boolean().default(true),
  // BL generation mode: how delivery notes are generated
  blMode: z
    .enum(["COMPANY_API", "SELF_GENERATED", "NONE"])
    .default("COMPANY_API"),
})

// Schema for updating a delivery company
export const updateDeliveryCompanySchema = createDeliveryCompanySchema.extend({
  id: z.number().positive("Invalid delivery company ID"),
})

// Schema for deleting a delivery company
export const deleteDeliveryCompanySchema = z.object({
  id: z.number().positive("Invalid delivery company ID"),
})

// Schema for search and filtering - companies
export const deliveryCompaniesSearchSchema = z.object({
  search: z.string().optional(),
  isActive: z
    .string()
    .optional()
    .transform((val) =>
      val === "true" ? true : val === "false" ? false : undefined
    ),
  page: z.coerce.number().int().positive().default(1),
  perPage: z.coerce.number().int().positive().max(100).default(10),
  sort: z
    .string()
    .optional()
    .transform((val) => {
      if (!val) return [{ field: "createdAt", direction: "desc" }]
      const [field, direction] = val.split(".")
      const normalizedField = ALLOWED_DELIVERY_COMPANY_SORT_FIELDS.has(field)
        ? field
        : "createdAt"
      const normalizedDirection = direction === "desc" ? "desc" : "asc"
      return [{ field: normalizedField, direction: normalizedDirection }]
    }),
})

// Type exports
export type CreateDeliveryCompanyInput = z.infer<
  typeof createDeliveryCompanySchema
>
export type UpdateDeliveryCompanyInput = z.infer<
  typeof updateDeliveryCompanySchema
>
export type DeleteDeliveryCompanyInput = z.infer<
  typeof deleteDeliveryCompanySchema
>
