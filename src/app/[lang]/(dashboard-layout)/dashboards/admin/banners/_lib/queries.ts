"use server"

import type { GetBannersSchema } from "./validations"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

export async function getBanners(input: GetBannersSchema) {
  await requirePermission("content:view")

  return await unstable_cache(
    async () => {
      try {
        const offset = (input.page - 1) * input.per_page

        const where: Record<string, unknown> = {}

        if (input.search) {
          where.OR = [
            { title: { contains: input.search, mode: "insensitive" } },
            { description: { contains: input.search, mode: "insensitive" } },
          ]
        }

        const orderBy = [
          { priority: "desc" as const },
          { createdAt: "desc" as const },
        ]

        const [data, total] = await Promise.all([
          db.banner.findMany({
            where,
            orderBy,
            skip: offset,
            take: input.per_page,
          }),
          db.banner.count({ where }),
        ])

        const pageCount = Math.ceil(total / input.per_page)
        return { data, pageCount, totalCount: total }
      } catch (error) {
        console.error("Error fetching banners:", error)
        return { data: [], pageCount: 0, totalCount: 0 }
      }
    },
    [JSON.stringify(input)],
    {
      revalidate: 1,
      tags: ["banners"],
    }
  )()
}

export async function getBannerById(id: string) {
  await requirePermission("content:view")

  return await unstable_cache(
    async () => {
      try {
        return await db.banner.findUnique({ where: { id } })
      } catch (error) {
        console.error("Error fetching banner by id:", error)
        return null
      }
    },
    [`banner-${id}`],
    {
      revalidate: 60,
      tags: ["banners", `banner-${id}`],
    }
  )()
}
