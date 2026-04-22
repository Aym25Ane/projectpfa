import { AssetType } from "@prisma/client"
import { z } from "zod"

import { getMarketingVideoMetadata } from "@/lib/youtube"

export const getMarketingAssetsSchema = z.object({
  page: z.coerce.number().default(1),
  per_page: z.coerce.number().default(20),
  search: z.string().optional(),
  type: z.nativeEnum(AssetType).optional(),
  isActive: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  view: z.enum(["table", "grid"]).optional().default("grid"),
})

const baseAssetSchema = z.object({
  title: z.string().min(1, "Title is required").max(255),
  description: z.string().max(4000).optional().nullable(),
  type: z.nativeEnum(AssetType),
  isActive: z.boolean().default(true),
  url: z.string().url("Valid URL is required"),
  thumbnailUrl: z.string().url().optional().nullable(),
  tagIds: z.array(z.string()).default([]),
})

function validateByType(
  data: z.infer<typeof baseAssetSchema>,
  ctx: z.RefinementCtx
) {
  if (data.type === "IMAGE") {
    // For images, the url is just the image URL
    return
  }

  const normalizedVideo = getMarketingVideoMetadata(data.url)
  if (!normalizedVideo) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Only valid YouTube URLs are supported for Video type",
      path: ["url"],
    })
  }
}

export const createMarketingAssetSchema =
  baseAssetSchema.superRefine(validateByType)

export const updateMarketingAssetSchema = baseAssetSchema
  .extend({
    id: z.string().min(1),
  })
  .superRefine(validateByType)

export function normalizeMarketingVideoData(videoUrl: string) {
  return getMarketingVideoMetadata(videoUrl)
}

export type GetMarketingAssetsSchema = z.infer<typeof getMarketingAssetsSchema>
export type CreateMarketingAssetSchema = z.infer<
  typeof createMarketingAssetSchema
>
export type UpdateMarketingAssetSchema = z.infer<
  typeof updateMarketingAssetSchema
>
