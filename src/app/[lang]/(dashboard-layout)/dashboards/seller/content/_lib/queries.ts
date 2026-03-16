"use server"

import { auth } from "@/auth"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

export type SellerContentItem = {
  id: string
  type: string
  title: string
  summary: string | null
  body: string | null
  videoUrl: string | null
  coverImage: string | null
  isPinned: boolean
  createdAt: Date
  updatedAt: Date
  author: {
    id: string
    firstName: string | null
    lastName: string | null
  }
  isRead: boolean
}

export async function getSellerContentFeed(input?: {
  type?: string
}): Promise<SellerContentItem[]> {
  await requirePermission("content:view")

  const session = await auth()
  const userId = session?.user?.id

  return await unstable_cache(
    async () => {
      try {
        const where: any = {
          status: "PUBLISHED",
        }

        if (input?.type && input.type !== "ALL") {
          where.type = input.type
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
    [`seller-content-feed-${userId}-${input?.type ?? "ALL"}`],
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
