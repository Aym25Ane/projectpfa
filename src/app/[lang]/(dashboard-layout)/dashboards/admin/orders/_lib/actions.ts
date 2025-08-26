"use server"

import { revalidateTag } from "next/cache"
import { db } from "@/lib/prisma"
import { getErrorMessage } from "@/lib/handle-error"
import { updateOrderSchema, updateOrdersSchema, deleteOrdersSchema } from "./validations"
import type { UpdateOrderSchema, UpdateOrdersSchema, DeleteOrdersSchema } from "./validations"

export async function updateOrder(input: UpdateOrderSchema) {
  try {
    const validatedInput = updateOrderSchema.parse(input)

    // Get current order to check status change
    const currentOrder = await db.order.findUnique({
      where: { id: validatedInput.id },
      include: {
        orderItems: {
          include: {
            productVariantAssignment: {
              include: {
                mainStock: true,
                warehouseStocks: true
              }
            }
          }
        }
      }
    })

    if (!currentOrder) {
      throw new Error("Order not found")
    }

    // Check if status is changing from PENDING to CONFIRMED
    const isConfirming = currentOrder.status === 'PENDING' && validatedInput.status === 'CONFIRMED'

    await db.$transaction(async (tx) => {
      // Update the order
      await tx.order.update({
        where: { id: validatedInput.id },
        data: {
          ...(validatedInput.status && { status: validatedInput.status }),
          ...(validatedInput.paymentStatus && { paymentStatus: validatedInput.paymentStatus }),
          ...(validatedInput.notes !== undefined && { notes: validatedInput.notes }),
          ...(validatedInput.deliveryPersonId !== undefined && { deliveryPersonId: validatedInput.deliveryPersonId }),
          updatedAt: new Date(),
        },
      })

      // If confirming the order, update inventory
      if (isConfirming) {
        for (const orderItem of currentOrder.orderItems) {
          const { productVariantAssignment } = orderItem
          
          // Update MainStock
          if (productVariantAssignment.mainStock) {
            await tx.mainStock.update({
              where: { id: productVariantAssignment.mainStock.id },
              data: {
                quantity: {
                  decrement: orderItem.quantity
                },
                reservedQuantity: {
                  decrement: orderItem.quantity
                }
              }
            })
          }

          // Update WarehouseStock for the fulfillment warehouse
          const warehouseStock = productVariantAssignment.warehouseStocks.find(
            (ws: any) => ws.warehouseId === currentOrder.fulfillmentWarehouseId
          )
          
          if (warehouseStock) {
            await tx.warehouseStock.update({
              where: { id: warehouseStock.id },
              data: {
                quantity: {
                  decrement: orderItem.quantity
                },
                reservedQuantity: {
                  decrement: orderItem.quantity
                }
              }
            })
          }

          // Create stock movement record
          await tx.stockMovement.create({
            data: {
              type: 'SALE',
              productVariantAssignmentId: productVariantAssignment.id,
              quantity: -orderItem.quantity, // Negative for outgoing
              fromLocation: 'WAREHOUSE',
              fromWarehouseId: currentOrder.fulfillmentWarehouseId,
              orderId: currentOrder.id,
              userId: currentOrder.sellerId, // Use the seller as the user who performed the action
              notes: `Order confirmed - ${currentOrder.orderNumber}`,
            }
          })
        }
      }
    })

    revalidateTag("orders")
    revalidateTag("products")
    revalidateTag("warehouse-stock")
    revalidateTag(`warehouse-${currentOrder.fulfillmentWarehouseId}`)
    
    // Revalidate product tags for each product in the order
    if (isConfirming) {
      const productIds = [...new Set(currentOrder.orderItems.map(item => item.productVariantAssignment.productId))]
      productIds.forEach(productId => {
        revalidateTag(`product-${productId}`)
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
  try {
    const validatedInput = updateOrdersSchema.parse(input)

    // If status is changing to CONFIRMED, we need to handle inventory updates for each order
    if (validatedInput.status === 'CONFIRMED') {
      // Get all orders that are currently PENDING and being updated to CONFIRMED
      const ordersToConfirm = await db.order.findMany({
        where: {
          id: { in: validatedInput.ids },
          status: 'PENDING'
        },
        include: {
          orderItems: {
            include: {
              productVariantAssignment: {
                include: {
                  mainStock: true,
                  warehouseStocks: true
                }
              }
            }
          }
        }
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
            ...(validatedInput.status && { status: validatedInput.status }),
            ...(validatedInput.paymentStatus && { paymentStatus: validatedInput.paymentStatus }),
            updatedAt: new Date(),
          },
        })

        // Update inventory for orders being confirmed
        for (const order of ordersToConfirm) {
          for (const orderItem of order.orderItems) {
            const { productVariantAssignment } = orderItem
            
            // Update MainStock
            if (productVariantAssignment.mainStock) {
              await tx.mainStock.update({
                where: { id: productVariantAssignment.mainStock.id },
                data: {
                  quantity: {
                    decrement: orderItem.quantity
                  },
                  reservedQuantity: {
                    decrement: orderItem.quantity
                  }
                }
              })
            }

            // Update WarehouseStock for the fulfillment warehouse
            const warehouseStock = productVariantAssignment.warehouseStocks.find(
              (ws: any) => ws.warehouseId === order.fulfillmentWarehouseId
            )
            
            if (warehouseStock) {
              await tx.warehouseStock.update({
                where: { id: warehouseStock.id },
                data: {
                  quantity: {
                    decrement: orderItem.quantity
                  },
                  reservedQuantity: {
                    decrement: orderItem.quantity
                  }
                }
              })
            }

            // Create stock movement record
            await tx.stockMovement.create({
              data: {
                type: 'SALE',
                productVariantAssignmentId: productVariantAssignment.id,
                quantity: -orderItem.quantity,
                fromLocation: 'WAREHOUSE',
                fromWarehouseId: order.fulfillmentWarehouseId,
                orderId: order.id,
                userId: order.sellerId,
                notes: `Bulk order confirmation - ${order.orderNumber}`,
              }
            })
          }
        }
      })
      
      // Revalidate product and warehouse tags for confirmed orders
      const allProductIds = [...new Set(ordersToConfirm.flatMap((order: any) => 
        order.orderItems.map((item: any) => item.productVariantAssignment.productId)
      ))]
      allProductIds.forEach(productId => {
        revalidateTag(`product-${productId}`)
      })
      
      // Revalidate warehouse tags
      const allWarehouseIds = [...new Set(ordersToConfirm.map((order: any) => order.fulfillmentWarehouseId))]
      allWarehouseIds.forEach(warehouseId => {
        revalidateTag(`warehouse-${warehouseId}`)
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
          ...(validatedInput.status && { status: validatedInput.status }),
          ...(validatedInput.paymentStatus && { paymentStatus: validatedInput.paymentStatus }),
          updatedAt: new Date(),
        },
      })
    }

    revalidateTag("orders")
    revalidateTag("products")
    revalidateTag("warehouse-stock")
    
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

export async function deleteOrders(input: DeleteOrdersSchema) {
  try {
    const validatedInput = deleteOrdersSchema.parse(input)

    // First delete order items, then orders
    await db.$transaction(async (tx) => {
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
