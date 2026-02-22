"use server"

import type { EditCustomerLookupSchema } from "./validations"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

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
          deliveryFee: {
            select: {
              id: true,
              city: true,
              fee: true,
              localFee: true,
              deliveryType: true,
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

// Get delivery fees for the warehouse's city
export async function getDeliveryFeesForEdit(warehouseId: number) {
  await requirePermission("orders:view")

  return await unstable_cache(
    async () => {
      const warehouse = await db.warehouse.findUnique({
        where: { id: warehouseId },
        select: { city: true },
      })

      if (!warehouse) {
        return []
      }

      return await db.deliveryFee.findMany({
        where: {
          warehouses: { some: { warehouseId } },
        },
        orderBy: {
          city: "asc",
        },
      })
    },
    [`delivery-fees-edit-${warehouseId}`],
    {
      revalidate: 3600,
      tags: [`warehouse-${warehouseId}`, "delivery-fees"],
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
