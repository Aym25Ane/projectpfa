import { z } from "zod"

// Search schema for content data table
export const getContentSchema = z.object({
  page: z.coerce.number().default(1),
  per_page: z.coerce.number().default(10),
  search: z.string().optional(),
  sort: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((val) => {
      if (!val) return []
      if (typeof val === "string") {
        try {
          const parsed = JSON.parse(val)
          if (Array.isArray(parsed)) {
            return parsed.map((item: any) => {
              if (typeof item === "object" && item.id) {
                return `${item.id}.${item.desc ? "desc" : "asc"}`
              }
              return item
            })
          }
          return [val]
        } catch {
          return [val]
        }
      }
      return val
    }),
  type: z
    .union([z.array(z.string()), z.string()])
    .optional()
    .transform((val) => {
      if (!val) return undefined
      if (typeof val === "string") return val
      return val
    }),
  status: z
    .union([z.array(z.string()), z.string()])
    .optional()
    .transform((val) => {
      if (!val) return undefined
      if (typeof val === "string") return val
      return val
    }),
  isPinned: z
    .union([z.array(z.string()), z.string()])
    .optional()
    .transform((val) => {
      if (!val) return undefined
      if (typeof val === "string") return val
      return val
    }),
  createdAt: z
    .union([z.array(z.string()), z.string()])
    .optional()
    .transform((val) => {
      if (!val) return []
      if (typeof val === "string") {
        return val
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean)
      }
      return val
    }),
  filters: z.array(z.any()).optional().default([]),
})

// Create content schema
export const createContentSchema = z
  .object({
    type: z.enum(["ANNOUNCEMENT", "EDUCATIONAL_POST", "VIDEO_TUTORIAL"], {
      required_error: "Content type is required",
    }),
    title: z.string().min(1, "Title is required").max(255, "Title is too long"),
    summary: z.string().max(500, "Summary is too long").optional().nullable(),
    body: z.string().optional().nullable(),
    videoUrl: z
      .string()
      .transform((v) => (v === "" ? null : v))
      .pipe(z.string().url("Must be a valid URL").nullable())
      .optional()
      .nullable(),
    coverImage: z
      .string()
      .transform((v) => (v === "" ? null : v))
      .pipe(z.string().url("Must be a valid URL").nullable())
      .optional()
      .nullable(),
    isPinned: z.boolean().default(false),
    status: z.enum(["DRAFT", "PUBLISHED"]).default("DRAFT"),
  })
  .refine(
    (data) => {
      if (data.type === "ANNOUNCEMENT" || data.type === "EDUCATIONAL_POST") {
        return !!data.body && data.body.trim().length > 0
      }
      return true
    },
    {
      message: "Body is required for announcements and educational posts",
      path: ["body"],
    }
  )
  .refine(
    (data) => {
      if (data.type === "VIDEO_TUTORIAL") {
        return !!data.videoUrl && data.videoUrl.trim().length > 0
      }
      return true
    },
    {
      message: "Video URL is required for video tutorials",
      path: ["videoUrl"],
    }
  )
  .refine(
    (data) => {
      if (data.type === "VIDEO_TUTORIAL" && data.videoUrl) {
        const url = data.videoUrl
        const isYouTube =
          url.includes("youtube.com") || url.includes("youtu.be")
        const isVimeo = url.includes("vimeo.com")
        return isYouTube || isVimeo
      }
      return true
    },
    {
      message: "Only YouTube and Vimeo URLs are supported",
      path: ["videoUrl"],
    }
  )

// Update content schema
export const updateContentSchema = z
  .object({
    id: z.string(),
    type: z.enum(["ANNOUNCEMENT", "EDUCATIONAL_POST", "VIDEO_TUTORIAL"], {
      required_error: "Content type is required",
    }),
    title: z.string().min(1, "Title is required").max(255, "Title is too long"),
    summary: z.string().max(500, "Summary is too long").optional().nullable(),
    body: z.string().optional().nullable(),
    videoUrl: z
      .string()
      .transform((v) => (v === "" ? null : v))
      .pipe(z.string().url("Must be a valid URL").nullable())
      .optional()
      .nullable(),
    coverImage: z
      .string()
      .transform((v) => (v === "" ? null : v))
      .pipe(z.string().url("Must be a valid URL").nullable())
      .optional()
      .nullable(),
    isPinned: z.boolean().default(false),
    status: z.enum(["DRAFT", "PUBLISHED"]).default("DRAFT"),
  })
  .refine(
    (data) => {
      if (data.type === "ANNOUNCEMENT" || data.type === "EDUCATIONAL_POST") {
        return !!data.body && data.body.trim().length > 0
      }
      return true
    },
    {
      message: "Body is required for announcements and educational posts",
      path: ["body"],
    }
  )
  .refine(
    (data) => {
      if (data.type === "VIDEO_TUTORIAL") {
        return !!data.videoUrl && data.videoUrl.trim().length > 0
      }
      return true
    },
    {
      message: "Video URL is required for video tutorials",
      path: ["videoUrl"],
    }
  )
  .refine(
    (data) => {
      if (data.type === "VIDEO_TUTORIAL" && data.videoUrl) {
        const url = data.videoUrl
        const isYouTube =
          url.includes("youtube.com") || url.includes("youtu.be")
        const isVimeo = url.includes("vimeo.com")
        return isYouTube || isVimeo
      }
      return true
    },
    {
      message: "Only YouTube and Vimeo URLs are supported",
      path: ["videoUrl"],
    }
  )

export type GetContentSchema = z.infer<typeof getContentSchema>
export type CreateContentSchema = z.infer<typeof createContentSchema>
export type UpdateContentSchema = z.infer<typeof updateContentSchema>
