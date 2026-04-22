"use server"

import { unstable_cache } from "next/cache"
import { auth } from "@/auth"

import type { StockRequestTableContext } from "./types"
import type { GetStockRequestsSchema } from "./validations"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { hasPermission } from "@/lib/rbac"

import { getCurrentWarehouseId } from "./warehouse-utils"

// Utility function to convert string or array to array
function parseFilterValue(value: string | string[] | undefined): string[] {
  if (!value) return []
  if (Array.isArray(value)) return value
  return value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean)
}

// Generic function to get stock requests based on context
const getStockRequestsByContext = unstable_cache(
  async (
    input: GetStockRequestsSchema,
    context: StockRequestTableContext,
    warehouseId?: number
  ) => {
    try {
      const offset = (input.page - 1) * input.perPage

      const where: any = {}
      const filters: any[] = []

      // Context-specific filtering
      if (context === "warehouse" && warehouseId) {
        // For warehouse context, show INCOMING requests TO this warehouse
        // These are requests where OTHER warehouses are requesting stock FROM this warehouse
        console.log(
          `[WAREHOUSE FILTER] Filtering INCOMING requests for warehouse ${warehouseId}`
        )
        filters.push({
          sourceWarehouseId: warehouseId,
        })
      }
      // For admin context, show all requests (no additional filter needed)
      console.log(
        `[QUERY CONTEXT] Context: ${context}, WarehouseId: ${warehouseId}, Filters:`,
        filters
      )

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

      // Requesting warehouse filter (admin can filter by specific warehouse)
      if (input.requestingWarehouse) {
        const warehouseValues = parseFilterValue(input.requestingWarehouse)
        if (warehouseValues.length > 0) {
          filters.push({
            requestingWarehouse: {
              name: {
                in: warehouseValues,
              },
            },
          })
        }
      }

      // Source warehouse filter
      if (input.sourceWarehouse) {
        const sourceWarehouseValues = parseFilterValue(input.sourceWarehouse)
        if (sourceWarehouseValues.length > 0) {
          filters.push({
            sourceWarehouse: {
              name: {
                in: sourceWarehouseValues,
              },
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
          } else if (id === "requestingWarehouse") {
            orderBy.push({
              requestingWarehouse: {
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
  ["stock-requests"],
  {
    tags: ["stock-requests"],
    revalidate: 30,
  }
)

// Warehouse-specific cache function for incoming requests
const getWarehouseIncomingStockRequests = async (
  input: GetStockRequestsSchema,
  warehouseId: number
) => {
  return unstable_cache(
    async () => {
      return getStockRequestsByContext(input, "warehouse", warehouseId)
    },
    [`warehouse-${warehouseId}-incoming-stock-requests`, JSON.stringify(input)],
    {
      tags: ["stock-requests", `warehouse-${warehouseId}-incoming-requests`],
      revalidate: 30,
    }
  )()
}

// Get stock requests for admin or warehouse context
export async function getStockRequests(
  input: GetStockRequestsSchema,
  context: StockRequestTableContext = "admin",
  warehouseId?: number
) {
  await requirePermission("stock-requests:view")

  const session = await auth()
  if (!session?.user?.id) {
    throw new Error("Not authenticated")
  }

  // Role-based access control
  if (context === "warehouse") {
    if (!warehouseId) {
      // Get warehouse ID from user's assignment
      try {
        warehouseId = await getCurrentWarehouseId()
      } catch (_error) {
        throw new Error("User is not assigned to any warehouse")
      }
    }

    // Verify user has access to this warehouse
    const userWarehouse = await db.warehouse.findFirst({
      where: {
        id: warehouseId,
        managers: {
          some: { id: session.user.id },
        },
      },
    })

    if (!userWarehouse) {
      throw new Error("User does not have access to this warehouse")
    }

    // Use warehouse-specific cache function for incoming requests
    return getWarehouseIncomingStockRequests(input, warehouseId)
  } else {
    // For admin context, verify user has admin privileges
    const isAdmin = await hasPermission(
      session.user.id,
      "dashboard:admin:access"
    )

    if (!isAdmin) {
      throw new Error("Unauthorized - Admin access required")
    }

    // Use general cache function for admin
    return getStockRequestsByContext(input, context, warehouseId)
  }
}

// Get stock request status counts based on context
const getStockRequestStatusCountsByContext = unstable_cache(
  async (context: StockRequestTableContext, warehouseId?: number) => {
    try {
      const where: any = {}

      if (context === "warehouse" && warehouseId) {
        where.requestingWarehouseId = warehouseId
        console.log(`[STATUS COUNTS] Filtering for warehouse ${warehouseId}`)
      }

      console.log(`[STATUS COUNTS] Where clause:`, where)

      const counts = await db.stockRequest.groupBy({
        by: ["status"],
        where,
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

export async function getStockRequestStatusCounts(
  context: StockRequestTableContext = "admin",
  warehouseId?: number
) {
  await requirePermission("stock-requests:view")

  const session = await auth()
  if (!session?.user?.id) {
    throw new Error("Not authenticated")
  }

  if (context === "warehouse" && warehouseId) {
    // Use warehouse-specific cache for status counts
    return unstable_cache(
      async () => {
        return getStockRequestStatusCountsByContext(context, warehouseId)
      },
      [`warehouse-${warehouseId}-status-counts`],
      {
        tags: [
          "stock-request-status-counts",
          `warehouse-${warehouseId}-incoming-requests`,
        ],
        revalidate: 60,
      }
    )()
  }

  return getStockRequestStatusCountsByContext(context, warehouseId)
}

// Get stock request priority counts based on context
const getStockRequestPriorityCountsByContext = unstable_cache(
  async (context: StockRequestTableContext, warehouseId?: number) => {
    try {
      const where: any = {}

      if (context === "warehouse" && warehouseId) {
        where.requestingWarehouseId = warehouseId
      }

      const counts = await db.stockRequest.groupBy({
        by: ["priority"],
        where,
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

export async function getStockRequestPriorityCounts(
  context: StockRequestTableContext = "admin",
  warehouseId?: number
) {
  await requirePermission("stock-requests:view")

  const session = await auth()
  if (!session?.user?.id) {
    throw new Error("Not authenticated")
  }

  if (context === "warehouse" && warehouseId) {
    // Use warehouse-specific cache for priority counts
    return unstable_cache(
      async () => {
        return getStockRequestPriorityCountsByContext(context, warehouseId)
      },
      [`warehouse-${warehouseId}-priority-counts`],
      {
        tags: [
          "stock-request-priority-counts",
          `warehouse-${warehouseId}-incoming-requests`,
        ],
        revalidate: 60,
      }
    )()
  }

  return getStockRequestPriorityCountsByContext(context, warehouseId)
}

// Get stock request source type counts based on context
const getStockRequestSourceTypeCountsByContext = unstable_cache(
  async (context: StockRequestTableContext, warehouseId?: number) => {
    try {
      const where: any = {}

      if (context === "warehouse" && warehouseId) {
        where.requestingWarehouseId = warehouseId
      }

      const counts = await db.stockRequest.groupBy({
        by: ["sourceType"],
        where,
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

export async function getStockRequestSourceTypeCounts(
  context: StockRequestTableContext = "admin",
  warehouseId?: number
) {
  await requirePermission("stock-requests:view")

  const session = await auth()
  if (!session?.user?.id) {
    throw new Error("Not authenticated")
  }

  if (context === "warehouse" && warehouseId) {
    // Use warehouse-specific cache for source type counts
    return unstable_cache(
      async () => {
        return getStockRequestSourceTypeCountsByContext(context, warehouseId)
      },
      [`warehouse-${warehouseId}-source-type-counts`],
      {
        tags: [
          "stock-request-source-type-counts",
          `warehouse-${warehouseId}-incoming-requests`,
        ],
        revalidate: 60,
      }
    )()
  }

  return getStockRequestSourceTypeCountsByContext(context, warehouseId)
}

// Get requesting warehouses for filter options (context-aware)
export async function getRequestingWarehouses() {
  await requirePermission("stock-requests:view")

  const session = await auth()
  if (!session?.user?.id) {
    throw new Error("Not authenticated")
  }

  try {
    const where: any = {
      stockRequestsRequesting: {
        some: {},
      },
    }

    // For warehouse context, we might want to filter or modify the query
    // For now, return all warehouses that have made requests

    const warehouses = await db.warehouse.findMany({
      select: {
        id: true,
        name: true,
        city: true,
      },
      where,
      orderBy: {
        name: "asc",
      },
    })

    return warehouses
  } catch (error) {
    console.error("Error fetching requesting warehouses:", error)
    return []
  }
}

// Get source warehouses for filter options (context-aware)
export async function getSourceWarehouses(
  context: StockRequestTableContext = "admin"
) {
  await requirePermission("stock-requests:view")

  const session = await auth()
  if (!session?.user?.id) {
    throw new Error("Not authenticated")
  }

  try {
    const where: any = {
      stockRequestsSource: {
        some: {},
      },
    }

    // For warehouse context, exclude the current warehouse
    // (a warehouse can't request stock from itself)
    if (context === "warehouse") {
      const currentWarehouse = await getCurrentWarehouseId()
      if (currentWarehouse) {
        where.id = {
          not: currentWarehouse,
        }
      }
    }

    const warehouses = await db.warehouse.findMany({
      select: {
        id: true,
        name: true,
        city: true,
      },
      where,
      orderBy: {
        name: "asc",
      },
    })

    return warehouses
  } catch (error) {
    console.error("Error fetching source warehouses:", error)
    return []
  }
}

// Get single stock request by ID with access control
export async function getStockRequestById(
  id: string,
  context: StockRequestTableContext = "admin"
) {
  await requirePermission("stock-requests:view")

  const session = await auth()
  if (!session?.user?.id) {
    throw new Error("Not authenticated")
  }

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

    if (!stockRequest) {
      return null
    }

    // Role-based access control
    if (context === "warehouse") {
      // For warehouse context, ensure user can only access INCOMING requests TO their warehouse
      // These are requests where their warehouse is the SOURCE (being asked to provide stock)
      const userWarehouse = await db.warehouse.findFirst({
        where: {
          managers: {
            some: { id: session.user.id },
          },
        },
      })

      if (
        !userWarehouse ||
        stockRequest.sourceWarehouseId !== userWarehouse.id
      ) {
        throw new Error(
          "Access denied - Request not assigned to your warehouse as source"
        )
      }
    } else {
      // For admin context, verify user has admin privileges
      const isAdmin = await hasPermission(
        session.user.id,
        "dashboard:admin:access"
      )

      if (!isAdmin) {
        throw new Error("Unauthorized - Admin access required")
      }
    }

    return stockRequest
  } catch (error) {
    console.error("Error fetching stock request by ID:", error)
    if (error instanceof Error && error.message.includes("Access denied")) {
      throw error
    }
    return null
  }
}
