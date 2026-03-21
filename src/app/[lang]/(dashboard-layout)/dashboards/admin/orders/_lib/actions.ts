"use server"

import { revalidatePath, revalidateTag } from "next/cache"
import { logTeamMemberActivity } from "@/actions/seller-team/activity"
import { ActivityTypes } from "@/actions/seller-team/activity-types"

import type {
  AddOrderItemSchema,
  DeleteOrdersSchema,
  RemoveOrderItemSchema,
  ReturnToConfirmedSchema,
  SendToProcessingSchema,
  UpdateOrderDeliveryCitySchema,
  UpdateOrderItemPriceSchema,
  UpdateOrderItemQuantitySchema,
  UpdateOrderSchema,
  UpdateOrderWithItemsSchema,
  UpdateOrdersSchema,
} from "./validations"

import { requirePermission } from "@/lib/authorize"
import { getErrorMessage } from "@/lib/handle-error"
import { db } from "@/lib/prisma"

import { calculateDeliveryFee } from "../new/_lib/delivery-utils"
import {
  addOrderItemSchema,
  deleteOrdersSchema,
  removeOrderItemSchema,
  returnToConfirmedSchema,
  sendToProcessingSchema,
  updateOrderDeliveryCitySchema,
  updateOrderItemPriceSchema,
  updateOrderItemQuantitySchema,
  updateOrderSchema,
  updateOrderWithItemsSchema,
  updateOrdersSchema,
} from "./validations"

export async function updateOrder(input: UpdateOrderSchema) {
  await requirePermission("orders:update")

  try {
    const validatedInput = updateOrderSchema.parse(input)

    // Get current order to check status change
    const currentOrder = await db.order.findUnique({
      where: { id: validatedInput.id },
      include: {
        orderItems: true,
      },
    })

    if (!currentOrder) {
      throw new Error("Order not found")
    }

    // Check if status is changing from NOT_CONFIRMED to CONFIRMED or CONFIRMED back to NOT_CONFIRMED
    const isConfirming =
      (currentOrder.status === "NOT_CONFIRMED" ||
        (currentOrder.status as string) === "FORCE_CONFIRMED") &&
      validatedInput.status === "CONFIRMED"
    const isRevertingToNotConfirmed =
      currentOrder.status === "CONFIRMED" &&
      validatedInput.status === "NOT_CONFIRMED"

    await db.$transaction(async (tx) => {
      // Update the order
      await tx.order.update({
        where: { id: validatedInput.id },
        data: {
          ...(validatedInput.status && {
            status:
              validatedInput.status === "FORCE_CONFIRMED"
                ? ("NOT_CONFIRMED" as any)
                : validatedInput.status,
          }),
          ...(validatedInput.paymentStatus && {
            paymentStatus: validatedInput.paymentStatus,
          }),
          ...(validatedInput.notes !== undefined && {
            notes: validatedInput.notes,
          }),
          ...(validatedInput.deliveryPersonId !== undefined && {
            deliveryPersonId: validatedInput.deliveryPersonId,
          }),
          updatedAt: new Date(),
        } as any,
      })

      // If confirming the order, update inventory (reserved → sold)
      if (isConfirming) {
        for (const orderItem of currentOrder.orderItems) {
          // CRITICAL: Read fresh stock INSIDE the transaction
          const warehouseStock = await tx.warehouseStock.findFirst({
            where: {
              productVariantAssignmentId: orderItem.productVariantAssignmentId,
              warehouseId: currentOrder.fulfillmentWarehouseId!,
            },
          })

          if (warehouseStock) {
            // CRITICAL: Check availability before decrementing
            if (warehouseStock.quantity < orderItem.quantity) {
              throw new Error(
                `Insufficient stock for order item. Available: ${warehouseStock.quantity}, Required: ${orderItem.quantity}`
              )
            }

            await tx.warehouseStock.update({
              where: { id: warehouseStock.id },
              data: {
                quantity: {
                  decrement: orderItem.quantity,
                },
                reservedQuantity: {
                  decrement: orderItem.quantity,
                },
              },
            })
          }

          // Create stock movement record
          await tx.stockMovement.create({
            data: {
              type: "SALE",
              productVariantAssignmentId: orderItem.productVariantAssignmentId,
              quantity: -orderItem.quantity, // Negative for outgoing
              fromLocation: "WAREHOUSE",
              fromWarehouseId: currentOrder.fulfillmentWarehouseId,
              orderId: currentOrder.id,
              userId: currentOrder.sellerId, // Use the seller as the user who performed the action
              notes: `Order confirmed - ${currentOrder.orderNumber}`,
            },
          })
        }
      }

      // If reverting to not confirmed, restore inventory (sold → reserved)
      if (isRevertingToNotConfirmed) {
        for (const orderItem of currentOrder.orderItems) {
          // Read fresh stock INSIDE the transaction
          const warehouseStock = await tx.warehouseStock.findFirst({
            where: {
              productVariantAssignmentId: orderItem.productVariantAssignmentId,
              warehouseId: currentOrder.fulfillmentWarehouseId!,
            },
          })

          if (warehouseStock) {
            await tx.warehouseStock.update({
              where: { id: warehouseStock.id },
              data: {
                quantity: {
                  increment: orderItem.quantity,
                },
                reservedQuantity: {
                  increment: orderItem.quantity,
                },
              },
            })
          }

          // Create stock movement record
          await tx.stockMovement.create({
            data: {
              type: "RETURN",
              productVariantAssignmentId: orderItem.productVariantAssignmentId,
              quantity: orderItem.quantity, // Positive for incoming
              toLocation: "WAREHOUSE",
              toWarehouseId: currentOrder.fulfillmentWarehouseId,
              orderId: currentOrder.id,
              userId: currentOrder.sellerId,
              notes: `Order reverted to not confirmed - restored as reserved - ${currentOrder.orderNumber}`,
            },
          })
        }
      }
    })

    revalidateTag("orders")
    revalidateTag("products")
    revalidateTag("warehouse-stock")
    revalidateTag(`warehouse-${currentOrder.fulfillmentWarehouseId}`)

    // Revalidate all order pages across all dashboards (include [lang] for dynamic segment)
    revalidatePath("/[lang]/dashboards/admin/orders", "layout")
    revalidatePath("/[lang]/dashboards/warehouse/orders", "layout")
    revalidatePath("/[lang]/dashboards/seller/orders", "layout")

    // Revalidate product tags for each product in the order
    if (isConfirming) {
      const productIds = [
        ...new Set(currentOrder.orderItems.map((item) => item.productId)),
      ]
      productIds.forEach((productId) => {
        revalidateTag(`product-${productId}`)
      })
    }

    // Log activity for team members
    if (
      validatedInput.status &&
      validatedInput.status !== currentOrder.status
    ) {
      await logTeamMemberActivity({
        action: ActivityTypes.ORDER_STATUS_CHANGED,
        resourceType: "order",
        resourceId: String(validatedInput.id),
        metadata: {
          orderNumber: currentOrder.orderNumber,
          previousStatus: currentOrder.status,
          newStatus: validatedInput.status,
        },
      })
    }

    if (
      validatedInput.paymentStatus &&
      validatedInput.paymentStatus !== currentOrder.paymentStatus
    ) {
      await logTeamMemberActivity({
        action: ActivityTypes.ORDER_PAYMENT_UPDATED,
        resourceType: "order",
        resourceId: String(validatedInput.id),
        metadata: {
          orderNumber: currentOrder.orderNumber,
          previousPaymentStatus: currentOrder.paymentStatus,
          newPaymentStatus: validatedInput.paymentStatus,
        },
      })
    }

    return {
      data: null,
      error: null,
    }
  } catch (err) {
    return {
      data: null,
      error: getErrorMessage(err),
    }
  }
}

export async function updateOrders(input: UpdateOrdersSchema) {
  await requirePermission("orders:update")

  try {
    const validatedInput = updateOrdersSchema.parse(input)

    // Handle inventory updates for status changes
    if (validatedInput.status === "CONFIRMED") {
      // Get order IDs that are currently NOT_CONFIRMED
      const ordersToConfirm = await db.order.findMany({
        where: {
          id: { in: validatedInput.ids },
          status: { in: ["NOT_CONFIRMED", "FORCE_CONFIRMED"] as any },
        },
        include: {
          orderItems: true,
        },
      })

      await db.$transaction(async (tx) => {
        // Update all orders
        await tx.order.updateMany({
          where: {
            id: {
              in: validatedInput.ids,
            },
          },
          data: {
            status:
              validatedInput.status === "FORCE_CONFIRMED"
                ? ("NOT_CONFIRMED" as any)
                : validatedInput.status,
            ...(validatedInput.paymentStatus && {
              paymentStatus: validatedInput.paymentStatus,
            }),
            updatedAt: new Date(),
          } as any,
        })

        // Update inventory for orders being confirmed (reserved → sold)
        for (const order of ordersToConfirm) {
          for (const orderItem of order.orderItems) {
            // CRITICAL: Read fresh stock INSIDE the transaction
            const warehouseStock = await tx.warehouseStock.findFirst({
              where: {
                productVariantAssignmentId:
                  orderItem.productVariantAssignmentId,
                warehouseId: order.fulfillmentWarehouseId!,
              },
            })

            if (warehouseStock) {
              // CRITICAL: Check availability before decrementing
              if (warehouseStock.quantity < orderItem.quantity) {
                throw new Error(
                  `Insufficient stock for order ${order.orderNumber}. Available: ${warehouseStock.quantity}, Required: ${orderItem.quantity}`
                )
              }

              await tx.warehouseStock.update({
                where: { id: warehouseStock.id },
                data: {
                  quantity: {
                    decrement: orderItem.quantity,
                  },
                  reservedQuantity: {
                    decrement: orderItem.quantity,
                  },
                },
              })
            }

            // Create stock movement record
            await tx.stockMovement.create({
              data: {
                type: "SALE",
                productVariantAssignmentId:
                  orderItem.productVariantAssignmentId,
                quantity: -orderItem.quantity,
                fromLocation: "WAREHOUSE",
                fromWarehouseId: order.fulfillmentWarehouseId,
                orderId: order.id,
                userId: order.sellerId,
                notes: `Bulk order confirmation - ${order.orderNumber}`,
              },
            })
          }
        }
      })

      // Revalidate product and warehouse tags for confirmed orders
      const allProductIds = [
        ...new Set(
          ordersToConfirm.flatMap((order) =>
            order.orderItems.map((item) => item.productId)
          )
        ),
      ]
      allProductIds.forEach((productId) => {
        revalidateTag(`product-${productId}`)
      })

      // Revalidate warehouse tags
      const allWarehouseIds = [
        ...new Set(
          ordersToConfirm.map((order) => order.fulfillmentWarehouseId)
        ),
      ]
      allWarehouseIds.forEach((warehouseId) => {
        if (warehouseId) revalidateTag(`warehouse-${warehouseId}`)
      })
    } else if (validatedInput.status === "NOT_CONFIRMED") {
      // Get all orders that are currently CONFIRMED and being reverted to NOT_CONFIRMED
      const ordersToRevert = await db.order.findMany({
        where: {
          id: { in: validatedInput.ids },
          status: { in: ["CONFIRMED", "FORCE_CONFIRMED"] as any },
        },
        include: {
          orderItems: true,
        },
      })

      await db.$transaction(async (tx) => {
        // Update all orders
        await tx.order.updateMany({
          where: {
            id: {
              in: validatedInput.ids,
            },
          },
          data: {
            status:
              validatedInput.status === "FORCE_CONFIRMED"
                ? ("NOT_CONFIRMED" as any)
                : validatedInput.status,
            ...(validatedInput.paymentStatus && {
              paymentStatus: validatedInput.paymentStatus,
            }),
            updatedAt: new Date(),
          } as any,
        })

        // Update inventory for orders being reverted (sold → reserved)
        for (const order of ordersToRevert) {
          for (const orderItem of order.orderItems) {
            // Read fresh stock INSIDE the transaction
            const warehouseStock = await tx.warehouseStock.findFirst({
              where: {
                productVariantAssignmentId:
                  orderItem.productVariantAssignmentId,
                warehouseId: order.fulfillmentWarehouseId!,
              },
            })

            if (warehouseStock) {
              await tx.warehouseStock.update({
                where: { id: warehouseStock.id },
                data: {
                  quantity: {
                    increment: orderItem.quantity,
                  },
                  reservedQuantity: {
                    increment: orderItem.quantity,
                  },
                },
              })
            }

            // Create stock movement record
            await tx.stockMovement.create({
              data: {
                type: "RETURN",
                productVariantAssignmentId:
                  orderItem.productVariantAssignmentId,
                quantity: orderItem.quantity,
                toLocation: "WAREHOUSE",
                toWarehouseId: order.fulfillmentWarehouseId,
                orderId: order.id,
                userId: order.sellerId,
                notes: `Bulk order revert to not confirmed - restored as reserved - ${order.orderNumber}`,
              },
            })
          }
        }
      })

      // Revalidate warehouse tags
      const allWarehouseIds = [
        ...new Set(ordersToRevert.map((order) => order.fulfillmentWarehouseId)),
      ]
      allWarehouseIds.forEach((warehouseId) => {
        if (warehouseId) revalidateTag(`warehouse-${warehouseId}`)
      })
    } else {
      // Regular update without inventory changes
      await db.order.updateMany({
        where: {
          id: {
            in: validatedInput.ids,
          },
        },
        data: {
          status:
            validatedInput.status === "FORCE_CONFIRMED"
              ? ("NOT_CONFIRMED" as any)
              : validatedInput.status,
          ...(validatedInput.paymentStatus && {
            paymentStatus: validatedInput.paymentStatus,
          }),
          updatedAt: new Date(),
        } as any,
      })
    }

    revalidateTag("orders")
    revalidateTag("products")
    revalidateTag("warehouse-stock")

    // Revalidate all order pages across all dashboards
    revalidatePath("/[lang]/dashboards/admin/orders", "layout")
    revalidatePath("/[lang]/dashboards/warehouse/orders", "layout")
    revalidatePath("/[lang]/dashboards/seller/orders", "layout")

    return {
      data: null,
      error: null,
    }
  } catch (err) {
    console.error("updateOrders error:", err)
    return {
      data: null,
      error: getErrorMessage(err),
    }
  }
}

export async function deleteOrders(input: DeleteOrdersSchema) {
  await requirePermission("orders:cancel")

  try {
    const validatedInput = deleteOrdersSchema.parse(input)

    // Check if any of the orders to be deleted are confirmed
    const ordersToCheck = await db.order.findMany({
      where: {
        id: { in: validatedInput.ids },
      },
      select: {
        id: true,
        orderNumber: true,
        status: true,
      },
    })

    // Prevent deletion of confirmed orders
    const confirmedOrders = ordersToCheck.filter(
      (order) => order.status === "CONFIRMED"
    )
    if (confirmedOrders.length > 0) {
      const orderNumbers = confirmedOrders
        .map((order) => order.orderNumber)
        .join(", ")
      throw new Error(
        `Cannot delete confirmed orders: ${orderNumbers}. Only not confirmed orders can be deleted.`
      )
    }

    // Get orders to be deleted with their items to handle inventory restoration (only NOT_CONFIRMED orders at this point)
    const ordersToDelete = await db.order.findMany({
      where: {
        id: { in: validatedInput.ids },
      },
      include: {
        orderItems: true,
      },
    })

    await db.$transaction(async (tx) => {
      // Process each order to restore inventory (all orders are NOT_CONFIRMED at this point)
      for (const order of ordersToDelete) {
        for (const orderItem of order.orderItems) {
          // Read fresh stock INSIDE the transaction
          const warehouseStock = await tx.warehouseStock.findFirst({
            where: {
              productVariantAssignmentId: orderItem.productVariantAssignmentId,
              warehouseId: order.fulfillmentWarehouseId!,
            },
          })

          if (warehouseStock) {
            await tx.warehouseStock.update({
              where: { id: warehouseStock.id },
              data: {
                reservedQuantity: {
                  decrement: orderItem.quantity,
                },
              },
            })
          }

          // Create stock movement record for restoration
          await tx.stockMovement.create({
            data: {
              type: "RETURN",
              productVariantAssignmentId: orderItem.productVariantAssignmentId,
              quantity: orderItem.quantity, // Positive for incoming
              toLocation: "WAREHOUSE",
              toWarehouseId: order.fulfillmentWarehouseId,
              orderId: order.id,
              userId: order.sellerId,
              notes: `Not confirmed order deleted - restored reserved quantity - ${order.orderNumber}`,
            },
          })
        }
      }

      // Delete order items first (due to foreign key constraints)
      await tx.orderItem.deleteMany({
        where: {
          orderId: {
            in: validatedInput.ids,
          },
        },
      })

      // Then delete orders
      await tx.order.deleteMany({
        where: {
          id: {
            in: validatedInput.ids,
          },
        },
      })
    })

    revalidateTag("orders")
    revalidateTag("products")
    revalidateTag("warehouse-stock")

    // Revalidate specific warehouse and product tags
    const allWarehouseIds = [
      ...new Set(ordersToDelete.map((order) => order.fulfillmentWarehouseId)),
    ]
    allWarehouseIds.forEach((warehouseId) => {
      if (warehouseId) revalidateTag(`warehouse-${warehouseId}`)
    })

    const allProductIds = [
      ...new Set(
        ordersToDelete.flatMap((order) =>
          order.orderItems.map((item) => item.productId)
        )
      ),
    ]
    allProductIds.forEach((productId) => {
      revalidateTag(`product-${productId}`)
    })

    return {
      data: null,
      error: null,
    }
  } catch (err) {
    return {
      data: null,
      error: getErrorMessage(err),
    }
  }
}

/**
 * Send orders to processing - Only for CONFIRMED orders
 * Can only be called by admin or warehouse users
 */
export async function sendToProcessing(input: SendToProcessingSchema) {
  await requirePermission("orders:update")

  try {
    const validatedInput = sendToProcessingSchema.parse(input)

    // Get all orders to check their current status
    const ordersToProcess = await db.order.findMany({
      where: {
        id: { in: validatedInput.ids },
      },
      select: {
        id: true,
        orderNumber: true,
        status: true,
      },
    })

    // Check that all orders are CONFIRMED
    const nonConfirmedOrders = ordersToProcess.filter(
      (order) => order.status !== "CONFIRMED"
    )
    if (nonConfirmedOrders.length > 0) {
      const orderNumbers = nonConfirmedOrders
        .map((order) => order.orderNumber)
        .join(", ")
      throw new Error(
        `Only confirmed orders can be sent to processing. The following orders are not confirmed: ${orderNumbers}`
      )
    }

    // Update all orders to PROCESSING
    await db.order.updateMany({
      where: {
        id: { in: validatedInput.ids },
        status: "CONFIRMED", // Extra safety check
      },
      data: {
        status: "PROCESSING",
        updatedAt: new Date(),
      },
    })

    revalidateTag("orders")
    revalidateTag("pending-orders")
    revalidateTag("confirmed-orders")
    revalidateTag("processing-orders")

    // Revalidate all order pages across all dashboards
    revalidatePath("/dashboards/admin/orders", "layout")
    revalidatePath("/dashboards/warehouse/orders", "layout")
    revalidatePath("/dashboards/seller/orders", "layout")

    return {
      data: null,
      error: null,
    }
  } catch (err) {
    return {
      data: null,
      error: getErrorMessage(err),
    }
  }
}

/**
 * Return orders to confirmed - Only for PROCESSING orders
 * Can only be called by admin or warehouse users
 */
export async function returnToConfirmed(input: ReturnToConfirmedSchema) {
  await requirePermission("orders:update")

  try {
    const validatedInput = returnToConfirmedSchema.parse(input)

    // Get all orders to check their current status
    const ordersToReturn = await db.order.findMany({
      where: {
        id: { in: validatedInput.ids },
      },
      select: {
        id: true,
        orderNumber: true,
        status: true,
      },
    })

    // Check that all orders are PROCESSING
    const nonProcessingOrders = ordersToReturn.filter(
      (order) => order.status !== "PROCESSING"
    )
    if (nonProcessingOrders.length > 0) {
      const orderNumbers = nonProcessingOrders
        .map((order) => order.orderNumber)
        .join(", ")
      throw new Error(
        `Only processing orders can be returned to confirmed. The following orders are not in processing: ${orderNumbers}`
      )
    }

    // Update all orders to CONFIRMED
    await db.order.updateMany({
      where: {
        id: { in: validatedInput.ids },
        status: "PROCESSING", // Extra safety check
      },
      data: {
        status: "CONFIRMED",
        updatedAt: new Date(),
      },
    })

    revalidateTag("orders")
    revalidateTag("pending-orders")
    revalidateTag("confirmed-orders")
    revalidateTag("processing-orders")

    // Revalidate all order pages across all dashboards
    revalidatePath("/dashboards/admin/orders", "layout")
    revalidatePath("/dashboards/warehouse/orders", "layout")
    revalidatePath("/dashboards/seller/orders", "layout")

    return {
      data: null,
      error: null,
    }
  } catch (err) {
    return {
      data: null,
      error: getErrorMessage(err),
    }
  }
}

export async function updateOrderWithItems(input: UpdateOrderWithItemsSchema) {
  await requirePermission("orders:update")

  try {
    const validatedInput = updateOrderWithItemsSchema.parse(input)

    // Get current order to check status change and compare items
    const currentOrder = await db.order.findUnique({
      where: { id: validatedInput.id },
      include: {
        orderItems: true,
      },
    })

    if (!currentOrder) {
      throw new Error("Order not found")
    }

    // Check if order can be edited (only NOT_CONFIRMED orders can have items modified)
    if (
      validatedInput.orderItems &&
      (currentOrder.status === "CONFIRMED" ||
        (currentOrder.status as string) === "FORCE_CONFIRMED")
    ) {
      throw new Error("Cannot edit items for confirmed orders")
    }

    // Check if status is changing from NOT_CONFIRMED to CONFIRMED
    const isConfirming =
      (currentOrder.status === "NOT_CONFIRMED" ||
        (currentOrder.status as string) === "FORCE_CONFIRMED") &&
      validatedInput.status === "CONFIRMED"

    await db.$transaction(async (tx) => {
      // Update the order basic information
      await tx.order.update({
        where: { id: validatedInput.id },
        data: {
          ...(validatedInput.status && {
            status:
              validatedInput.status === "FORCE_CONFIRMED"
                ? ("NOT_CONFIRMED" as any)
                : validatedInput.status,
          }),
          ...(validatedInput.paymentStatus && {
            paymentStatus: validatedInput.paymentStatus,
          }),
          ...(validatedInput.notes !== undefined && {
            notes: validatedInput.notes,
          }),
          ...(validatedInput.deliveryPersonId !== undefined && {
            deliveryPersonId: validatedInput.deliveryPersonId,
          }),
          updatedAt: new Date(),
        } as any,
      })

      // Handle order items updates if provided and order is NOT_CONFIRMED
      if (
        validatedInput.orderItems &&
        currentOrder.status === "NOT_CONFIRMED"
      ) {
        // Calculate inventory adjustments for changed quantities
        const inventoryAdjustments: Array<{
          variantAssignmentId: number
          warehouseId: number
          quantityDiff: number
          oldQuantity: number
          newQuantity: number
        }> = []

        // Update each order item
        for (const itemUpdate of validatedInput.orderItems) {
          const currentItem = currentOrder.orderItems.find(
            (item) => item.id === itemUpdate.id
          )
          if (!currentItem) continue

          const quantityDiff = itemUpdate.quantity - currentItem.quantity

          // Track inventory adjustment
          if (quantityDiff !== 0) {
            inventoryAdjustments.push({
              variantAssignmentId: currentItem.productVariantAssignmentId,
              warehouseId: currentOrder.fulfillmentWarehouseId!,
              quantityDiff,
              oldQuantity: currentItem.quantity,
              newQuantity: itemUpdate.quantity,
            })
          }

          // Update the order item
          await tx.orderItem.update({
            where: { id: itemUpdate.id },
            data: {
              quantity: itemUpdate.quantity,
              price: itemUpdate.price,
              totalPrice: itemUpdate.price * itemUpdate.quantity,
            },
          })
        }

        // Apply inventory adjustments for NOT_CONFIRMED orders (adjust reserved quantities)
        for (const adjustment of inventoryAdjustments) {
          // Update WarehouseStock reserved quantity
          const warehouseStock = await tx.warehouseStock.findFirst({
            where: {
              productVariantAssignmentId: adjustment.variantAssignmentId,
              warehouseId: adjustment.warehouseId,
            },
          })

          if (warehouseStock) {
            // CRITICAL: Check availability when increasing reservation
            if (adjustment.quantityDiff > 0) {
              const availableStock =
                warehouseStock.quantity - warehouseStock.reservedQuantity
              if (availableStock < adjustment.quantityDiff) {
                throw new Error(
                  `Insufficient stock to increase quantity. Available: ${availableStock}, Increase requested: ${adjustment.quantityDiff}`
                )
              }
            }

            await tx.warehouseStock.update({
              where: { id: warehouseStock.id },
              data: {
                reservedQuantity: {
                  increment: adjustment.quantityDiff,
                },
              },
            })
          }

          // Create stock movement record for the adjustment
          if (adjustment.quantityDiff !== 0) {
            await tx.stockMovement.create({
              data: {
                type: "ADJUSTMENT",
                productVariantAssignmentId: adjustment.variantAssignmentId,
                quantity: adjustment.quantityDiff,
                fromLocation: "WAREHOUSE",
                fromWarehouseId: adjustment.warehouseId,
                orderId: currentOrder.id,
                userId: currentOrder.sellerId,
                notes: `Order item quantity updated from ${adjustment.oldQuantity} to ${adjustment.newQuantity} - ${currentOrder.orderNumber}`,
              },
            })
          }
        }
      }

      // If confirming the order, update actual inventory (not just reserved)
      if (isConfirming) {
        for (const orderItem of currentOrder.orderItems) {
          // CRITICAL: Read fresh stock INSIDE the transaction
          const warehouseStock = await tx.warehouseStock.findFirst({
            where: {
              productVariantAssignmentId: orderItem.productVariantAssignmentId,
              warehouseId: currentOrder.fulfillmentWarehouseId!,
            },
          })

          if (warehouseStock) {
            // CRITICAL: Check availability before decrementing
            if (warehouseStock.quantity < orderItem.quantity) {
              throw new Error(
                `Insufficient stock for order confirmation. Available: ${warehouseStock.quantity}, Required: ${orderItem.quantity}`
              )
            }

            await tx.warehouseStock.update({
              where: { id: warehouseStock.id },
              data: {
                quantity: {
                  decrement: orderItem.quantity,
                },
                reservedQuantity: {
                  decrement: orderItem.quantity,
                },
              },
            })
          }

          // Create stock movement record for sale
          await tx.stockMovement.create({
            data: {
              type: "SALE",
              productVariantAssignmentId: orderItem.productVariantAssignmentId,
              quantity: -orderItem.quantity, // Negative for outgoing
              fromLocation: "WAREHOUSE",
              fromWarehouseId: currentOrder.fulfillmentWarehouseId!,
              orderId: currentOrder.id,
              userId: currentOrder.sellerId,
              notes: `Order confirmed - ${currentOrder.orderNumber}`,
            },
          })
        }
      }
    })

    revalidateTag("orders")
    revalidateTag("products")
    revalidateTag("warehouse-stock")
    revalidateTag(`warehouse-${currentOrder.fulfillmentWarehouseId}`)
    revalidateTag(`order-${currentOrder.id}`)

    // Revalidate product tags for each product in the order
    const productIds = [
      ...new Set(currentOrder.orderItems.map((item) => item.productId)),
    ]
    productIds.forEach((productId) => {
      revalidateTag(`product-${productId}`)
    })

    return {
      data: null,
      error: null,
    }
  } catch (err) {
    return {
      data: null,
      error: getErrorMessage(err),
    }
  }
}

export async function addOrderItem(data: AddOrderItemSchema) {
  await requirePermission("orders:update")

  try {
    const validatedInput = addOrderItemSchema.parse(data)

    // Start a transaction to ensure data consistency
    const result = await db.$transaction(async (tx) => {
      // Get the order to verify it exists and get warehouse info
      const order = await tx.order.findUnique({
        where: { id: validatedInput.orderId },
        select: {
          id: true,
          status: true,
          fulfillmentWarehouseId: true,
          totalPrice: true,
        },
      })

      if (!order) {
        throw new Error("Order not found")
      }

      if (
        order.status === "CONFIRMED" ||
        (order.status as string) === "FORCE_CONFIRMED"
      ) {
        throw new Error("Cannot add items to confirmed orders")
      }

      // Verify the product variant assignment exists and get the specific warehouse stock
      const warehouseStock = await tx.warehouseStock.findUnique({
        where: { id: validatedInput.warehouseStockId },
        include: {
          productVariantAssignment: {
            select: {
              id: true,
              productId: true,
            },
          },
        },
      })

      if (!warehouseStock) {
        throw new Error("Warehouse stock not found")
      }

      if (warehouseStock.warehouseId !== order.fulfillmentWarehouseId) {
        throw new Error("Product not available in the order's warehouse")
      }

      if (
        warehouseStock.productVariantAssignmentId !==
        validatedInput.productVariantAssignmentId
      ) {
        throw new Error("Product variant assignment mismatch")
      }

      const availableQuantity =
        warehouseStock.quantity - warehouseStock.reservedQuantity
      if (availableQuantity < validatedInput.quantity) {
        throw new Error(`Insufficient stock. Available: ${availableQuantity}`)
      }

      // Create the order item
      const orderItem = await tx.orderItem.create({
        data: {
          orderId: validatedInput.orderId,
          productId: warehouseStock.productVariantAssignment.productId,
          productVariantAssignmentId: validatedInput.productVariantAssignmentId,
          warehouseStockId: warehouseStock.id,
          quantity: validatedInput.quantity,
          price: validatedInput.price,
          totalPrice: validatedInput.quantity * validatedInput.price,
        },
        include: {
          productVariantAssignment: {
            include: {
              product: {
                select: {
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
            },
          },
        },
      })

      // Update warehouse stock reservation
      await tx.warehouseStock.update({
        where: { id: warehouseStock.id },
        data: {
          reservedQuantity: {
            increment: validatedInput.quantity,
          },
        },
      })

      // Update main stock reservation
      const mainStock = await tx.mainStock.findFirst({
        where: {
          productVariantAssignmentId: validatedInput.productVariantAssignmentId,
        },
      })

      if (mainStock) {
        await tx.mainStock.update({
          where: { id: mainStock.id },
          data: {
            reservedQuantity: {
              increment: validatedInput.quantity,
            },
          },
        })
      }

      // Recalculate order totals
      const orderItems = await tx.orderItem.findMany({
        where: { orderId: validatedInput.orderId },
        select: { totalPrice: true },
      })

      const newTotalPrice = orderItems.reduce(
        (sum, item) => sum + item.totalPrice,
        0
      )

      // Update order total price
      await tx.order.update({
        where: { id: validatedInput.orderId },
        data: { totalPrice: newTotalPrice },
      })

      return { orderItem, orderId: validatedInput.orderId }
    })

    // Revalidate cache
    revalidateTag(`order-${result.orderId}`)
    revalidateTag("orders")

    return { data: result.orderItem, error: null }
  } catch (error) {
    console.error("Error adding order item:", error)
    return {
      data: null,
      error: getErrorMessage(error),
    }
  }
}

export async function removeOrderItem(data: RemoveOrderItemSchema) {
  await requirePermission("orders:update")

  try {
    const validatedInput = removeOrderItemSchema.parse(data)

    const result = await db.$transaction(async (tx) => {
      // Get the order item to get quantity and order info
      const orderItem = await tx.orderItem.findUnique({
        where: { id: validatedInput.orderItemId },
        include: {
          order: {
            select: {
              id: true,
              status: true,
              fulfillmentWarehouseId: true,
            },
          },
        },
      })

      if (!orderItem) {
        throw new Error("Order item not found")
      }

      if (
        orderItem.order.status === "CONFIRMED" ||
        (orderItem.order.status as string) === "FORCE_CONFIRMED"
      ) {
        throw new Error("Cannot remove items from confirmed orders")
      }

      // Get the correct warehouse stock
      const warehouseStock = await tx.warehouseStock.findFirst({
        where: {
          warehouseId: orderItem.order.fulfillmentWarehouseId,
          productVariantAssignmentId: orderItem.productVariantAssignmentId,
        },
      })

      if (warehouseStock) {
        // Release the reserved stock
        await tx.warehouseStock.update({
          where: { id: warehouseStock.id },
          data: {
            reservedQuantity: {
              decrement: orderItem.quantity,
            },
          },
        })
      }

      // Update main stock reservation
      const mainStock = await tx.mainStock.findFirst({
        where: {
          productVariantAssignmentId: orderItem.productVariantAssignmentId,
        },
      })

      if (mainStock) {
        await tx.mainStock.update({
          where: { id: mainStock.id },
          data: {
            reservedQuantity: {
              decrement: orderItem.quantity,
            },
          },
        })
      }

      // Remove the order item
      await tx.orderItem.delete({
        where: { id: validatedInput.orderItemId },
      })

      // Recalculate order totals
      const remainingOrderItems = await tx.orderItem.findMany({
        where: { orderId: orderItem.orderId },
        select: { totalPrice: true },
      })

      const newTotalPrice = remainingOrderItems.reduce(
        (sum, item) => sum + item.totalPrice,
        0
      )

      // Update order total price
      await tx.order.update({
        where: { id: orderItem.orderId },
        data: { totalPrice: newTotalPrice },
      })

      return { orderId: orderItem.orderId, removedQuantity: orderItem.quantity }
    })

    // Revalidate cache
    revalidateTag(`order-${result.orderId}`)
    revalidateTag("orders")

    return { data: result, error: null }
  } catch (error) {
    console.error("Error removing order item:", error)
    return {
      data: null,
      error: getErrorMessage(error),
    }
  }
}

export async function updateOrderItemQuantity(
  data: UpdateOrderItemQuantitySchema
) {
  await requirePermission("orders:update")

  try {
    const validatedInput = updateOrderItemQuantitySchema.parse(data)

    const result = await db.$transaction(async (tx) => {
      // Get the current order item
      const currentOrderItem = await tx.orderItem.findUnique({
        where: { id: validatedInput.orderItemId },
        include: {
          order: {
            select: {
              id: true,
              status: true,
              fulfillmentWarehouseId: true,
            },
          },
        },
      })

      if (!currentOrderItem) {
        throw new Error("Order item not found")
      }

      if (
        currentOrderItem.order.status === "CONFIRMED" ||
        (currentOrderItem.order.status as string) === "FORCE_CONFIRMED"
      ) {
        throw new Error("Cannot modify items in confirmed orders")
      }

      // Get warehouse stock
      const warehouseStock = await tx.warehouseStock.findFirst({
        where: {
          warehouseId: currentOrderItem.order.fulfillmentWarehouseId,
          productVariantAssignmentId:
            currentOrderItem.productVariantAssignmentId,
        },
      })

      if (!warehouseStock) {
        throw new Error("Warehouse stock not found")
      }

      const quantityDifference =
        validatedInput.quantity - currentOrderItem.quantity
      const availableQuantity =
        warehouseStock.quantity -
        warehouseStock.reservedQuantity +
        currentOrderItem.quantity

      if (validatedInput.quantity > availableQuantity) {
        throw new Error(`Insufficient stock. Available: ${availableQuantity}`)
      }

      // Update the order item
      const updatedOrderItem = await tx.orderItem.update({
        where: { id: validatedInput.orderItemId },
        data: {
          quantity: validatedInput.quantity,
          totalPrice: validatedInput.quantity * currentOrderItem.price,
        },
        include: {
          productVariantAssignment: {
            include: {
              product: {
                select: {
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
            },
          },
        },
      })

      // Update warehouse stock reservation
      await tx.warehouseStock.update({
        where: { id: warehouseStock.id },
        data: {
          reservedQuantity: {
            increment: quantityDifference,
          },
        },
      })

      // Update main stock reservation
      const mainStock = await tx.mainStock.findFirst({
        where: {
          productVariantAssignmentId:
            currentOrderItem.productVariantAssignmentId,
        },
      })

      if (mainStock) {
        await tx.mainStock.update({
          where: { id: mainStock.id },
          data: {
            reservedQuantity: {
              increment: quantityDifference,
            },
          },
        })
      }

      // Recalculate order totals
      const orderItems = await tx.orderItem.findMany({
        where: { orderId: currentOrderItem.orderId },
        select: { totalPrice: true },
      })

      const newTotalPrice = orderItems.reduce(
        (sum, item) => sum + item.totalPrice,
        0
      )

      // Update order total price
      await tx.order.update({
        where: { id: currentOrderItem.orderId },
        data: { totalPrice: newTotalPrice },
      })

      return { orderItem: updatedOrderItem, orderId: currentOrderItem.orderId }
    })

    // Revalidate cache
    revalidateTag(`order-${result.orderId}`)
    revalidateTag("orders")

    return { data: result.orderItem, error: null }
  } catch (error) {
    console.error("Error updating order item quantity:", error)
    return {
      data: null,
      error: getErrorMessage(error),
    }
  }
}

export async function updateOrderItemPrice(data: UpdateOrderItemPriceSchema) {
  await requirePermission("orders:update")

  try {
    const validatedInput = updateOrderItemPriceSchema.parse(data)

    const result = await db.$transaction(async (tx) => {
      // Get the current order item
      const currentOrderItem = await tx.orderItem.findUnique({
        where: { id: validatedInput.orderItemId },
        include: {
          order: {
            select: {
              id: true,
              status: true,
            },
          },
        },
      })

      if (!currentOrderItem) {
        throw new Error("Order item not found")
      }

      if (
        currentOrderItem.order.status === "CONFIRMED" ||
        (currentOrderItem.order.status as string) === "FORCE_CONFIRMED"
      ) {
        throw new Error("Cannot modify items in confirmed orders")
      }

      // Update the order item price
      const updatedOrderItem = await tx.orderItem.update({
        where: { id: validatedInput.orderItemId },
        data: {
          price: validatedInput.price,
          totalPrice: currentOrderItem.quantity * validatedInput.price,
        },
        include: {
          productVariantAssignment: {
            include: {
              product: {
                select: {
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
            },
          },
        },
      })

      // Recalculate order totals
      const orderItems = await tx.orderItem.findMany({
        where: { orderId: currentOrderItem.orderId },
        select: { totalPrice: true },
      })

      const newTotalPrice = orderItems.reduce(
        (sum, item) => sum + item.totalPrice,
        0
      )

      // Update order total price
      await tx.order.update({
        where: { id: currentOrderItem.orderId },
        data: { totalPrice: newTotalPrice },
      })

      return { orderItem: updatedOrderItem, orderId: currentOrderItem.orderId }
    })

    // Revalidate cache
    revalidateTag(`order-${result.orderId}`)
    revalidateTag("orders")

    return { data: result.orderItem, error: null }
  } catch (error) {
    console.error("Error updating order item price:", error)
    return {
      data: null,
      error: getErrorMessage(error),
    }
  }
}

export async function updateOrderDeliveryCity(
  data: UpdateOrderDeliveryCitySchema
) {
  await requirePermission("orders:update")

  try {
    const validatedInput = updateOrderDeliveryCitySchema.parse(data)

    const result = await db.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: validatedInput.orderId },
        select: {
          id: true,
          totalPrice: true,
          fulfillmentWarehouseId: true,
          status: true,
        },
      })

      if (!order) {
        throw new Error("Order not found")
      }

      if (
        order.status === "CONFIRMED" ||
        (order.status as string) === "FORCE_CONFIRMED"
      ) {
        throw new Error("Cannot edit delivery city for confirmed orders")
      }

      const warehouse = await tx.warehouse.findUnique({
        where: { id: order.fulfillmentWarehouseId },
        select: {
          deliveryCompanyId: true,
        },
      })

      if (!warehouse) {
        throw new Error("Warehouse not found")
      }

      const deliveryFee = await tx.deliveryFee.findUnique({
        where: { id: validatedInput.deliveryFeeId },
        select: {
          id: true,
          city: true,
          fee: true,
          localFee: true,
          companyId: true,
        },
      })

      if (!deliveryFee) {
        throw new Error("Delivery city not found")
      }

      if (
        warehouse.deliveryCompanyId &&
        deliveryFee.companyId !== warehouse.deliveryCompanyId
      ) {
        throw new Error(
          "Selected city does not belong to this warehouse delivery company"
        )
      }

      const deliveryResult = await calculateDeliveryFee(
        order.fulfillmentWarehouseId,
        deliveryFee.city
      )

      if (!deliveryResult) {
        throw new Error("No delivery fee found for selected city")
      }

      const updatedOrder = await tx.order.update({
        where: { id: order.id },
        data: {
          deliveryFeeId: deliveryResult.deliveryFeeId,
          deliveryFeeAmount: deliveryResult.fee,
          updatedAt: new Date(),
        },
        include: {
          deliveryFee: {
            select: {
              city: true,
            },
          },
        },
      })

      return {
        orderId: updatedOrder.id,
        city: updatedOrder.deliveryFee.city,
        deliveryFeeAmount: updatedOrder.deliveryFeeAmount,
        grandTotal: updatedOrder.totalPrice + updatedOrder.deliveryFeeAmount,
      }
    })

    revalidateTag(`order-${result.orderId}`)
    revalidateTag("orders")
    revalidateTag("processing-orders")
    revalidateTag("delivery-fees")

    revalidatePath("/[lang]/dashboards/admin/orders", "layout")
    revalidatePath("/[lang]/dashboards/warehouse/orders", "layout")
    revalidatePath("/[lang]/dashboards/seller/orders", "layout")

    return {
      data: result,
      error: null,
    }
  } catch (error) {
    console.error("Error updating order delivery city:", error)
    return {
      data: null,
      error: getErrorMessage(error),
    }
  }
}
