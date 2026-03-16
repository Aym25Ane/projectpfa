"use server"

import type { GetContentSchema } from "./validations"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

// Utility function to convert string or array to array
function parseFilterValue(value: string | string[] | undefined): string[] {
  if (!value) return []
  if (Array.isArray(value)) return value
  return value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean)
}

export async function getContent(input: GetContentSchema) {
  await requirePermission("content:view")

  return await unstable_cache(
    async () => {
      try {
        const offset = (input.page - 1) * input.per_page

        const where: any = {}
        const filters: any[] = []

        // Search by title or summary
        if (input.search) {
          filters.push({
            OR: [
              {
                title: {
                  contains: input.search,
                  mode: "insensitive" as const,
                },
              },
              {
                summary: {
                  contains: input.search,
                  mode: "insensitive" as const,
                },
              },
            ],
          })
        }

        // Content type filter
        if (input.type !== undefined) {
          const typeValues = parseFilterValue(input.type)
          if (typeValues.length > 0) {
            filters.push({
              type: { in: typeValues },
            })
          }
        }

        // Status filter
        if (input.status !== undefined) {
          const statusValues = parseFilterValue(input.status)
          if (statusValues.length > 0) {
            filters.push({
              status: { in: statusValues },
            })
          }
        }

        // Pinned filter
        if (input.isPinned !== undefined) {
          const pinnedValues = parseFilterValue(input.isPinned)
          if (pinnedValues.length > 0) {
            if (pinnedValues.length === 1) {
              filters.push({
                isPinned: pinnedValues[0] === "true",
              })
            }
          }
        }

        // Date range filter
        if (input.createdAt && input.createdAt.length > 0) {
          const dateFilter: any = {}

          if (input.createdAt[0]) {
            const startDate = new Date(parseInt(input.createdAt[0]))
            if (!isNaN(startDate.getTime())) {
              startDate.setHours(0, 0, 0, 0)
              dateFilter.gte = startDate
            }
          }

          if (input.createdAt[1]) {
            const endDate = new Date(parseInt(input.createdAt[1]))
            if (!isNaN(endDate.getTime())) {
              endDate.setHours(23, 59, 59, 999)
              dateFilter.lte = endDate
            }
          }

          if (Object.keys(dateFilter).length > 0) {
            filters.push({ createdAt: dateFilter })
          }
        }

        if (filters.length > 0) {
          where.AND = filters
        }

        // Build orderBy
        const orderBy: any[] = []
        if (input.sort && input.sort.length > 0) {
          const sortItems = Array.isArray(input.sort)
            ? input.sort
            : [input.sort]
          for (const sortItem of sortItems) {
            const [id, direction] = sortItem.split(".")

            if (!id || id.trim() === "") {
              continue
            }

            const desc = direction === "desc"

            if (id === "search") {
              orderBy.push({
                title: desc ? "desc" : "asc",
              })
            } else if (id === "author") {
              orderBy.push({
                author: { firstName: desc ? "desc" : "asc" },
              })
            } else {
              orderBy.push({
                [id]: desc ? "desc" : "asc",
              })
            }
          }
        }

        if (orderBy.length === 0) {
          orderBy.push({ createdAt: "desc" })
        }

        const [data, total] = await Promise.all([
          db.content.findMany({
            where,
            include: {
              author: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  email: true,
                },
              },
              _count: {
                select: {
                  readReceipts: true,
                },
              },
            },
            orderBy,
            skip: offset,
            take: input.per_page,
          }),
          db.content.count({ where }),
        ])

        const pageCount = Math.ceil(total / input.per_page)
        return { data, pageCount, totalCount: total }
      } catch (error) {
        console.error("Error fetching content:", error)
        return { data: [], pageCount: 0, totalCount: 0 }
      }
    },
    [JSON.stringify(input)],
    {
      revalidate: 1,
      tags: ["content"],
    }
  )()
}

export type ContentStats = {
  total: number
  published: number
  draft: number
  pinned: number
}

export async function getContentStats(): Promise<ContentStats> {
  await requirePermission("content:view")

  return await unstable_cache(
    async () => {
      try {
        const [total, published, draft, pinned] = await Promise.all([
          db.content.count(),
          db.content.count({ where: { status: "PUBLISHED" } }),
          db.content.count({ where: { status: "DRAFT" } }),
          db.content.count({ where: { isPinned: true } }),
        ])

        return { total, published, draft, pinned }
      } catch (error) {
        console.error("Error fetching content stats:", error)
        return { total: 0, published: 0, draft: 0, pinned: 0 }
      }
    },
    ["content-stats"],
    {
      revalidate: 1,
      tags: ["content"],
    }
  )()
}

export async function getContentById(id: string) {
  await requirePermission("content:view")

  return await unstable_cache(
    async () => {
      try {
        const content = await db.content.findUnique({
          where: { id },
          include: {
            author: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
            _count: {
              select: {
                readReceipts: true,
              },
            },
          },
        })

        return content
      } catch (error) {
        console.error("Error fetching content by id:", error)
        return null
      }
    },
    [`content-${id}`],
    {
      revalidate: 60,
      tags: ["content", `content-${id}`],
    }
  )()
}
