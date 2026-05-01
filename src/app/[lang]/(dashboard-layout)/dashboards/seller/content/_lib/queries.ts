"use server"

import { auth } from "@/auth"

import type { SellerContentBanner, SellerContentItem } from "./types"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

export async function getSellerContentFeed(input?: {
  type?: string
  search?: string
  unreadOnly?: boolean
}): Promise<SellerContentItem[]> {
  await requirePermission("content:view")

  const session = await auth()
  const userId = session?.user?.id

  const cacheKey = [
    "seller-content-feed",
    userId,
    input?.type ?? "ALL",
    input?.search ?? "",
    input?.unreadOnly ? "unread" : "",
  ].join("-")

  return await unstable_cache(
    async () => {
      try {
        const where: Record<string, unknown> = {
          status: "PUBLISHED",
        }

        if (input?.type && input.type !== "ALL") {
          where.type = input.type
        }

        if (input?.search && input.search.trim().length > 0) {
          const term = input.search.trim()
          where.OR = [
            { title: { contains: term, mode: "insensitive" } },
            { summary: { contains: term, mode: "insensitive" } },
          ]
        }

        if (input?.unreadOnly && userId) {
          where.readReceipts = {
            none: { userId },
          }
        }

        const content = await db.content.findMany({
          where,
          include: {
            author: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
            readReceipts: userId
              ? {
                  where: { userId },
                  select: { id: true },
                }
              : false,
          },
          orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
        })

        return content.map((item) => ({
          id: item.id,
          type: item.type,
          title: item.title,
          summary: item.summary,
          body: item.body,
          videoUrl: item.videoUrl,
          coverImage: item.coverImage,
          backgroundColor: item.backgroundColor,
          isPinned: item.isPinned,
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
          author: item.author,
          isRead: Array.isArray(item.readReceipts)
            ? item.readReceipts.length > 0
            : false,
        }))
      } catch (error) {
        console.error("Error fetching seller content feed:", error)
        return []
      }
    },
    [cacheKey],
    {
      revalidate: 30,
      tags: ["content", `seller-content-${userId}`],
    }
  )()
}

export async function getSellerContentById(
  id: string
): Promise<SellerContentItem | null> {
  await requirePermission("content:view")

  const session = await auth()
  const userId = session?.user?.id

  return await unstable_cache(
    async () => {
      try {
        const item = await db.content.findFirst({
          where: {
            id,
            status: "PUBLISHED",
          },
          include: {
            author: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
            readReceipts: userId
              ? {
                  where: { userId },
                  select: { id: true },
                }
              : false,
          },
        })

        if (!item) return null

        return {
          id: item.id,
          type: item.type,
          title: item.title,
          summary: item.summary,
          body: item.body,
          videoUrl: item.videoUrl,
          coverImage: item.coverImage,
          backgroundColor: item.backgroundColor,
          isPinned: item.isPinned,
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
          author: item.author,
          isRead: Array.isArray(item.readReceipts)
            ? item.readReceipts.length > 0
            : false,
        }
      } catch (error) {
        console.error("Error fetching content by id:", error)
        return null
      }
    },
    [`seller-content-${id}-${userId}`],
    {
      revalidate: 60,
      tags: ["content", `content-${id}`],
    }
  )()
}

export async function getSellerContentBanners(): Promise<
  SellerContentBanner[]
> {
  await requirePermission("content:view")

  return await unstable_cache(
    async () => {
      try {
        const banners = await db.banner.findMany({
          where: {
            isActive: true,
          },
          select: {
            id: true,
            title: true,
            description: true,
            imageUrl: true,
            backgroundColor: true,
            textColor: true,
            ctaLabel: true,
            ctaLink: true,
            priority: true,
            createdAt: true,
          },
          orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
          take: 3,
        })

        return banners.map((banner) => ({
          id: banner.id,
          title: banner.title,
          message: banner.description,
          imageUrl: banner.imageUrl,
          backgroundColor: banner.backgroundColor,
          textColor: banner.textColor,
          ctaLabel: banner.ctaLabel,
          ctaLink: banner.ctaLink,
          priority: banner.priority,
          createdAt: banner.createdAt,
        }))
      } catch (error) {
        console.error("Error fetching seller content banners:", error)
        return []
      }
    },
    ["seller-content-banners"],
    {
      revalidate: 30,
      tags: ["content", "seller-content-banners"],
    }
  )()
}
