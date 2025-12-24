"use server"

import type { GetOrdersSchema } from "./validations"

import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

export async function getOrders(
  input: GetOrdersSchema,
  filterWarehouseId?: number,
  filterSellerId?: string,
  options?: { statusFilter?: "PENDING" | "CONFIRMED" | "PROCESSING" }
) {
  return await unstable_cache(
    async () => {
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

        // Status filter - if statusFilter option is provided, use it
        // Otherwise, use the URL query parameter if provided
        if (statusFilter) {
          // Use the explicit status filter from options (for status-specific pages)
          filters.push({
            status: statusFilter,
          })
        } else if (input.status && input.status.length > 0) {
          // Status is already transformed to string[] by the validation schema
          filters.push({
            status: {
              in: input.status,
            },
          })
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
              deliveryFee: {
                select: {
                  id: true,
                  city: true,
                  fee: true,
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
        return { data, pageCount }
      } catch (error) {
        console.error("Error fetching orders:", error)
        return { data: [], pageCount: 0 }
      }
    },
    [
      JSON.stringify(input),
      filterWarehouseId?.toString() || "all",
      filterSellerId || "all",
      options?.statusFilter || "all",
    ],
    {
      revalidate: 1,
      tags: ["orders"],
    }
  )()
}

export async function getOrderStatusCounts(
  filterWarehouseId?: number,
  filterSellerId?: string
) {
  return unstable_cache(
    async () => {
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
    },
    [
      "order-status-counts",
      filterWarehouseId?.toString() || "all",
      filterSellerId || "all",
    ],
    {
      revalidate: 60,
      tags: ["orders"],
    }
  )()
}

export async function getOrderPaymentStatusCounts(
  filterWarehouseId?: number,
  filterSellerId?: string
) {
  return unstable_cache(
    async () => {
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
    },
    [
      "order-payment-status-counts",
      filterWarehouseId?.toString() || "all",
      filterSellerId || "all",
    ],
    {
      revalidate: 60,
      tags: ["orders"],
    }
  )()
}

export async function getWarehousesForFilter() {
  return unstable_cache(
    async () => {
      try {
        const warehouses = await db.warehouse.findMany({
          where: { isActive: true },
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
    ["warehouses-filter"],
    {
      revalidate: 300,
      tags: ["warehouses"],
    }
  )()
}

export async function getOrderById(id: number) {
  return await unstable_cache(
    async () => {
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
            deliveryFee: {
              select: {
                id: true,
                city: true,
                fee: true,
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
          },
        })

        return order
      } catch (error) {
        console.error("Error fetching order by ID:", error)
        return null
      }
    },
    [`order-${id}`],
    {
      revalidate: 60,
      tags: ["orders", `order-${id}`],
    }
  )()
}

export async function getWarehouseProducts(warehouseId: number) {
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
