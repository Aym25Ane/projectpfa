import "server-only"

import type { InternalDeliveryStatus } from "@prisma/client"

import { db } from "@/lib/prisma"

import { RETURN_STATUSES } from "../../../_lib/status-categories"

export type ScannedOrderItem = {
  orderItemId: number
  productId: number
  productName: string
  productCode: string
  variantName: string
  sku: string
  quantity: number
  imageUrl: string | null
  productVariantAssignmentId: number
  warehouseStockId: number
}

export type ScannedOrderData = {
  deliveryId: string
  deliveryType: "INTERNAL" | "EXTERNAL"
  orderId: number
  orderNumber: string
  warehouseId: number
  warehouseName: string
  status: InternalDeliveryStatus
  returnReason: string | null
  customerName: string
  customerPhone: string
  returnedAt: Date | null
  items: ScannedOrderItem[]
}

/**
 * Find a delivery order by tracking number (for external deliveries)
 * or delivery number (for internal deliveries)
 */
export async function findDeliveryByTrackingNumber(
  trackingNumber: string,
  scopeWarehouseId?: number
): Promise<ScannedOrderData | null> {
  // First, try to find an external delivery by tracking number
  const externalDelivery = await db.deliveryOrder.findFirst({
    where: {
      ...(scopeWarehouseId ? { warehouseId: scopeWarehouseId } : {}),
      currentInternalStatus: { in: RETURN_STATUSES },
      trackingNumber: {
        equals: trackingNumber,
        mode: "insensitive",
      },
    },
    orderBy: { updatedAt: "desc" },
    include: {
      order: {
        include: {
          customer: {
            select: { name: true, phone: true },
          },
          orderItems: {
            include: {
              productVariantAssignment: {
                include: {
                  product: {
                    select: { id: true, name: true, code: true, images: true },
                  },
                  productVariant: {
                    select: { id: true, sku: true, name: true },
                  },
                },
              },
            },
          },
        },
      },
      warehouse: {
        select: { id: true, name: true },
      },
    },
  })

  if (externalDelivery) {
    return {
      deliveryId: externalDelivery.id,
      deliveryType: "EXTERNAL",
      orderId: externalDelivery.orderId,
      orderNumber: externalDelivery.order.orderNumber,
      warehouseId: externalDelivery.warehouseId,
      warehouseName: externalDelivery.warehouse.name,
      status: externalDelivery.currentInternalStatus,
      returnReason: externalDelivery.returnReason,
      customerName: externalDelivery.order.customer?.name || "Unknown",
      customerPhone: externalDelivery.order.customer?.phone || "",
      returnedAt: externalDelivery.returnedAt,
      items: externalDelivery.order.orderItems.map((item) => ({
        orderItemId: item.id,
        productId: item.productVariantAssignment.product.id,
        productName: item.productVariantAssignment.product.name,
        productCode: item.productVariantAssignment.product.code,
        variantName: item.productVariantAssignment.productVariant.name,
        sku: item.productVariantAssignment.productVariant.sku,
        quantity: item.quantity,
        imageUrl: item.productVariantAssignment.product.images?.[0] || null,
        productVariantAssignmentId: item.productVariantAssignmentId,
        warehouseStockId: item.warehouseStockId,
      })),
    }
  }

  // If not found, try internal delivery by delivery number
  const internalDelivery = await db.internalDelivery.findFirst({
    where: {
      ...(scopeWarehouseId ? { warehouseId: scopeWarehouseId } : {}),
      status: { in: RETURN_STATUSES },
      deliveryNumber: {
        equals: trackingNumber,
        mode: "insensitive",
      },
    },
    orderBy: { updatedAt: "desc" },
    include: {
      order: {
        include: {
          customer: {
            select: { name: true, phone: true },
          },
          orderItems: {
            include: {
              productVariantAssignment: {
                include: {
                  product: {
                    select: { id: true, name: true, code: true, images: true },
                  },
                  productVariant: {
                    select: { id: true, sku: true, name: true },
                  },
                },
              },
            },
          },
        },
      },
      warehouse: {
        select: { id: true, name: true },
      },
    },
  })

  if (internalDelivery) {
    return {
      deliveryId: internalDelivery.id,
      deliveryType: "INTERNAL",
      orderId: internalDelivery.orderId,
      orderNumber: internalDelivery.order.orderNumber,
      warehouseId: internalDelivery.warehouseId,
      warehouseName: internalDelivery.warehouse.name,
      status: internalDelivery.status,
      returnReason: internalDelivery.failureReason,
      customerName: internalDelivery.order.customer?.name || "Unknown",
      customerPhone: internalDelivery.order.customer?.phone || "",
      returnedAt: internalDelivery.completedAt,
      items: internalDelivery.order.orderItems.map((item) => ({
        orderItemId: item.id,
        productId: item.productVariantAssignment.product.id,
        productName: item.productVariantAssignment.product.name,
        productCode: item.productVariantAssignment.product.code,
        variantName: item.productVariantAssignment.productVariant.name,
        sku: item.productVariantAssignment.productVariant.sku,
        quantity: item.quantity,
        imageUrl: item.productVariantAssignment.product.images?.[0] || null,
        productVariantAssignmentId: item.productVariantAssignmentId,
        warehouseStockId: item.warehouseStockId,
      })),
    }
  }

  return null
}

/**
 * Check if a delivery is valid for restocking
 */
export function validateDeliveryForRestock(delivery: ScannedOrderData): {
  valid: boolean
  error?: string
} {
  // Check if status is a return status
  if (!RETURN_STATUSES.includes(delivery.status)) {
    return {
      valid: false,
      error: `Order is not in a return status. Current status: ${delivery.status}`,
    }
  }

  // Check if already restocked (we'll need to check the stockRestored flag)
  // This will be done in the action since we need a separate query

  // Check if there are items to process
  if (delivery.items.length === 0) {
    return {
      valid: false,
      error: "Order has no items to process",
    }
  }

  return { valid: true }
}

/**
 * Check if a delivery has already been restocked
 */
export async function isDeliveryAlreadyRestocked(
  deliveryId: string,
  deliveryType: "INTERNAL" | "EXTERNAL"
): Promise<boolean> {
  if (deliveryType === "EXTERNAL") {
    const delivery = await db.deliveryOrder.findUnique({
      where: { id: deliveryId },
      select: { stockRestored: true },
    })
    return delivery?.stockRestored ?? false
  } else {
    const delivery = await db.internalDelivery.findUnique({
      where: { id: deliveryId },
      select: { stockRestored: true },
    })
    return delivery?.stockRestored ?? false
  }
}

/**
 * Get pending returns count (not yet restocked)
 */
export async function getPendingRestockCount(): Promise<number> {
  const [externalCount, internalCount] = await Promise.all([
    db.deliveryOrder.count({
      where: {
        currentInternalStatus: { in: RETURN_STATUSES },
        stockRestored: false,
      },
    }),
    db.internalDelivery.count({
      where: {
        status: { in: RETURN_STATUSES },
        stockRestored: false,
      },
    }),
  ])

  return externalCount + internalCount
}

/**
 * Validate that the scanned delivery belongs to the scoped warehouse (if provided)
 */
export function validateDeliveryWarehouseScope(
  delivery: ScannedOrderData,
  scopeWarehouseId?: number
): { valid: boolean; error?: string } {
  if (!scopeWarehouseId) {
    return { valid: true }
  }

  if (delivery.warehouseId !== scopeWarehouseId) {
    return {
      valid: false,
      error: "This return does not belong to your warehouse",
    }
  }

  return { valid: true }
}
