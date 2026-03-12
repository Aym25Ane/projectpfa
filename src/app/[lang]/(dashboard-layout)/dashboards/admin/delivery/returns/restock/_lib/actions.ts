"use server"

import { revalidatePath } from "next/cache"

import type { ScannedOrderData } from "./queries"
import type { ProcessRestockInput, ScanTrackingNumberInput } from "./schemas"

import { requirePermission } from "@/lib/authorize"
import { getErrorMessage } from "@/lib/handle-error"
import { db } from "@/lib/prisma"
import { hasPermission } from "@/lib/rbac"

import {
  findDeliveryByTrackingNumber,
  isDeliveryAlreadyRestocked,
  validateDeliveryForRestock,
  validateDeliveryWarehouseScope,
} from "./queries"
import { processRestockSchema, scanTrackingNumberSchema } from "./schemas"

export type ScanResult = {
  success: boolean
  data?: ScannedOrderData
  error?: string
}

export type ProcessRestockResult = {
  success: boolean
  data?: {
    restockedItems: number
    damagedItems: number
    totalQuantityRestocked: number
    totalQuantityDamaged: number
  }
  error?: string
}

async function getDeliveryById(
  deliveryId: string,
  deliveryType: "INTERNAL" | "EXTERNAL"
): Promise<ScannedOrderData | null> {
  if (deliveryType === "EXTERNAL") {
    const delivery = await db.deliveryOrder.findUnique({
      where: { id: deliveryId },
      include: {
        order: {
          include: {
            customer: { select: { name: true, phone: true } },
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
                      },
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

    if (!delivery) return null

    return {
      deliveryId: delivery.id,
      deliveryType: "EXTERNAL",
      orderId: delivery.orderId,
      orderNumber: delivery.order.orderNumber,
      warehouseId: delivery.warehouseId,
      warehouseName: delivery.warehouse.name,
      status: delivery.currentInternalStatus,
      returnReason: delivery.returnReason,
      customerName: delivery.order.customer?.name || "Unknown",
      customerPhone: delivery.order.customer?.phone || "",
      returnedAt: delivery.returnedAt,
      items: delivery.order.orderItems.map((item) => ({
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

  const delivery = await db.internalDelivery.findUnique({
    where: { id: deliveryId },
    include: {
      order: {
        include: {
          customer: { select: { name: true, phone: true } },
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

  if (!delivery) return null

  return {
    deliveryId: delivery.id,
    deliveryType: "INTERNAL",
    orderId: delivery.orderId,
    orderNumber: delivery.order.orderNumber,
    warehouseId: delivery.warehouseId,
    warehouseName: delivery.warehouse.name,
    status: delivery.status,
    returnReason: delivery.failureReason,
    customerName: delivery.order.customer?.name || "Unknown",
    customerPhone: delivery.order.customer?.phone || "",
    returnedAt: delivery.completedAt,
    items: delivery.order.orderItems.map((item) => ({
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

async function resolveEffectiveScopeWarehouseId(
  userId: string,
  requestedScopeWarehouseId?: number
) {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { managedWarehouseId: true },
  })

  const hasAdminDashboardAccess = await hasPermission(
    userId,
    "dashboard:admin:access"
  )

  if (requestedScopeWarehouseId) {
    if (
      user?.managedWarehouseId &&
      user.managedWarehouseId !== requestedScopeWarehouseId &&
      !hasAdminDashboardAccess
    ) {
      throw new Error("Forbidden warehouse scope")
    }

    return requestedScopeWarehouseId
  }

  if (user?.managedWarehouseId && !hasAdminDashboardAccess) {
    return user.managedWarehouseId
  }

  return undefined
}

/**
 * Scan a tracking number to find a returned order for restocking.
 * Warehouse managers are automatically scoped to their own warehouse.
 */
export async function scanTrackingNumber(
  input: ScanTrackingNumberInput
): Promise<ScanResult> {
  try {
    const session = await requirePermission("delivery:returns:restock")

    const validatedInput = scanTrackingNumberSchema.safeParse(input)
    if (!validatedInput.success) {
      return {
        success: false,
        error: validatedInput.error.errors[0]?.message || "Invalid input",
      }
    }

    const { trackingNumber, scopeWarehouseId } = validatedInput.data
    const normalizedTrackingNumber = trackingNumber.replace(/\s+/g, "")

    const effectiveScopeWarehouseId = await resolveEffectiveScopeWarehouseId(
      session.user.id,
      scopeWarehouseId
    )

    const delivery = await findDeliveryByTrackingNumber(
      normalizedTrackingNumber,
      effectiveScopeWarehouseId
    )

    if (!delivery) {
      return {
        success: false,
        error: `No delivery found with tracking number: ${normalizedTrackingNumber}`,
      }
    }

    const statusValidation = validateDeliveryForRestock(delivery)
    if (!statusValidation.valid) {
      return {
        success: false,
        error: statusValidation.error,
      }
    }

    const scopeValidation = validateDeliveryWarehouseScope(
      delivery,
      effectiveScopeWarehouseId
    )
    if (!scopeValidation.valid) {
      return {
        success: false,
        error: scopeValidation.error,
      }
    }

    const alreadyRestocked = await isDeliveryAlreadyRestocked(
      delivery.deliveryId,
      delivery.deliveryType
    )

    if (alreadyRestocked) {
      return {
        success: false,
        error: "This return has already been processed and restocked",
      }
    }

    return {
      success: true,
      data: delivery,
    }
  } catch (err) {
    return {
      success: false,
      error: getErrorMessage(err),
    }
  }
}

/**
 * Process return restocking: restore good items to stock and record damaged items.
 * Warehouse managers can only process returns belonging to their own warehouse.
 */
export async function processRestock(
  input: ProcessRestockInput
): Promise<ProcessRestockResult> {
  try {
    const session = await requirePermission("delivery:returns:restock")

    const validatedInput = processRestockSchema.safeParse(input)
    if (!validatedInput.success) {
      return {
        success: false,
        error: validatedInput.error.errors[0]?.message || "Invalid input",
      }
    }

    const { deliveryId, deliveryType, orderId, items, scopeWarehouseId } =
      validatedInput.data
    const userId = session.user.id

    const effectiveScopeWarehouseId = await resolveEffectiveScopeWarehouseId(
      userId,
      scopeWarehouseId
    )

    const delivery = await getDeliveryById(deliveryId, deliveryType)

    if (!delivery) {
      return { success: false, error: "Delivery not found" }
    }

    if (delivery.orderId !== orderId) {
      return {
        success: false,
        error: "Delivery does not match the provided order",
      }
    }

    const deliveryStatusValidation = validateDeliveryForRestock(delivery)
    if (!deliveryStatusValidation.valid) {
      return {
        success: false,
        error: deliveryStatusValidation.error,
      }
    }

    const warehouseScopeValidation = validateDeliveryWarehouseScope(
      delivery,
      effectiveScopeWarehouseId
    )
    if (!warehouseScopeValidation.valid) {
      return {
        success: false,
        error: warehouseScopeValidation.error,
      }
    }

    const alreadyRestocked = await isDeliveryAlreadyRestocked(
      deliveryId,
      deliveryType
    )

    if (alreadyRestocked) {
      return {
        success: false,
        error: "This return has already been processed",
      }
    }

    const order = await db.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        orderNumber: true,
        fulfillmentWarehouseId: true,
        orderItems: {
          select: {
            id: true,
            quantity: true,
            productVariantAssignmentId: true,
            warehouseStockId: true,
          },
        },
      },
    })

    if (!order) {
      return { success: false, error: "Order not found" }
    }

    if (!order.fulfillmentWarehouseId) {
      return { success: false, error: "Order has no fulfillment warehouse" }
    }

    if (
      effectiveScopeWarehouseId &&
      order.fulfillmentWarehouseId !== effectiveScopeWarehouseId
    ) {
      return {
        success: false,
        error: "Order does not belong to your warehouse",
      }
    }

    const orderItemIds = new Set(order.orderItems.map((i) => i.id))
    const inputItemIds = new Set(items.map((i) => i.orderItemId))

    if (orderItemIds.size !== inputItemIds.size) {
      return {
        success: false,
        error: "All items must be accounted for",
      }
    }

    for (const itemId of orderItemIds) {
      if (!inputItemIds.has(itemId)) {
        return {
          success: false,
          error: `Item ${itemId} is missing from the restock submission`,
        }
      }
    }

    for (const item of items) {
      const orderItem = order.orderItems.find(
        (oi) => oi.id === item.orderItemId
      )
      if (!orderItem) {
        return {
          success: false,
          error: `Order item ${item.orderItemId} not found`,
        }
      }

      if (
        item.restockedQuantity + item.damagedQuantity !==
        orderItem.quantity
      ) {
        return {
          success: false,
          error: `Quantities for item ${item.orderItemId} don't add up to original quantity (${orderItem.quantity})`,
        }
      }

      if (item.damagedQuantity > 0 && !item.damageReason) {
        return {
          success: false,
          error: "Damaged items must have a damage reason",
        }
      }
    }

    let restockedItems = 0
    let damagedItems = 0
    let totalQuantityRestocked = 0
    let totalQuantityDamaged = 0

    await db.$transaction(async (tx) => {
      for (const item of items) {
        const orderItem = order.orderItems.find(
          (oi) => oi.id === item.orderItemId
        )!

        await tx.orderItemReturn.create({
          data: {
            orderItemId: item.orderItemId,
            orderId: order.id,
            productVariantAssignmentId: item.productVariantAssignmentId,
            quantity: item.quantity,
            condition: item.condition,
            restockedQuantity: item.restockedQuantity,
            damagedQuantity: item.damagedQuantity,
            damageReason: item.damageReason,
            damageNotes: item.damageNotes,
            processedBy: userId,
          },
        })

        if (item.restockedQuantity > 0) {
          await tx.warehouseStock.update({
            where: { id: orderItem.warehouseStockId },
            data: {
              quantity: { increment: item.restockedQuantity },
            },
          })

          await tx.stockMovement.create({
            data: {
              type: "RETURN",
              productVariantAssignmentId: item.productVariantAssignmentId,
              quantity: item.restockedQuantity,
              fromLocation: "WAREHOUSE",
              toLocation: "WAREHOUSE",
              toWarehouseId: order.fulfillmentWarehouseId,
              orderId: order.id,
              userId,
              notes: `Stock restored for returned order ${order.orderNumber}`,
            },
          })

          restockedItems++
          totalQuantityRestocked += item.restockedQuantity
        }

        if (item.damagedQuantity > 0) {
          await tx.stockMovement.create({
            data: {
              type: "ADJUSTMENT",
              productVariantAssignmentId: item.productVariantAssignmentId,
              quantity: -item.damagedQuantity,
              fromLocation: "WAREHOUSE",
              fromWarehouseId: order.fulfillmentWarehouseId,
              orderId: order.id,
              userId,
              notes: `Damaged item from return ${order.orderNumber}: ${item.damageReason}${item.damageNotes ? ` - ${item.damageNotes}` : ""}`,
            },
          })

          damagedItems++
          totalQuantityDamaged += item.damagedQuantity
        }
      }

      if (deliveryType === "EXTERNAL") {
        await tx.deliveryOrder.update({
          where: { id: deliveryId },
          data: {
            stockRestored: true,
            returnReceivedAt: new Date(),
          },
        })
      } else {
        await tx.internalDelivery.update({
          where: { id: deliveryId },
          data: {
            stockRestored: true,
          },
        })
      }
    })

    revalidatePath("/[lang]/dashboards/admin/delivery/returns")
    revalidatePath("/[lang]/dashboards/admin/delivery/returns/restock")
    revalidatePath("/[lang]/dashboards/warehouse/delivery/returns")
    revalidatePath("/[lang]/dashboards/warehouse/delivery/returns/restock")
    revalidatePath("/[lang]/dashboards/admin/stock")
    revalidatePath("/[lang]/dashboards/warehouse/stock")

    return {
      success: true,
      data: {
        restockedItems,
        damagedItems,
        totalQuantityRestocked,
        totalQuantityDamaged,
      },
    }
  } catch (err) {
    return {
      success: false,
      error: getErrorMessage(err),
    }
  }
}
