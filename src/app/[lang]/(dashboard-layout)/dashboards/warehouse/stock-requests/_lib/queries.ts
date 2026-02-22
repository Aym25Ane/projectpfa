"use server"

import { unstable_cache } from "next/cache"
import { auth } from "@/auth"

import type { GetStockRequestsSchema } from "./validations"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

// Get current user's warehouse (for warehouse managers)
export async function getCurrentUserWarehouse() {
  await requirePermission("stock-requests:view")

  const session = await auth()
  if (!session?.user?.id) {
    throw new Error("Not authenticated")
  }

  try {
    const warehouse = await db.warehouse.findFirst({
      where: {
        managers: {
          some: { id: session.user.id },
        },
      },
      select: {
        id: true,
        name: true,
        address: true,
        city: true,
      },
    })

    return warehouse
  } catch (error) {
    console.error("Error fetching user warehouse:", error)
    return null
  }
}

// Utility function to convert string or array to array
function parseFilterValue(value: string | string[] | undefined): string[] {
  if (!value) return []
  if (Array.isArray(value)) return value
  return value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean)
}

// Get stock requests for a specific warehouse
const getStockRequestsForWarehouse = unstable_cache(
  async (warehouseId: number, input: GetStockRequestsSchema) => {
    try {
      const offset = (input.page - 1) * input.perPage

      const where: any = {
        requestingWarehouseId: warehouseId,
      }
      const filters: any[] = []

      // Apply basic filters
      if (input.requestNumber) {
        filters.push({
          requestNumber: {
            contains: input.requestNumber,
            mode: "insensitive" as const,
          },
        })
      }

      // Combined search for request number and notes
      if (input.search) {
        filters.push({
          OR: [
            {
              requestNumber: {
                contains: input.search,
                mode: "insensitive" as const,
              },
            },
            {
              requestNotes: {
                contains: input.search,
                mode: "insensitive" as const,
              },
            },
            {
              adminNotes: {
                contains: input.search,
                mode: "insensitive" as const,
              },
            },
          ],
        })
      }

      // Status filter
      if (input.status) {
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
      if (input.priority) {
        const priorityValues = parseFilterValue(input.priority)
        if (priorityValues.length > 0) {
          filters.push({
            priority: {
              in: priorityValues,
            },
          })
        }
      }

      // Source type filter
      if (input.sourceType) {
        const sourceTypeValues = parseFilterValue(input.sourceType)
        if (sourceTypeValues.length > 0) {
          filters.push({
            sourceType: {
              in: sourceTypeValues,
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
        const sortItems = Array.isArray(input.sort) ? input.sort : [input.sort]
        for (const sortItem of sortItems) {
          const [id, direction] = sortItem.split(".")
          if (!id || id.trim() === "") continue

          const desc = direction === "desc"

          if (id === "requester") {
            orderBy.push({
              requester: {
                firstName: desc ? "desc" : "asc",
              },
            })
          } else if (id === "sourceWarehouse") {
            orderBy.push({
              sourceWarehouse: {
                name: desc ? "desc" : "asc",
              },
            })
          } else if (id === "search") {
            orderBy.push({
              requestNumber: desc ? "desc" : "asc",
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
        db.stockRequest.findMany({
          where,
          include: {
            requester: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
            sourceWarehouse: {
              select: {
                id: true,
                name: true,
                city: true,
              },
            },
            requestingWarehouse: {
              select: {
                id: true,
                name: true,
                city: true,
              },
            },
            reviewer: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
            items: {
              select: {
                id: true,
                requestedQuantity: true,
                approvedQuantity: true,
                productVariantAssignment: {
                  select: {
                    id: true,
                    product: {
                      select: {
                        id: true,
                        name: true,
                      },
                    },
                    productVariant: {
                      select: {
                        id: true,
                        name: true,
                        sku: true,
                      },
                    },
                  },
                },
              },
            },
          },
          orderBy,
          skip: offset,
          take: input.perPage,
        }),
        db.stockRequest.count({ where }),
      ])

      const pageCount = Math.ceil(total / input.perPage)
      return { data, pageCount, totalCount: total }
    } catch (error) {
      console.error("Error fetching stock requests:", error)
      return { data: [], pageCount: 0, totalCount: 0 }
    }
  },
  ["warehouse-stock-requests"],
  {
    tags: ["stock-requests"],
    revalidate: 30,
  }
)

// Get all stock requests for current warehouse
export async function getStockRequests(input: GetStockRequestsSchema) {
  await requirePermission("stock-requests:view")

  const warehouse = await getCurrentUserWarehouse()

  if (!warehouse) {
    return { data: [], pageCount: 0, totalCount: 0 }
  }

  return getStockRequestsForWarehouse(warehouse.id, input)
}

// Get stock request status counts for a specific warehouse
const getStockRequestStatusCountsForWarehouse = unstable_cache(
  async (warehouseId: number) => {
    try {
      const counts = await db.stockRequest.groupBy({
        by: ["status"],
        where: {
          requestingWarehouseId: warehouseId,
        },
        _count: {
          status: true,
        },
      })

      return counts.reduce(
        (acc, { status, _count }) => {
          acc[status] = _count.status
          return acc
        },
        {} as Record<string, number>
      )
    } catch (error) {
      console.error("Error fetching stock request status counts:", error)
      return {}
    }
  },
  ["stock-request-status-counts"],
  {
    revalidate: 60,
    tags: ["stock-request-status-counts"],
  }
)

export async function getStockRequestStatusCounts() {
  await requirePermission("stock-requests:view")

  const warehouse = await getCurrentUserWarehouse()
  if (!warehouse) return {}

  return getStockRequestStatusCountsForWarehouse(warehouse.id)
}

// Get stock request priority counts for a specific warehouse
const getStockRequestPriorityCountsForWarehouse = unstable_cache(
  async (warehouseId: number) => {
    try {
      const counts = await db.stockRequest.groupBy({
        by: ["priority"],
        where: {
          requestingWarehouseId: warehouseId,
        },
        _count: {
          priority: true,
        },
      })

      return counts.reduce(
        (acc, { priority, _count }) => {
          acc[priority] = _count.priority
          return acc
        },
        {} as Record<string, number>
      )
    } catch (error) {
      console.error("Error fetching stock request priority counts:", error)
      return {}
    }
  },
  ["stock-request-priority-counts"],
  {
    revalidate: 60,
    tags: ["stock-request-priority-counts"],
  }
)

export async function getStockRequestPriorityCounts() {
  await requirePermission("stock-requests:view")

  const warehouse = await getCurrentUserWarehouse()
  if (!warehouse) return {}

  return getStockRequestPriorityCountsForWarehouse(warehouse.id)
}

// Get stock request source type counts for a specific warehouse
const getStockRequestSourceTypeCountsForWarehouse = unstable_cache(
  async (warehouseId: number) => {
    try {
      const counts = await db.stockRequest.groupBy({
        by: ["sourceType"],
        where: {
          requestingWarehouseId: warehouseId,
        },
        _count: {
          sourceType: true,
        },
      })

      return counts.reduce(
        (acc, { sourceType, _count }) => {
          acc[sourceType] = _count.sourceType
          return acc
        },
        {} as Record<string, number>
      )
    } catch (error) {
      console.error("Error fetching stock request source type counts:", error)
      return {}
    }
  },
  ["stock-request-source-type-counts"],
  {
    revalidate: 60,
    tags: ["stock-request-source-type-counts"],
  }
)

export async function getStockRequestSourceTypeCounts() {
  await requirePermission("stock-requests:view")

  const warehouse = await getCurrentUserWarehouse()
  if (!warehouse) return {}

  return getStockRequestSourceTypeCountsForWarehouse(warehouse.id)
}

// Get single stock request by ID
export async function getStockRequestById(id: string) {
  await requirePermission("stock-requests:view")

  try {
    const stockRequest = await db.stockRequest.findUnique({
      where: {
        id: id,
      },
      include: {
        requester: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        sourceWarehouse: {
          select: {
            id: true,
            name: true,
            city: true,
          },
        },
        requestingWarehouse: {
          select: {
            id: true,
            name: true,
            city: true,
          },
        },
        reviewer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        items: {
          include: {
            productVariantAssignment: {
              include: {
                product: {
                  select: {
                    id: true,
                    name: true,
                    code: true,
                    images: true,
                  },
                },
                productVariant: {
                  include: {
                    color: {
                      select: {
                        id: true,
                        name: true,
                        hexCode: true,
                      },
                    },
                    size: {
                      select: {
                        id: true,
                        name: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    })

    return stockRequest
  } catch (error) {
    console.error("Error fetching stock request by ID:", error)
    return null
  }
}
