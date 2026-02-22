"use server"

import type { ReturnBatchWithRelations } from "../types"
import type { GetReturnBatchesSchema } from "./validations"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

// Utility function to convert string or array to array
function parseFilterValue(value: string | string[] | undefined): string[] {
  if (!value) return []
  if (Array.isArray(value)) return value
  // Handle comma-separated strings
  return value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean)
}

export async function getReturnBatches(input: GetReturnBatchesSchema) {
  await requirePermission("returns:view")

  return await unstable_cache(
    async () => {
      try {
        const offset = (input.page - 1) * input.per_page

        const where: any = {}
        const filters: any[] = []

        // Apply basic filters
        if (input.adminId) {
          const adminValues = parseFilterValue(input.adminId)
          if (adminValues.length > 0) {
            filters.push({
              adminId: {
                in: adminValues,
              },
            })
          }
        }

        // Combined search for admin name and notes
        if (input.search) {
          filters.push({
            OR: [
              {
                admin: {
                  OR: [
                    {
                      firstName: {
                        contains: input.search,
                        mode: "insensitive" as const,
                      },
                    },
                    {
                      lastName: {
                        contains: input.search,
                        mode: "insensitive" as const,
                      },
                    },
                    {
                      email: {
                        contains: input.search,
                        mode: "insensitive" as const,
                      },
                    },
                  ],
                },
              },
              {
                notes: {
                  contains: input.search,
                  mode: "insensitive" as const,
                },
              },
            ],
          })
        }

        // Date range filter
        if (input.createdAt && input.createdAt.length > 0) {
          const dateFilter: any = {}

          // Handle start date
          if (input.createdAt[0]) {
            const startDate = new Date(parseInt(input.createdAt[0]))

            if (!isNaN(startDate.getTime())) {
              startDate.setHours(0, 0, 0, 0)
              dateFilter.gte = startDate
            }
          }

          // Handle end date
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
            // Parse sort string format: "columnId.desc" or "columnId.asc"
            const [id, direction] = sortItem.split(".")

            // Skip if id is empty or undefined
            if (!id || id.trim() === "") {
              continue
            }

            const desc = direction === "desc"

            if (id === "admin") {
              // Special handling for admin sorting (by name)
              orderBy.push({
                admin: {
                  firstName: desc ? "desc" : "asc",
                },
              })
            } else if (id === "search") {
              // For search column, sort by createdAt
              orderBy.push({
                createdAt: desc ? "desc" : "asc",
              })
            } else {
              orderBy.push({
                [id]: desc ? "desc" : "asc",
              })
            }
          }
        }

        // If no valid sorts were found, use default
        if (orderBy.length === 0) {
          orderBy.push({ createdAt: "desc" })
        }

        const [data, total] = await Promise.all([
          db.returnBatch.findMany({
            where,
            include: {
              admin: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  email: true,
                },
              },
              returns: {
                include: {
                  purchase: {
                    include: {
                      product: {
                        select: {
                          id: true,
                          name: true,
                          code: true,
                        },
                      },
                      productVariantAssignment: {
                        include: {
                          productVariant: {
                            include: {
                              color: true,
                              size: true,
                              customType: true,
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
              _count: {
                select: {
                  returns: true,
                },
              },
            },
            orderBy,
            skip: offset,
            take: input.per_page,
          }),
          db.returnBatch.count({ where }),
        ])

        const pageCount = Math.ceil(total / input.per_page)
        return {
          data: data as ReturnBatchWithRelations[],
          pageCount,
          totalCount: total,
        }
      } catch (error) {
        console.error("Error fetching return batches:", error)
        return { data: [], pageCount: 0, totalCount: 0 }
      }
    },
    [JSON.stringify(input)],
    {
      revalidate: 1,
      tags: ["return-batches"],
    }
  )()
}

export async function getReturnBatchAdminCounts() {
  await requirePermission("returns:view")

  return unstable_cache(
    async () => {
      try {
        const counts = await db.returnBatch.groupBy({
          by: ["adminId"],
          _count: {
            adminId: true,
          },
        })

        // Get admin names
        const adminIds = counts.map((c) => c.adminId)
        const admins = await db.user.findMany({
          where: {
            id: {
              in: adminIds,
            },
          },
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        })

        const adminMap = admins.reduce(
          (acc, admin) => {
            acc[admin.id] = `${admin.firstName} ${admin.lastName}`
            return acc
          },
          {} as Record<string, string>
        )

        // Return both name-based and ID-based mappings
        const result = {
          byName: {} as Record<string, number>,
          byId: {} as Record<string, string>, // maps ID to name
        }

        counts.forEach(({ adminId, _count }) => {
          const adminName = adminMap[adminId] || `Admin ${adminId}`
          result.byName[adminName] = _count.adminId
          result.byId[adminId] = adminName
        })

        return result
      } catch (error) {
        console.error("Error fetching return batch admin counts:", error)
        return { byName: {}, byId: {} }
      }
    },
    ["return-batch-admin-counts"],
    {
      revalidate: 300, // 5 minutes
      tags: ["return-batch-admin-counts"],
    }
  )()
}
