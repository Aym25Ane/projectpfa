"use server"

import type { GetTicketsSchema } from "./validations"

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

export async function getTickets(
  input: GetTicketsSchema,
  filterUserId?: string,
  isAdminContext = false
) {
  await requirePermission("support:view")

  return await unstable_cache(
    async () => {
      try {
        const offset = (input.page - 1) * input.per_page

        const where: any = {}
        const filters: any[] = []

        // Add user filter if provided (for user-specific context)
        if (filterUserId && !isAdminContext) {
          filters.push({
            userId: filterUserId,
          })
        }

        // Search filter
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
                description: {
                  contains: input.search,
                  mode: "insensitive" as const,
                },
              },
              {
                id: {
                  contains: input.search,
                  mode: "insensitive" as const,
                },
              },
              {
                user: {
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
                  ],
                },
              },
            ],
          })
        }

        // Status filter
        if (input.status && input.status.length > 0) {
          const statusValues = parseFilterValue(input.status)
          if (statusValues.length > 0) {
            filters.push({
              status: {
                in: statusValues,
              },
            })
          }
        }

        // Priority filter
        if (input.priority && input.priority.length > 0) {
          const priorityValues = parseFilterValue(input.priority)
          if (priorityValues.length > 0) {
            filters.push({
              priority: {
                in: priorityValues,
              },
            })
          }
        }

        // Category filter
        if (input.category && input.category.length > 0) {
          const categoryValues = parseFilterValue(input.category)
          if (categoryValues.length > 0) {
            filters.push({
              category: {
                in: categoryValues,
              },
            })
          }
        }

        // Assigned to filter
        if (input.assignedTo && input.assignedTo.length > 0) {
          const assignedToValues = parseFilterValue(input.assignedTo)
          if (assignedToValues.length > 0) {
            filters.push({
              assignedToId: {
                in: assignedToValues,
              },
            })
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
            if (!id || id.trim() === "") continue

            const desc = direction === "desc"

            if (id === "user") {
              orderBy.push({
                user: {
                  firstName: desc ? "desc" : "asc",
                },
              })
            } else if (id === "assignedTo") {
              orderBy.push({
                assignedTo: {
                  firstName: desc ? "desc" : "asc",
                },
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
          db.supportTicket.findMany({
            where,
            include: {
              user: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  email: true,
                },
              },
              assignedTo: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  email: true,
                },
              },
              messages: {
                take: 1,
                orderBy: { createdAt: "desc" },
                include: {
                  author: {
                    select: {
                      id: true,
                      firstName: true,
                      lastName: true,
                      email: true,
                    },
                  },
                },
              },
              _count: {
                select: {
                  messages: true,
                },
              },
            },
            orderBy,
            skip: offset,
            take: input.per_page,
          }),
          db.supportTicket.count({ where }),
        ])

        const pageCount = Math.ceil(total / input.per_page)
        return { data, pageCount, totalCount: total }
      } catch (error) {
        console.error("Error fetching tickets:", error)
        return { data: [], pageCount: 0, totalCount: 0 }
      }
    },
    [JSON.stringify(input), filterUserId || "all", isAdminContext.toString()],
    {
      revalidate: 1,
      tags: ["tickets"],
    }
  )()
}

export async function getTicketStatusCounts(
  filterUserId?: string,
  isAdminContext = false
) {
  await requirePermission("support:view")

  return unstable_cache(
    async () => {
      try {
        const where: any = {}
        if (filterUserId && !isAdminContext) {
          where.userId = filterUserId
        }

        const counts = await db.supportTicket.groupBy({
          by: ["status"],
          where,
          _count: {
            status: true,
          },
        })

        return counts.reduce(
          (acc, { status, _count }) => {
            acc[status.toLowerCase()] = _count.status
            return acc
          },
          {} as Record<string, number>
        )
      } catch (error) {
        console.error("Error fetching ticket status counts:", error)
        return {}
      }
    },
    ["ticket-status-counts", filterUserId || "all", isAdminContext.toString()],
    {
      revalidate: 60,
      tags: ["tickets"],
    }
  )()
}

export async function getTicketPriorityCounts(
  filterUserId?: string,
  isAdminContext = false
) {
  await requirePermission("support:view")

  return unstable_cache(
    async () => {
      try {
        const where: any = {}
        if (filterUserId && !isAdminContext) {
          where.userId = filterUserId
        }

        const counts = await db.supportTicket.groupBy({
          by: ["priority"],
          where,
          _count: {
            priority: true,
          },
        })

        return counts.reduce(
          (acc, { priority, _count }) => {
            acc[priority.toLowerCase()] = _count.priority
            return acc
          },
          {} as Record<string, number>
        )
      } catch (error) {
        console.error("Error fetching ticket priority counts:", error)
        return {}
      }
    },
    [
      "ticket-priority-counts",
      filterUserId || "all",
      isAdminContext.toString(),
    ],
    {
      revalidate: 60,
      tags: ["tickets"],
    }
  )()
}

export async function getAssignableUsers() {
  await requirePermission("support:view")

  return unstable_cache(
    async () => {
      try {
        const users = await db.user.findMany({
          where: {
            userRoles: {
              some: {
                role: {
                  permissions: {
                    some: {
                      permission: {
                        name: "support:manage",
                      },
                    },
                  },
                },
              },
            },
          },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
          orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
        })

        return users.map((user) => ({
          id: user.id,
          name: `${user.firstName} ${user.lastName}`,
          email: user.email,
        }))
      } catch (error) {
        console.error("Error fetching assignable users:", error)
        return []
      }
    },
    ["assignable-users"],
    {
      revalidate: 300,
      tags: ["users"],
    }
  )()
}

export async function getTicketById(id: string, filterUserId?: string) {
  await requirePermission("support:view")

  return await unstable_cache(
    async () => {
      try {
        const where: any = { id }

        // If not admin context, restrict to user's own tickets
        if (filterUserId) {
          where.userId = filterUserId
        }

        const ticket = await db.supportTicket.findUnique({
          where,
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
            assignedTo: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
            messages: {
              include: {
                author: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    email: true,
                  },
                },
              },
              orderBy: { createdAt: "asc" },
            },
          },
        })

        return ticket
      } catch (error) {
        console.error("Error fetching ticket by ID:", error)
        return null
      }
    },
    [`ticket-${id}`, filterUserId || "admin"],
    {
      revalidate: 60,
      tags: ["tickets", `ticket-${id}`],
    }
  )()
}
