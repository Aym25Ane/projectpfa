import { z } from "zod"

const hexColorRegex = /^#[0-9A-Fa-f]{6}$/

const optionalUrlSchema = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .pipe(z.string().url("Must be a valid URL").nullable())
  .optional()
  .nullable()

const optionalHexColorSchema = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .pipe(
    z
      .string()
      .regex(hexColorRegex, "Must be in HEX format (#RRGGBB)")
      .nullable()
  )
  .optional()
  .nullable()

export const getBannersSchema = z.object({
  page: z.coerce.number().default(1),
  per_page: z.coerce.number().default(12),
  search: z.string().optional(),
})

export const createBannerSchema = z.object({
  title: z.string().min(1, "Title is required").max(255, "Title is too long"),
  description: z.string().max(1000, "Description is too long").default(""),
  imageUrl: optionalUrlSchema,
  backgroundColor: optionalHexColorSchema,
  textColor: optionalHexColorSchema,
  ctaLabel: z.string().max(50, "CTA label is too long").optional().nullable(),
  ctaLink: optionalUrlSchema,
  priority: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
})

export const updateBannerSchema = z.object({
  id: z.string(),
  title: z.string().min(1, "Title is required").max(255, "Title is too long"),
  description: z.string().max(1000, "Description is too long").default(""),
  imageUrl: optionalUrlSchema,
  backgroundColor: optionalHexColorSchema,
  textColor: optionalHexColorSchema,
  ctaLabel: z.string().max(50, "CTA label is too long").optional().nullable(),
  ctaLink: optionalUrlSchema,
  priority: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
})

export type GetBannersSchema = z.infer<typeof getBannersSchema>
export type CreateBannerSchema = z.infer<typeof createBannerSchema>
export type UpdateBannerSchema = z.infer<typeof updateBannerSchema>
