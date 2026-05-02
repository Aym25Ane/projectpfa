"use server"

import type { EditCustomerLookupSchema } from "./validations"
import type { SplitOrderGroupForEdit } from "../types"

import { auth } from "@/auth"
import { requirePermission } from "@/lib/authorize"
import { getEffectiveSellerId } from "@/lib/data-scope"
import { db } from "@/lib/prisma"
import { hasPermission } from "@/lib/rbac"
import { unstable_cache } from "@/lib/unstable-cache"

export async function ensureSingleOrderSplitGroup(
  orderId: number
): Promise<string | null> {
  await requirePermission("orders:update")

  const order = await db.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      splitGroupId: true,
      sellerId: true,
      customerId: true,
      destinationCityId: true,
      notes: true,
      status: true,
    },
  })

  if (!order) return null
  if (order.splitGroupId) return order.splitGroupId

  const editableStatuses = ["NOT_CONFIRMED", "FORCE_CONFIRMED", "CONFIRMED"]
  if (!editableStatuses.includes(order.status)) return null

  const session = await auth()
  if (!session?.user?.id) return null

  const isAdminOrWarehouse =
    (await hasPermission(session.user.id, "dashboard:admin:access")) ||
    (await hasPermission(session.user.id, "dashboard:warehouse:access"))

  if (!isAdminOrWarehouse) {
    const effectiveSellerId = await getEffectiveSellerId(session.user.id)
    if (order.sellerId !== effectiveSellerId) return null
  }

  const splitGroup = await db.orderSplitGroup.create({
    data: {
      sellerId: order.sellerId,
      customerId: order.customerId,
      destinationCityId: order.destinationCityId,
      createdById: order.sellerId,
      notes: order.notes,
    },
    select: { id: true },
  })

  await db.order.update({
    where: { id: orderId },
    data: { splitGroupId: splitGroup.id },
  })

  return splitGroup.id
}

// Get order for editing with all necessary relations
export async function getOrderForEdit(orderId: number) {
  await requirePermission("orders:view")

  return await unstable_cache(
    async () => {
      const order = await db.order.findUnique({
        where: { id: orderId },
        include: {
          customer: true,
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
              address: true,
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
                      code: true,
                      images: true,
                      sellingPrice: true,
                    },
                  },
                  productVariant: {
                    select: {
                      id: true,
                      name: true,
                      sku: true,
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
              warehouseStock: {
                select: {
                  id: true,
                  warehouseId: true,
                  quantity: true,
                  reservedQuantity: true,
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

      if (!order) {
        throw new Error("Order not found")
      }

      // Calculate finalPrice for the order
      const orderWithFinalPrice = {
        ...order,
        finalPrice: order.totalPrice + order.deliveryFeeAmount,
      }

      return orderWithFinalPrice
    },
    [`order-edit-${orderId}`],
    {
      revalidate: 60,
      tags: [`order-${orderId}`, "orders"],
    }
  )()
}

export async function getSplitOrderGroupForEdit(
  orderId: number
): Promise<SplitOrderGroupForEdit | null> {
  await requirePermission("orders:view")

  const sourceOrder = await db.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      orderNumber: true,
      splitGroupId: true,
    },
  })

  if (!sourceOrder?.splitGroupId) {
    return null
  }

  const splitGroup = await db.orderSplitGroup.findUnique({
    where: { id: sourceOrder.splitGroupId },
    include: {
      orders: {
        orderBy: { id: "asc" },
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              phone: true,
            },
          },
          fulfillmentWarehouse: {
            select: {
              id: true,
              name: true,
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
                      code: true,
                      images: true,
                      sellingPrice: true,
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
      },
    },
  })

  if (!splitGroup?.orders.length) {
    return null
  }

  const anchorOrder = splitGroup.orders.find((order) => order.id === orderId)
  if (!anchorOrder) {
    throw new Error("Order not found in split group")
  }

  const variantIds = Array.from(
    new Set(
      splitGroup.orders.flatMap((order) =>
        order.orderItems.map((item) => item.productVariantAssignmentId)
      )
    )
  )

  const stockRows = variantIds.length
    ? await db.warehouseStock.findMany({
        where: {
          productVariantAssignmentId: { in: variantIds },
          warehouse: {
            isActive: true,
            isVisibleToSeller: true,
          },
        },
        select: {
          productVariantAssignmentId: true,
          quantity: true,
          reservedQuantity: true,
        },
      })
    : []

  const availableStockByVariant = new Map<number, number>()
  for (const row of stockRows) {
    availableStockByVariant.set(
      row.productVariantAssignmentId,
      (availableStockByVariant.get(row.productVariantAssignmentId) ?? 0) +
        (row.quantity - row.reservedQuantity)
    )
  }

  const currentStockCredits = new Map<number, number>()
  const stockCredits: SplitOrderGroupForEdit["stockCredits"] = []
  for (const order of splitGroup.orders) {
    for (const item of order.orderItems) {
      currentStockCredits.set(
        item.productVariantAssignmentId,
        (currentStockCredits.get(item.productVariantAssignmentId) ?? 0) +
          item.quantity
      )
      stockCredits.push({
        warehouseId: order.fulfillmentWarehouseId,
        variantAssignmentId: item.productVariantAssignmentId,
        quantity: item.quantity,
      })
    }
  }

  const anchorPriceByVariant = new Map<number, number>()
  for (const item of anchorOrder.orderItems) {
    anchorPriceByVariant.set(item.productVariantAssignmentId, item.price)
  }

  const combinedItemMap = new Map<
    number,
    SplitOrderGroupForEdit["combinedItems"][number] & {
      prices: Set<number>
      prefersAnchorPrice: boolean
    }
  >()

  for (const order of splitGroup.orders) {
    for (const item of order.orderItems) {
      const variantAssignment = item.productVariantAssignment
      const variantId = item.productVariantAssignmentId
      const anchorPrice = anchorPriceByVariant.get(variantId)
      const entry = combinedItemMap.get(variantId)

      if (entry) {
        entry.quantity += item.quantity
        entry.prices.add(item.price)

        if (order.id === anchorOrder.id || !entry.prefersAnchorPrice) {
          entry.customPrice = anchorPrice ?? item.price
          entry.prefersAnchorPrice = order.id === anchorOrder.id
        }

        continue
      }

      combinedItemMap.set(variantId, {
        productId: item.productId,
        variantAssignmentId: variantId,
        productName: variantAssignment.product.name,
        productCode: variantAssignment.product.code,
        variantDetails:
          variantAssignment.productVariant?.name?.trim() || "No Variant",
        imageUrl: variantAssignment.product.images?.[0],
        sellingPrice:
          item.costPrice ?? variantAssignment.product.sellingPrice ?? item.price,
        customPrice: anchorPrice ?? item.price,
        quantity: item.quantity,
        availableStock: Math.max(
          (availableStockByVariant.get(variantId) ?? 0) +
            (currentStockCredits.get(variantId) ?? 0),
          item.quantity
        ),
        prices: new Set([item.price]),
        prefersAnchorPrice: order.id === anchorOrder.id,
      })
    }
  }

  const addressSet = new Set(
    splitGroup.orders.map((order) => order.address.trim()).filter(Boolean)
  )
  const citySet = new Set(
    splitGroup.orders
      .map((order) => order.destinationCityName?.trim() ?? "")
      .filter(Boolean)
  )
  const notesSet = new Set(
    splitGroup.orders.map((order) => order.notes?.trim() ?? "")
  )
  const statusSet = new Set(splitGroup.orders.map((order) => order.status))

  return {
    splitGroupId: splitGroup.id,
    sourceOrderId: anchorOrder.id,
    sourceOrderNumber: anchorOrder.orderNumber,
    orderCount: splitGroup.orders.length,
    originalWarehouseIds: Array.from(
      new Set(splitGroup.orders.map((order) => order.fulfillmentWarehouseId))
    ),
    stockCredits,
    sellerId: splitGroup.sellerId,
    customer: {
      id: anchorOrder.customer.id,
      name: anchorOrder.customer.name,
      phone: anchorOrder.customer.phone,
    },
    destinationCityId: anchorOrder.destinationCityId,
    destinationCityName: anchorOrder.destinationCityName,
    address: anchorOrder.address,
    notes: anchorOrder.notes ?? splitGroup.notes ?? null,
    paymentMethod: anchorOrder.paymentMethod,
    paymentStatus: anchorOrder.paymentStatus,
    initialStatus: anchorOrder.status as SplitOrderGroupForEdit["initialStatus"],
    warnings: {
      mixedStatuses: statusSet.size > 1,
      mixedAddresses: addressSet.size > 1,
      mixedCities: citySet.size > 1,
      mixedNotes: notesSet.size > 1,
      mixedPrices: Array.from(combinedItemMap.values()).some(
        (item) => item.prices.size > 1
      ),
    },
    orders: splitGroup.orders.map((order) => ({
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      fulfillmentWarehouseId: order.fulfillmentWarehouseId,
      fulfillmentWarehouse: order.fulfillmentWarehouse,
    })),
    combinedItems: Array.from(combinedItemMap.values()).map(
      ({ prices: _prices, prefersAnchorPrice: _prefersAnchorPrice, ...item }) =>
        item
    ),
  }
}

// Get available products for the order's warehouse
export async function getWarehouseProductsForEdit(
  warehouseId: number,
  search?: string,
  page = 1,
  limit = 20
) {
  await requirePermission("orders:view")

  return await unstable_cache(
    async () => {
      const searchCondition = search
        ? {
            productVariantAssignment: {
              product: {
                OR: [
                  { name: { contains: search, mode: "insensitive" as const } },
                  { code: { contains: search, mode: "insensitive" as const } },
                ],
              },
            },
          }
        : {}

      const where = {
        warehouseId,
        quantity: { gt: 0 }, // Only products with available stock
        ...searchCondition,
      }

      const [products, total] = await Promise.all([
        db.warehouseStock.findMany({
          where,
          include: {
            productVariantAssignment: {
              include: {
                product: {
                  select: {
                    id: true,
                    name: true,
                    code: true,
                    images: true,
                    sellingPrice: true,
                    categoryId: true,
                    status: true,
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
          orderBy: {
            productVariantAssignment: {
              product: {
                name: "asc",
              },
            },
          },
          skip: (page - 1) * limit,
          take: limit,
        }),
        db.warehouseStock.count({ where }),
      ])

      // Filter available products only
      const availableProducts = products.filter(
        (product) =>
          product.productVariantAssignment.product.status === "AVAILABLE"
      )

      return {
        data: availableProducts,
        pageCount: Math.ceil(total / limit),
        total,
      }
    },
    [
      `warehouse-products-edit-${warehouseId}-${search || "all"}-${page}-${limit}`,
    ],
    {
      revalidate: 300,
      tags: [`warehouse-${warehouseId}`, "warehouse-stock"],
    }
  )()
}

// Lookup customer by phone for edit (excluding current order)
export async function lookupCustomerForEdit(input: EditCustomerLookupSchema) {
  await requirePermission("orders:view")

  return await unstable_cache(
    async () => {
      const customer = await db.customer.findUnique({
        where: { phone: input.phone },
        include: {
          orders: {
            where: {
              id: { not: input.excludeOrderId }, // Exclude current order
            },
            select: {
              id: true,
              orderNumber: true,
              totalPrice: true,
              deliveryFeeAmount: true,
              status: true,
              paymentStatus: true,
              createdAt: true,
              orderItems: {
                select: {
                  quantity: true,
                },
              },
            },
            orderBy: {
              createdAt: "desc",
            },
            take: 10, // Last 10 orders
          },
        },
      })

      if (!customer) {
        return null
      }

      // Calculate customer statistics
      const totalOrders = customer.orders.length
      const totalSpent = customer.orders
        .filter((order: any) => order.status === "CONFIRMED")
        .reduce(
          (sum: number, order: any) =>
            sum + (order.totalPrice + order.deliveryFeeAmount),
          0
        )
      const totalItems = customer.orders
        .flatMap((order: any) => order.orderItems)
        .reduce((sum: number, item: any) => sum + item.quantity, 0)

      return {
        ...customer,
        stats: {
          totalOrders,
          totalSpent,
          totalItems,
        },
      }
    },
    [`customer-edit-lookup-${input.phone}-${input.excludeOrderId}`],
    {
      revalidate: 300,
      tags: ["customers"],
    }
  )()
}

// Get all customers for dropdown/search
export async function getCustomersForEdit(search?: string) {
  await requirePermission("orders:view")

  return await unstable_cache(
    async () => {
      const where = search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" as const } },
              { phone: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {}

      return await db.customer.findMany({
        where,
        select: {
          id: true,
          name: true,
          phone: true,
          isBlacklisted: true,
        },
        orderBy: {
          name: "asc",
        },
        take: 50, // Limit for performance
      })
    },
    [`customers-edit-search-${search || "all"}`],
    {
      revalidate: 300,
      tags: ["customers"],
    }
  )()
}

// Get product details for QR scan in edit mode
export async function getProductForEditQRScan(
  qrCode: string,
  warehouseId: number,
  excludeOrderId: number
) {
  await requirePermission("orders:view")

  return await unstable_cache(
    async () => {
      // Parse QR code format: PRODUCTCODE-VARIANTID-ASSIGNMENTID
      const qrParts = qrCode.split("-")
      if (qrParts.length !== 3) {
        throw new Error("Invalid QR code format")
      }

      const [productCode, , assignmentId] = qrParts
      const variantAssignmentId = parseInt(assignmentId)

      if (isNaN(variantAssignmentId)) {
        throw new Error("Invalid QR code format")
      }

      // Get the product variant assignment with warehouse stock
      const assignment = await db.productVariantAssignment.findUnique({
        where: { id: variantAssignmentId },
        include: {
          product: {
            select: {
              id: true,
              name: true,
              code: true,
              images: true,
              sellingPrice: true,
              status: true,
            },
          },
          productVariant: {
            select: {
              id: true,
              name: true,
              sku: true,
            },
          },
          warehouseStocks: {
            where: { warehouseId },
            select: {
              id: true,
              quantity: true,
              reservedQuantity: true,
            },
          },
        },
      })

      if (!assignment) {
        throw new Error("Product not found")
      }

      if (assignment.product.code !== productCode) {
        throw new Error("QR code does not match product")
      }

      if (assignment.product.status !== "AVAILABLE") {
        throw new Error("Product is not available")
      }

      const warehouseStock = assignment.warehouseStocks[0]
      if (!warehouseStock) {
        throw new Error("Product not available in this warehouse")
      }

      // Calculate available stock (excluding reservations from current order being edited)
      const currentOrderReservations = await db.orderItem.findMany({
        where: {
          orderId: excludeOrderId,
          productVariantAssignmentId: variantAssignmentId,
        },
        select: {
          quantity: true,
        },
      })

      const currentOrderReservedQty = currentOrderReservations.reduce(
        (sum, item) => sum + item.quantity,
        0
      )

      const availableStock =
        warehouseStock.quantity -
        warehouseStock.reservedQuantity +
        currentOrderReservedQty

      if (availableStock <= 0) {
        throw new Error("Product is out of stock")
      }

      return {
        productId: assignment.product.id,
        variantAssignmentId: assignment.id,
        warehouseStockId: warehouseStock.id,
        productName: assignment.product.name,
        productCode: assignment.product.code,
        variantDetails: assignment.productVariant?.name || "No Variant",
        sellingPrice: assignment.product.sellingPrice,
        availableStock,
        imageUrl: assignment.product.images?.[0],
      }
    },
    [`product-edit-qr-${qrCode}-${warehouseId}-${excludeOrderId}`],
    {
      revalidate: 30,
      tags: [`warehouse-${warehouseId}`, "warehouse-stock"],
    }
  )()
}
