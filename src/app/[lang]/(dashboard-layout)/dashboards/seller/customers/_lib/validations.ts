import { z } from "zod"

const firstString = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((value) => {
    if (Array.isArray(value)) {
      return value[0]
    }

    return value
  })

export const sellerCustomersSearchParamsSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  perPage: z.coerce.number().int().min(6).max(48).default(12),
  search: firstString
    .pipe(
      z
        .string()
        .trim()
        .transform((value) => value || undefined)
        .optional()
    ),
  segment: firstString.pipe(
    z
      .enum(["all", "repeat", "new", "inactive", "blacklisted", "at-risk"])
      .default("all")
  ),
  activity: firstString.pipe(
    z.enum(["all", "30d", "90d", "over90d"]).default("all")
  ),
  sort: firstString.pipe(
    z.enum(["recent", "revenue", "orders", "name"]).default("recent")
  ),
  customerId: z
    .union([z.coerce.number().int().positive(), z.array(z.string())])
    .optional()
    .transform((value) => {
      if (Array.isArray(value)) {
        const first = value[0]
        return first ? Number(first) : undefined
      }

      return value
    })
    .pipe(z.number().int().positive().optional()),
})

export type SellerCustomersSearchParams = z.infer<
  typeof sellerCustomersSearchParamsSchema
>
