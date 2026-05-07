"use server"

import { connection } from "next/server"

import type { GetOrdersSchema } from "./validations"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

export async function getOrders(
  input: GetOrdersSchema,
  filterWarehouseId?: number,
  filterSellerId?: string,
  options?: {
    statusFilter?:
      | ("NOT_CONFIRMED" | "FORCE_CONFIRMED" | "CONFIRMED" | "PROCESSING")[]
      | "NOT_CONFIRMED"
      | "FORCE_CONFIRMED"
      | "CONFIRMED"
      | "PROCESSING"
  }
) {
  await requirePermission("orders:view")

  // Force dynamic rendering - bypass cache for real-time order data across all dashboards
  await connection()

  try {
    const offset = (input.page - 1) * input.perPage
    const statusFilter = options?.statusFilter

    const where: any = {}
    const filters: any[] = []

    // Add warehouse filter if provided (for warehouse-specific context)
    if (filterWarehouseId) {
      filters.push({
        fulfillmentWarehouseId: filterWarehouseId,
      })
    }

    // Add seller filter if provided (for seller-specific context)
    if (filterSellerId) {
      filters.push({
        sellerId: filterSellerId,
      })
    }

    // Apply basic filters
    if (input.orderNumber) {
      filters.push({
        orderNumber: {
          contains: input.orderNumber,
          mode: "insensitive" as const,
        },
      })
    }

    if (input.customerPhone) {
      filters.push({
        customer: {
          phone: {
            contains: input.customerPhone,
            mode: "insensitive" as const,
          },
        },
      })
    }

    // Combined search for order number, customer name, customer phone
    if (input.search) {
      filters.push({
        OR: [
          {
            orderNumber: {
              contains: input.search,
              mode: "insensitive" as const,
            },
          },
          {
            customer: {
              name: {
                contains: input.search,
                mode: "insensitive" as const,
              },
            },
          },
          {
            customer: {
              phone: {
                contains: input.search,
                mode: "insensitive" as const,
              },
            },
          },
          {
            seller: {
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

    // Status filter - prioritize URL query parameter if provided
    // Then fall back to statusFilter option if no URL param
    if (input.status && input.status.length > 0) {
      // Status is already transformed to string[] by the validation schema
      // If statusFilter is provided, only allow statuses that are in the statusFilter
      const allowedStatuses = statusFilter
        ? Array.isArray(statusFilter)
          ? statusFilter
          : [statusFilter]
        : null
      const filteredInputStatus = allowedStatuses
        ? input.status.filter((s) => (allowedStatuses as string[]).includes(s))
        : input.status
      if (filteredInputStatus.length > 0) {
        filters.push({
          status: {
            in: filteredInputStatus,
          },
        })
      } else if (statusFilter) {
        // If URL status doesn't match allowed statuses, use the default statusFilter
        if (Array.isArray(statusFilter)) {
          filters.push({
            status: { in: statusFilter },
          })
        } else {
          filters.push({
            status: statusFilter,
          })
        }
      }
    } else if (statusFilter) {
      // Use the explicit status filter from options (for status-specific pages)
      // Support both single status and array of statuses
      if (Array.isArray(statusFilter)) {
        filters.push({
          status: { in: statusFilter },
        })
      } else {
        filters.push({
          status: statusFilter,
        })
      }
    }

    // Payment Status filter
    if (input.paymentStatus && input.paymentStatus.length > 0) {
      // PaymentStatus is already transformed to string[] by the validation schema
      filters.push({
        paymentStatus: {
          in: input.paymentStatus,
        },
      })
    }

    // Payment Method filter
    if (input.paymentMethod && input.paymentMethod.length > 0) {
      // PaymentMethod is already transformed to string[] by the validation schema
      filters.push({
        paymentMethod: {
          in: input.paymentMethod,
        },
      })
    }

    // Warehouse filter (only apply user filtering if no context filtering is active)
    if (
      !filterWarehouseId &&
      input.warehouseId &&
      input.warehouseId.length > 0
    ) {
      // WarehouseId is already transformed to string[] by the validation schema
      const warehouseIds = input.warehouseId
        .map((id) => parseInt(id))
        .filter((id) => !isNaN(id))
      if (warehouseIds.length > 0) {
        filters.push({
          fulfillmentWarehouseId: {
            in: warehouseIds,
          },
        })
      }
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
      const sortItems = Array.isArray(input.sort) ? input.sort : [input.sort]
      for (const sortItem of sortItems) {
        // Parse sort string format: "columnId.desc" or "columnId.asc"
        const [id, direction] = sortItem.split(".")

        // Skip if id is empty or undefined
        if (!id || id.trim() === "") {
          continue
        }

        const desc = direction === "desc"

        if (id === "customer") {
          orderBy.push({
            customer: {
              name: desc ? "desc" : "asc",
            },
          })
        } else if (id === "seller") {
          orderBy.push({
            seller: {
              firstName: desc ? "desc" : "asc",
            },
          })
        } else if (id === "warehouse") {
          orderBy.push({
            fulfillmentWarehouse: {
              name: desc ? "desc" : "asc",
            },
          })
        } else if (id === "search") {
          // For search column, sort by orderNumber
          orderBy.push({
            orderNumber: desc ? "desc" : "asc",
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
      db.order.findMany({
        where,
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              phone: true,
              isBlacklisted: true,
            },
          },
          seller: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          fulfillmentWarehouse: {
            select: {
              id: true,
              name: true,
              city: true,
            },
          },
          orderItems: {
            select: {
              id: true,
              quantity: true,
              price: true,
              totalPrice: true,
              productVariantAssignment: {
                select: {
                  product: {
                    select: {
                      name: true,
                    },
                  },
                  productVariant: {
                    select: {
                      name: true,
                    },
                  },
                },
              },
            },
          },
          splitGroup: {
            select: {
              id: true,
              _count: {
                select: { orders: true },
              },
            },
          },
          _count: {
            select: {
              orderItems: true,
            },
          },
        },
        orderBy,
        skip: offset,
        take: input.perPage,
      }),
      db.order.count({ where }),
    ])

    const destinationCityIds = Array.from(
      new Set(
        data
          .map((order) => order.destinationCityId)
          .filter((cityId): cityId is number => typeof cityId === "number")
      )
    )
    const warehouseIds = Array.from(
      new Set(data.map((order) => order.fulfillmentWarehouseId))
    )
    const localLinks =
      destinationCityIds.length > 0 && warehouseIds.length > 0
        ? await db.cityWarehousePricingOverride.findMany({
            where: {
              isActive: true,
              cityId: { in: destinationCityIds },
              warehouseId: { in: warehouseIds },
            },
            select: {
              cityId: true,
              warehouseId: true,
            },
          })
        : []
    const localLinkKeys = new Set(
      localLinks.map((link) => `${link.cityId}:${link.warehouseId}`)
    )

    const enrichedData = data.map((order) => ({
      ...order,
      internalDefaultEligible:
        typeof order.destinationCityId === "number" &&
        localLinkKeys.has(
          `${order.destinationCityId}:${order.fulfillmentWarehouseId}`
        ),
    }))

    const pageCount = Math.ceil(total / input.perPage)
    return { data: enrichedData, pageCount, totalCount: total }
  } catch (error) {
    console.error("Error fetching orders:", error)
    return { data: [], pageCount: 0, totalCount: 0 }
  }
}

export async function getOrderStatusCounts(
  filterWarehouseId?: number,
  filterSellerId?: string
) {
  await requirePermission("orders:view")

  // Force dynamic rendering for real-time status counts
  await connection()

  try {
    const where: any = {}
    if (filterWarehouseId) {
      where.fulfillmentWarehouseId = filterWarehouseId
    }
    if (filterSellerId) {
      where.sellerId = filterSellerId
    }

    const counts = await db.order.groupBy({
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
    console.error("Error fetching order status counts:", error)
    return {}
  }
}

export async function getOrderPaymentStatusCounts(
  filterWarehouseId?: number,
  filterSellerId?: string
) {
  await requirePermission("orders:view")

  // Force dynamic rendering for real-time payment status counts
  await connection()

  try {
    const where: any = {}
    if (filterWarehouseId) {
      where.fulfillmentWarehouseId = filterWarehouseId
    }
    if (filterSellerId) {
      where.sellerId = filterSellerId
    }

    const counts = await db.order.groupBy({
      by: ["paymentStatus"],
      where,
      _count: {
        paymentStatus: true,
      },
    })

    return counts.reduce(
      (acc, { paymentStatus, _count }) => {
        acc[paymentStatus.toLowerCase()] = _count.paymentStatus
        return acc
      },
      {} as Record<string, number>
    )
  } catch (error) {
    console.error("Error fetching payment status counts:", error)
    return {}
  }
}

export async function getWarehousesForFilter(options?: {
  sellerVisibleOnly?: boolean
}) {
  await requirePermission("orders:view")

  const sellerVisibleOnly = options?.sellerVisibleOnly ?? false

  return unstable_cache(
    async () => {
      try {
        const warehouses = await db.warehouse.findMany({
          where: {
            isActive: true,
            ...(sellerVisibleOnly ? { isVisibleToSeller: true } : {}),
          },
          select: {
            id: true,
            name: true,
            city: true,
          },
          orderBy: { name: "asc" },
        })

        return warehouses
      } catch (error) {
        console.error("Error fetching warehouses for filter:", error)
        return []
      }
    },
    [`warehouses-filter-${sellerVisibleOnly ? "seller" : "all"}`],
    {
      revalidate: 300,
      tags: ["warehouses"],
    }
  )()
}

export async function getOrderById(id: number) {
  await requirePermission("orders:view")

  // Force dynamic rendering for real-time order data
  await connection()

  try {
    const order = await db.order.findUnique({
      where: { id },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            phone: true,
            isBlacklisted: true,
          },
        },
        seller: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        fulfillmentWarehouse: {
          select: {
            id: true,
            name: true,
            city: true,
          },
        },
        orderItems: {
          include: {
            productVariantAssignment: {
              include: {
                product: {
                  select: {
                    id: true,
                    name: true,
                    images: true,
                    sellingPrice: true,
                  },
                },
                productVariant: {
                  select: {
                    name: true,
                    sku: true,
                  },
                },
                mainStock: {
                  select: {
                    quantity: true,
                    reservedQuantity: true,
                  },
                },
                warehouseStocks: {
                  select: {
                    id: true,
                    warehouseId: true,
                    quantity: true,
                    reservedQuantity: true,
                  },
                },
              },
            },
          },
        },
        splitGroup: {
          select: {
            id: true,
            orders: {
              select: {
                id: true,
                orderNumber: true,
                status: true,
                fulfillmentWarehouseId: true,
                fulfillmentWarehouse: {
                  select: { id: true, name: true },
                },
              },
              orderBy: { id: "asc" },
            },
          },
        },
      },
    })

    return order
  } catch (error) {
    console.error("Error fetching order by ID:", error)
    return null
  }
}

export async function getWarehouseProducts(warehouseId: number) {
  await requirePermission("orders:view")

  return await unstable_cache(
    async () => {
      try {
        const warehouseStocks = await db.warehouseStock.findMany({
          where: {
            warehouseId,
            quantity: {
              gt: 0, // Only products with stock
            },
          },
          include: {
            productVariantAssignment: {
              include: {
                product: {
                  select: {
                    id: true,
                    name: true,
                    images: true,
                    sellingPrice: true,
                    posPrice: true,
                    wareHousePrice: true,
                  },
                },
                productVariant: {
                  select: {
                    name: true,
                    sku: true,
                  },
                },
              },
            },
          },
          orderBy: [
            {
              productVariantAssignment: {
                product: {
                  name: "asc",
                },
              },
            },
            {
              productVariantAssignment: {
                productVariant: {
                  name: "asc",
                },
              },
            },
          ],
        })

        return warehouseStocks.map((stock) => ({
          id: stock.productVariantAssignmentId,
          productId: stock.productVariantAssignment.product.id,
          warehouseStockId: stock.id,
          productName: stock.productVariantAssignment.product.name,
          variantName: stock.productVariantAssignment.productVariant.name,
          sku: stock.productVariantAssignment.productVariant.sku,
          sellingPrice: stock.productVariantAssignment.product.sellingPrice,
          posPrice: stock.productVariantAssignment.product.posPrice,
          wareHousePrice: stock.productVariantAssignment.product.wareHousePrice,
          availableQuantity: stock.quantity - stock.reservedQuantity,
          totalQuantity: stock.quantity,
          reservedQuantity: stock.reservedQuantity,
          imageUrl: stock.productVariantAssignment.product.images?.[0],
        }))
      } catch (error) {
        console.error("Error fetching warehouse products:", error)
        return []
      }
    },
    [`warehouse-products-${warehouseId}`],
    {
      revalidate: 30,
      tags: ["warehouse-products", `warehouse-${warehouseId}`],
    }
  )()
}

/**
 * Get IN_DELIVERY orders that don't have an associated delivery
 * (neither DeliveryOrder nor InternalDelivery)
 * These are orders that were manually forced to IN_DELIVERY status
 */
export async function getInDeliveryOrdersWithoutDelivery(
  input: GetOrdersSchema
) {
  await requirePermission("orders:view")

  await connection()

  try {
    const offset = (input.page - 1) * input.perPage

    const where: any = {
      status: "IN_DELIVERY",
      // Only orders WITHOUT either deliveryOrder or internalDelivery
      AND: [
        {
          deliveryOrder: null,
        },
        {
          internalDelivery: null,
        },
      ],
    }

    const filters: any[] = []

    // Apply basic filters (similar to getOrders)
    if (input.orderNumber) {
      filters.push({
        orderNumber: {
          contains: input.orderNumber,
          mode: "insensitive" as const,
        },
      })
    }

    if (input.customerPhone) {
      filters.push({
        customer: {
          phone: {
            contains: input.customerPhone,
            mode: "insensitive" as const,
          },
        },
      })
    }

    if (input.search) {
      filters.push({
        OR: [
          {
            orderNumber: {
              contains: input.search,
              mode: "insensitive" as const,
            },
          },
          {
            customer: {
              name: {
                contains: input.search,
                mode: "insensitive" as const,
              },
            },
          },
          {
            customer: {
              phone: {
                contains: input.search,
                mode: "insensitive" as const,
              },
            },
          },
          {
            seller: {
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

    // Payment Status filter
    if (input.paymentStatus && input.paymentStatus.length > 0) {
      filters.push({
        paymentStatus: {
          in: input.paymentStatus,
        },
      })
    }

    // Payment Method filter
    if (input.paymentMethod && input.paymentMethod.length > 0) {
      filters.push({
        paymentMethod: {
          in: input.paymentMethod,
        },
      })
    }

    // Warehouse filter
    if (input.warehouseId && input.warehouseId.length > 0) {
      const warehouseIds = input.warehouseId
        .map((id) => parseInt(id))
        .filter((id) => !isNaN(id))
      if (warehouseIds.length > 0) {
        filters.push({
          fulfillmentWarehouseId: {
            in: warehouseIds,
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
      where.AND = [...(where.AND as any[]), ...filters]
    }

    // Build orderBy
    const orderBy: any[] = []
    if (input.sort && input.sort.length > 0) {
      const sortItems = Array.isArray(input.sort) ? input.sort : [input.sort]
      for (const sortItem of sortItems) {
        const [id, direction] = sortItem.split(".")

        if (!id || id.trim() === "") {
          continue
        }

        const desc = direction === "desc"

        if (id === "customer") {
          orderBy.push({
            customer: {
              name: desc ? "desc" : "asc",
            },
          })
        } else if (id === "seller") {
          orderBy.push({
            seller: {
              firstName: desc ? "desc" : "asc",
            },
          })
        } else if (id === "warehouse") {
          orderBy.push({
            fulfillmentWarehouse: {
              name: desc ? "desc" : "asc",
            },
          })
        } else if (id === "search") {
          orderBy.push({
            orderNumber: desc ? "desc" : "asc",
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
      db.order.findMany({
        where,
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              phone: true,
              isBlacklisted: true,
            },
          },
          seller: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          fulfillmentWarehouse: {
            select: {
              id: true,
              name: true,
              city: true,
            },
          },
          orderItems: {
            select: {
              id: true,
              quantity: true,
              price: true,
              totalPrice: true,
              productVariantAssignment: {
                select: {
                  product: {
                    select: {
                      name: true,
                    },
                  },
                  productVariant: {
                    select: {
                      name: true,
                    },
                  },
                },
              },
            },
          },
          splitGroup: {
            select: {
              id: true,
              _count: {
                select: { orders: true },
              },
            },
          },
          _count: {
            select: {
              orderItems: true,
            },
          },
        },
        orderBy,
        skip: offset,
        take: input.perPage,
      }),
      db.order.count({ where }),
    ])

    const pageCount = Math.ceil(total / input.perPage)
    return { data, pageCount, totalCount: total }
  } catch (error) {
    console.error("Error fetching IN_DELIVERY orders without delivery:", error)
    return { data: [], pageCount: 0, totalCount: 0 }
  }
}
