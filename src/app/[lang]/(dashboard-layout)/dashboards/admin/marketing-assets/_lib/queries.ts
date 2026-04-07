"use server"

import type { MarketingAssetRow, MarketingAssetTag } from "../types"
import type { GetMarketingAssetsSchema } from "./validations"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

export async function getMarketingAssetTags(): Promise<MarketingAssetTag[]> {
  await requirePermission("marketing-assets:manage")

  return await unstable_cache(
    async () => {
      return db.marketingAssetTag.findMany({
        orderBy: { name: "asc" },
      })
    },
    ["marketing-asset-tags"],
    {
      revalidate: 60,
      tags: ["marketing-assets", "marketing-asset-tags"],
    }
  )()
}

export async function getMarketingAssets(input: GetMarketingAssetsSchema) {
  await requirePermission("marketing-assets:manage")

  return await unstable_cache(
    async () => {
      const offset = (input.page - 1) * input.per_page
      const where: Record<string, unknown> = {}
      const andFilters: Record<string, unknown>[] = []

      if (input.search) {
        andFilters.push({
          OR: [
            {
              title: {
                contains: input.search,
                mode: "insensitive",
              },
            },
            {
              description: {
                contains: input.search,
                mode: "insensitive",
              },
            },
            {
              tags: {
                some: {
                  tag: {
                    name: {
                      contains: input.search,
                      mode: "insensitive",
                    },
                  },
                },
              },
            },
          ],
        })
      }

      if (input.type) {
        andFilters.push({ type: input.type })
      }

      if (input.isActive !== undefined) {
        andFilters.push({ isActive: input.isActive })
      }

      if (andFilters.length > 0) {
        where.AND = andFilters
      }

      const [rows, totalCount] = await Promise.all([
        db.marketingAsset.findMany({
          where,
          include: {
            createdBy: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
            tags: {
              include: {
                tag: true,
              },
            },
            interactions: {
              select: { id: true },
            },
          },
          orderBy: { createdAt: "desc" },
          skip: offset,
          take: input.per_page,
        }),
        db.marketingAsset.count({ where }),
      ])

      const data: MarketingAssetRow[] = rows.map((row) => ({
        id: row.id,
        title: row.title,
        description: row.description,
        type: row.type,
        isActive: row.isActive,
        url: row.url,
        thumbnailUrl: row.thumbnailUrl,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        createdBy: row.createdBy,
        tags: row.tags.map((t) => t.tag),
        interactionsCount: row.interactions.length,
      }))

      const pageCount = Math.ceil(totalCount / input.per_page)
      return { data, totalCount, pageCount }
    },
    [JSON.stringify(input)],
    {
      revalidate: 10,
      tags: ["marketing-assets"],
    }
  )()
}

export async function getMarketingAssetById(id: string) {
  await requirePermission("marketing-assets:manage")

  return await unstable_cache(
    async () => {
      const row = await db.marketingAsset.findUnique({
        where: { id },
        include: {
          tags: {
            include: {
              tag: true,
            },
          },
        },
      })

      if (!row) {
        return null
      }

      return {
        id: row.id,
        title: row.title ?? "",
        description: row.description,
        type: row.type,
        isActive: row.isActive,
        url: row.url,
        thumbnailUrl: row.thumbnailUrl,
        tagIds: row.tags.map((t) => t.tagId),
      }
    },
    [`marketing-asset-${id}`],
    {
      revalidate: 30,
      tags: ["marketing-assets", `marketing-asset-${id}`],
    }
  )()
}
