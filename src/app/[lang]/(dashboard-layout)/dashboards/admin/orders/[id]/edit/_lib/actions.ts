"use server"

import { revalidatePath, revalidateTag } from "next/cache"
import { logTeamMemberActivity } from "@/actions/seller-team/activity"
import { ActivityTypes } from "@/actions/seller-team/activity-types"
import { auth } from "@/auth"

import type { OrderStatus } from "@prisma/client"
import type {
  EditCustomerLookupSchema,
  EditManualOrderItemsBatchSchema,
  EditOrderQRCodeSchema,
  EditOrderSchema,
} from "./validations"

import { requirePermission } from "@/lib/authorize"
import { normalizeCityName } from "@/lib/city-domain"
import { getEffectiveSellerId } from "@/lib/data-scope"
import { resolveOrderRoute } from "@/lib/fulfillment-routing/route-order"
import { getErrorMessage } from "@/lib/handle-error"
import { db } from "@/lib/prisma"
import { hasPermission } from "@/lib/rbac"

import {
  editCustomerLookupSchema,
  editManualOrderItemsBatchSchema,
  editOrderQRCodeSchema,
  editOrderSchema,
} from "./validations"

export interface OrderEditResult {
  success: boolean
  orderId?: number
  orderNumber?: string
  message?: string
  error?: string
}

// QR code scanning for order edit
export async function scanQRCodeForOrderEdit(
  input: EditOrderQRCodeSchema
): Promise<{
  success: boolean
  data?: any
  error?: string
}> {
  await requirePermission("orders:update")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    const validatedInput = editOrderQRCodeSchema.parse(input)

    // Get order details to get warehouse info
    const order = await db.order.findUnique({
      where: { id: validatedInput.orderId },
      select: {
        fulfillmentWarehouseId: true,
        status: true,
      },
    })

    if (!order) {
      return { success: false, error: "Order not found" }
    }

    if (!order.fulfillmentWarehouseId) {
      return { success: false, error: "Order has no warehouse assigned" }
    }

    // Parse QR code format: PRODUCTCODE-VARIANTID-ASSIGNMENTID
    const qrParts = validatedInput.code.split("-")
    if (qrParts.length !== 3) {
      return { success: false, error: "Invalid QR code format" }
    }

    const [productCode, , assignmentId] = qrParts
    const variantAssignmentId = parseInt(assignmentId)

    if (isNaN(variantAssignmentId)) {
      return { success: false, error: "Invalid QR code format" }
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
          where: { warehouseId: order.fulfillmentWarehouseId },
          select: {
            id: true,
            quantity: true,
            reservedQuantity: true,
          },
        },
      },
    })

    if (!assignment) {
      return { success: false, error: "Product not found" }
    }

    if (assignment.product.code !== productCode) {
      return { success: false, error: "QR code does not match product" }
    }

    if (assignment.product.status !== "AVAILABLE") {
      return { success: false, error: "Product is not available" }
    }

    const warehouseStock = assignment.warehouseStocks[0]
    if (!warehouseStock) {
      return {
        success: false,
        error: "Product not available in this warehouse",
      }
    }

    // Calculate available stock (excluding reservations from current order being edited)
    const currentOrderReservations = await db.orderItem.findMany({
      where: {
        orderId: validatedInput.orderId,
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
      return { success: false, error: "Product is out of stock" }
    }

    const result = {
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

    return {
      success: true,
      data: result,
    }
  } catch (error) {
    console.error("Error scanning QR code for order edit:", error)
    return {
      success: false,
      error: getErrorMessage(error),
    }
  }
}

// Add manual items to order edit cart
export async function addManualOrderItemsForEdit(
  input: EditManualOrderItemsBatchSchema
): Promise<{
  success: boolean
  data?: any[]
  error?: string
}> {
  await requirePermission("orders:update")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    const validatedInput = editManualOrderItemsBatchSchema.parse(input)

    // Get order details to get warehouse info
    const order = await db.order.findUnique({
      where: { id: validatedInput.orderId },
      select: {
        fulfillmentWarehouseId: true,
        status: true,
      },
    })

    if (!order) {
      return { success: false, error: "Order not found" }
    }

    if (!order.fulfillmentWarehouseId) {
      return { success: false, error: "Order has no warehouse assigned" }
    }

    const results = []

    for (const item of validatedInput.items) {
      // Get the warehouse stock
      const warehouseStock = await db.warehouseStock.findUnique({
        where: { id: item.warehouseStockId },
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
      })

      if (!warehouseStock) {
        continue // Skip invalid items
      }

      if (warehouseStock.warehouseId !== order.fulfillmentWarehouseId) {
        continue // Skip items not in the correct warehouse
      }

      if (
        warehouseStock.productVariantAssignment.product.status !== "AVAILABLE"
      ) {
        continue // Skip unavailable products
      }

      // Calculate available stock (excluding reservations from current order being edited)
      const currentOrderReservations = await db.orderItem.findMany({
        where: {
          orderId: validatedInput.orderId,
          productVariantAssignmentId: item.variantAssignmentId,
        },
        select: {
          quantity: true,
        },
      })

      const currentOrderReservedQty = currentOrderReservations.reduce(
        (sum, orderItem) => sum + orderItem.quantity,
        0
      )

      const availableStock =
        warehouseStock.quantity -
        warehouseStock.reservedQuantity +
        currentOrderReservedQty

      if (availableStock < item.quantity) {
        continue // Skip items without sufficient stock
      }

      const result = {
        productId: warehouseStock.productVariantAssignment.product.id,
        variantAssignmentId: warehouseStock.productVariantAssignment.id,
        warehouseStockId: warehouseStock.id,
        productName: warehouseStock.productVariantAssignment.product.name,
        productCode: warehouseStock.productVariantAssignment.product.code,
        variantDetails:
          warehouseStock.productVariantAssignment.productVariant?.name ||
          "No Variant",
        sellingPrice:
          warehouseStock.productVariantAssignment.product.sellingPrice,
        quantity: item.quantity,
        availableStock,
        imageUrl: warehouseStock.productVariantAssignment.product.images?.[0],
      }

      results.push(result)
    }

    return {
      success: true,
      data: results,
    }
  } catch (error) {
    console.error("Error adding manual items for order edit:", error)
    return {
      success: false,
      error: getErrorMessage(error),
    }
  }
}

// Customer lookup for order edit
export async function lookupCustomerForOrderEdit(
  input: EditCustomerLookupSchema
): Promise<{
  success: boolean
  data?: any
  error?: string
}> {
  await requirePermission("orders:update")

  try {
    const validatedInput = editCustomerLookupSchema.parse(input)

    const customer = await db.customer.findUnique({
      where: { phone: validatedInput.phone },
      include: {
        orders: {
          where: {
            id: { not: validatedInput.excludeOrderId }, // Exclude current order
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
      return {
        success: true,
        data: null,
      }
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

    const result = {
      ...customer,
      stats: {
        totalOrders,
        totalSpent,
        totalItems,
      },
    }

    return {
      success: true,
      data: result,
    }
  } catch (error) {
    console.error("Error looking up customer for order edit:", error)
    return {
      success: false,
      error: getErrorMessage(error),
    }
  }
}

// Main order edit function
export async function editOrder(
  orderData: EditOrderSchema
): Promise<OrderEditResult> {
  await requirePermission("orders:update")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    const validatedInput = editOrderSchema.parse(orderData)

    // Get current order to check permissions and status
    const currentOrder = await db.order.findUnique({
      where: { id: validatedInput.id },
      include: {
        orderItems: true,
      },
    })

    if (!currentOrder) {
      return { success: false, error: "Order not found" }
    }

    // Check permissions to edit this order
    // Allow: the order's seller (or their team members), warehouse managers, or admins
    const effectiveSellerId = await getEffectiveSellerId(session.user.id)
    const isOrderSeller = currentOrder.sellerId === effectiveSellerId

    // Check if user is a warehouse manager for this order's warehouse
    const userWarehouse = await db.warehouse.findFirst({
      where: {
        id: currentOrder.fulfillmentWarehouseId,
        managers: {
          some: { id: session.user.id },
        },
      },
    })
    const isWarehouseManager = !!userWarehouse

    // Check if user has admin access (can edit any order)
    const isAdmin = await hasPermission(
      session.user.id,
      "dashboard:admin:access"
    )

    if (!isOrderSeller && !isWarehouseManager && !isAdmin) {
      return {
        success: false,
        error: "You don't have permission to edit this order",
      }
    }

    // Orders in IN_DELIVERY, COMPLETED, RETURNED, or CANCELLED status cannot be edited by anyone
    const nonEditableStatuses = [
      "IN_DELIVERY",
      "COMPLETED",
      "RETURNED",
      "CANCELLED",
    ]
    if (nonEditableStatuses.includes(currentOrder.status)) {
      return {
        success: false,
        error: "This order can no longer be edited",
      }
    }

    // Sellers can only edit NOT_CONFIRMED and CONFIRMED orders (not PROCESSING)
    if (
      isOrderSeller &&
      !isWarehouseManager &&
      !isAdmin &&
      currentOrder.status === "PROCESSING"
    ) {
      return {
        success: false,
        error: "You don't have permission to edit processing orders",
      }
    }

    const result = await db.$transaction(
      async (tx) => {
        let customerId = validatedInput.customerId

        // Determine stock field to use based on order status:
        // - NOT_CONFIRMED: items are "reserved" → adjust reservedQuantity
        // - CONFIRMED/PROCESSING/IN_DELIVERY: items were already "sold" (quantity deducted,
        //   reservation cleared) → adjust quantity directly
        const isReservedState = currentOrder.status === "NOT_CONFIRMED"

        // Create or update customer
        if (customerId) {
          // Check if phone already belongs to a different customer
          const existingByPhone = await tx.customer.findUnique({
            where: { phone: validatedInput.customerInfo.phone },
          })

          if (existingByPhone && existingByPhone.id !== customerId) {
            // Phone belongs to another customer — switch to that customer
            customerId = existingByPhone.id
            await tx.customer.update({
              where: { id: existingByPhone.id },
              data: {
                name: validatedInput.customerInfo.name,
              },
            })
          } else {
            // Same customer or phone is free — safe to update
            await tx.customer.update({
              where: { id: customerId },
              data: {
                name: validatedInput.customerInfo.name,
                phone: validatedInput.customerInfo.phone,
              },
            })
          }
        } else {
          // No customerId — look up by phone or create new
          const existingCustomer = await tx.customer.findUnique({
            where: { phone: validatedInput.customerInfo.phone },
          })

          if (existingCustomer) {
            customerId = existingCustomer.id
            await tx.customer.update({
              where: { id: existingCustomer.id },
              data: {
                name: validatedInput.customerInfo.name,
              },
            })
          } else {
            const newCustomer = await tx.customer.create({
              data: {
                phone: validatedInput.customerInfo.phone,
                name: validatedInput.customerInfo.name,
              },
            })
            customerId = newCustomer.id
          }
        }

        // Handle removed items - restore stock
        if (validatedInput.removedItemIds.length > 0) {
          const removedItems = currentOrder.orderItems.filter((item) =>
            validatedInput.removedItemIds.includes(item.id)
          )

          for (const item of removedItems) {
            // Read fresh stock INSIDE the transaction
            const warehouseStock = await tx.warehouseStock.findFirst({
              where: {
                productVariantAssignmentId: item.productVariantAssignmentId,
                warehouseId: currentOrder.fulfillmentWarehouseId!,
              },
            })

            if (warehouseStock) {
              if (isReservedState) {
                // NOT_CONFIRMED: release the reservation
                await tx.warehouseStock.update({
                  where: { id: warehouseStock.id },
                  data: {
                    reservedQuantity: {
                      decrement: item.quantity,
                    },
                  },
                })
              } else {
                // CONFIRMED+: stock was already deducted, return it to quantity
                await tx.warehouseStock.update({
                  where: { id: warehouseStock.id },
                  data: {
                    quantity: {
                      increment: item.quantity,
                    },
                  },
                })
              }
            }

            // Create stock movement record
            await tx.stockMovement.create({
              data: {
                type: "RETURN",
                productVariantAssignmentId: item.productVariantAssignmentId,
                quantity: item.quantity,
                toLocation: "WAREHOUSE",
                toWarehouseId: currentOrder.fulfillmentWarehouseId!,
                orderId: currentOrder.id,
                userId: session.user.id,
                notes: `Order edit - item removed - ${currentOrder.orderNumber}`,
              },
            })
          }

          // Delete removed order items
          await tx.orderItem.deleteMany({
            where: {
              id: { in: validatedInput.removedItemIds },
            },
          })
        }

        // Handle existing item updates
        for (const itemUpdate of validatedInput.existingItems) {
          const currentItem = currentOrder.orderItems.find(
            (item) => item.id === itemUpdate.id
          )
          if (!currentItem) continue

          const quantityDiff = itemUpdate.quantity - currentItem.quantity

          // Update order item
          await tx.orderItem.update({
            where: { id: itemUpdate.id },
            data: {
              quantity: itemUpdate.quantity,
              price: itemUpdate.price,
              totalPrice: itemUpdate.totalPrice,
            },
          })

          // Adjust warehouse stock reservations if quantity changed
          if (quantityDiff !== 0) {
            // Read fresh stock INSIDE the transaction
            const warehouseStock = await tx.warehouseStock.findFirst({
              where: {
                productVariantAssignmentId:
                  currentItem.productVariantAssignmentId,
                warehouseId: currentOrder.fulfillmentWarehouseId!,
              },
            })

            if (warehouseStock) {
              if (isReservedState) {
                // NOT_CONFIRMED: adjust reservedQuantity
                if (quantityDiff > 0) {
                  // Increasing: check available stock
                  const availableStock =
                    warehouseStock.quantity - warehouseStock.reservedQuantity
                  if (availableStock < quantityDiff) {
                    throw new Error(
                      `Insufficient stock to increase quantity. Available: ${availableStock}, Increase requested: ${quantityDiff}`
                    )
                  }
                }

                await tx.warehouseStock.update({
                  where: { id: warehouseStock.id },
                  data: {
                    reservedQuantity: {
                      increment: quantityDiff,
                    },
                  },
                })
              } else {
                // CONFIRMED+: adjust quantity directly
                if (quantityDiff > 0) {
                  // Increasing: need more stock — check available (unreserved) quantity
                  const availableStock =
                    warehouseStock.quantity - warehouseStock.reservedQuantity
                  if (availableStock < quantityDiff) {
                    throw new Error(
                      `Insufficient stock to increase quantity. Available: ${availableStock}, Increase requested: ${quantityDiff}`
                    )
                  }
                  // Deduct from quantity (more items sold)
                  await tx.warehouseStock.update({
                    where: { id: warehouseStock.id },
                    data: {
                      quantity: {
                        decrement: quantityDiff,
                      },
                    },
                  })
                } else {
                  // Decreasing: return stock to quantity
                  await tx.warehouseStock.update({
                    where: { id: warehouseStock.id },
                    data: {
                      quantity: {
                        increment: Math.abs(quantityDiff),
                      },
                    },
                  })
                }
              }
            }

            // Create stock movement record for adjustment
            if (quantityDiff !== 0) {
              await tx.stockMovement.create({
                data: {
                  type: "ADJUSTMENT",
                  productVariantAssignmentId:
                    currentItem.productVariantAssignmentId,
                  quantity: quantityDiff,
                  fromLocation: "WAREHOUSE",
                  fromWarehouseId: currentOrder.fulfillmentWarehouseId!,
                  orderId: currentOrder.id,
                  userId: session.user.id,
                  notes: `Order edit - quantity updated from ${currentItem.quantity} to ${itemUpdate.quantity} - ${currentOrder.orderNumber}`,
                },
              })
            }
          }
        }

        // Handle new items
        for (const newItem of validatedInput.newItems) {
          // CRITICAL: Check stock availability before reserving
          const newItemStock = await tx.warehouseStock.findUnique({
            where: { id: newItem.warehouseStockId },
            select: { quantity: true, reservedQuantity: true },
          })

          if (!newItemStock) {
            throw new Error(`Stock record not found for new item`)
          }

          const availableNewItemStock =
            newItemStock.quantity - newItemStock.reservedQuantity
          if (availableNewItemStock < newItem.quantity) {
            throw new Error(
              `Insufficient stock for new item. Available: ${availableNewItemStock}, Requested: ${newItem.quantity}`
            )
          }

          // Create new order item
          await tx.orderItem.create({
            data: {
              orderId: validatedInput.id,
              productId: newItem.productId,
              productVariantAssignmentId: newItem.variantAssignmentId,
              warehouseStockId: newItem.warehouseStockId,
              quantity: newItem.quantity,
              price: newItem.price,
              totalPrice: newItem.price * newItem.quantity,
            },
          })

          // Reserve/deduct warehouse stock based on order status
          if (isReservedState) {
            // NOT_CONFIRMED: reserve stock
            await tx.warehouseStock.update({
              where: { id: newItem.warehouseStockId },
              data: {
                reservedQuantity: {
                  increment: newItem.quantity,
                },
              },
            })
          } else {
            // CONFIRMED+: deduct stock directly (sold)
            await tx.warehouseStock.update({
              where: { id: newItem.warehouseStockId },
              data: {
                quantity: {
                  decrement: newItem.quantity,
                },
              },
            })
          }

          // Create stock movement record
          await tx.stockMovement.create({
            data: {
              type: "ADJUSTMENT",
              productVariantAssignmentId: newItem.variantAssignmentId,
              quantity: newItem.quantity,
              fromLocation: "WAREHOUSE",
              fromWarehouseId: currentOrder.fulfillmentWarehouseId!,
              orderId: currentOrder.id,
              userId: session.user.id,
              notes: `Order edit - new item added - ${currentOrder.orderNumber}`,
            },
          })
        }

        // Calculate new totals
        const updatedOrderItems = await tx.orderItem.findMany({
          where: { orderId: validatedInput.id },
          select: {
            totalPrice: true,
            quantity: true,
            productVariantAssignmentId: true,
          },
        })

        // Handle status transitions during edit
        // After all item edits are done with the correct stock field based on original status,
        // we need to handle the conversion if status is also changing
        const isConfirming =
          currentOrder.status === "NOT_CONFIRMED" &&
          validatedInput.status === "CONFIRMED"
        const isRevertingToNotConfirmed =
          (currentOrder.status === "CONFIRMED" ||
            currentOrder.status === "PROCESSING") &&
          validatedInput.status === "NOT_CONFIRMED"

        if (isConfirming) {
          // NOT_CONFIRMED → CONFIRMED: convert all remaining reservations to actual sales
          for (const item of updatedOrderItems) {
            const warehouseStock = await tx.warehouseStock.findFirst({
              where: {
                productVariantAssignmentId: item.productVariantAssignmentId,
                warehouseId: currentOrder.fulfillmentWarehouseId!,
              },
            })

            if (warehouseStock) {
              if (warehouseStock.quantity < item.quantity) {
                throw new Error(
                  `Insufficient stock to confirm order. Available: ${warehouseStock.quantity}, Required: ${item.quantity}`
                )
              }

              await tx.warehouseStock.update({
                where: { id: warehouseStock.id },
                data: {
                  quantity: { decrement: item.quantity },
                  reservedQuantity: { decrement: item.quantity },
                },
              })
            }

            await tx.stockMovement.create({
              data: {
                type: "SALE",
                productVariantAssignmentId: item.productVariantAssignmentId,
                quantity: -item.quantity,
                fromLocation: "WAREHOUSE",
                fromWarehouseId: currentOrder.fulfillmentWarehouseId!,
                orderId: currentOrder.id,
                userId: session.user.id,
                notes: `Order confirmed during edit - ${currentOrder.orderNumber}`,
              },
            })
          }
        }

        if (isRevertingToNotConfirmed) {
          // CONFIRMED → NOT_CONFIRMED: convert sold items back to reservations
          for (const item of updatedOrderItems) {
            const warehouseStock = await tx.warehouseStock.findFirst({
              where: {
                productVariantAssignmentId: item.productVariantAssignmentId,
                warehouseId: currentOrder.fulfillmentWarehouseId!,
              },
            })

            if (warehouseStock) {
              await tx.warehouseStock.update({
                where: { id: warehouseStock.id },
                data: {
                  quantity: { increment: item.quantity },
                  reservedQuantity: { increment: item.quantity },
                },
              })
            }

            await tx.stockMovement.create({
              data: {
                type: "RETURN",
                productVariantAssignmentId: item.productVariantAssignmentId,
                quantity: item.quantity,
                toLocation: "WAREHOUSE",
                toWarehouseId: currentOrder.fulfillmentWarehouseId!,
                orderId: currentOrder.id,
                userId: session.user.id,
                notes: `Order reverted to not confirmed during edit - ${currentOrder.orderNumber}`,
              },
            })
          }
        }

        const newTotalPrice = updatedOrderItems.reduce(
          (sum, item) => sum + item.totalPrice,
          0
        )

        const destinationCity = validatedInput.destinationCityId
          ? await tx.city.findUnique({
              where: { id: validatedInput.destinationCityId },
              select: {
                id: true,
                name: true,
                isActive: true,
              },
            })
          : await tx.city.findFirst({
              where: {
                normalizedName: normalizeCityName(
                  validatedInput.customerInfo.city
                ),
                isActive: true,
              },
              select: {
                id: true,
                name: true,
                isActive: true,
              },
            })

        if (!destinationCity || !destinationCity.isActive) {
          throw new Error("Selected delivery city is not supported")
        }

        const route = await resolveOrderRoute(tx, {
          destinationCityId: destinationCity.id,
          items: updatedOrderItems.map((item) => ({
            variantAssignmentId: item.productVariantAssignmentId,
            quantity: item.quantity,
          })),
          sellerScoped: false,
          preferredWarehouseId: currentOrder.fulfillmentWarehouseId!,
        })

        if (!route) {
          throw new Error(
            "No eligible fulfillment route found for selected city and current cart"
          )
        }

        if (route.warehouseId !== currentOrder.fulfillmentWarehouseId) {
          throw new Error(
            "Selected city requires a different warehouse. Order edit does not support warehouse reassignment."
          )
        }

        // Update order
        const updatedOrder = await tx.order.update({
          where: { id: validatedInput.id },
          data: {
            customerId,
            address: validatedInput.customerInfo.address,
            destinationCityId: route.destinationCityId,
            destinationCityName: route.destinationCityName,
            pricingPolicyId: route.pricingPolicyId,
            pricingSource: route.pricingSource,
            routingDecision: {
              destinationCityId: route.destinationCityId,
              destinationCityName: route.destinationCityName,
              warehouseId: route.warehouseId,
              warehouseName: route.warehouseName,
              pricingPolicyId: route.pricingPolicyId,
              pricingSource: route.pricingSource,
              isLocal: route.isLocal,
              deliveryType: route.deliveryType,
            },
            deliveryFeeId: route.deliveryFeeId,
            deliveryFeeAmount: route.deliveryFeeAmount,
            totalPrice: newTotalPrice,
            paymentMethod: validatedInput.paymentMethod,
            status: validatedInput.status as OrderStatus,
            paymentStatus: validatedInput.paymentStatus,
            notes: validatedInput.notes,
            updatedAt: new Date(),
          },
        })

        return updatedOrder
      },
      {
        timeout: 60000, // 60 seconds timeout
      }
    )

    // Revalidate caches
    revalidateTag("orders")
    revalidateTag("customers")
    revalidateTag("warehouse-stock")
    revalidateTag(`warehouse-${currentOrder.fulfillmentWarehouseId}`)
    revalidateTag(`order-${validatedInput.id}`)

    // Revalidate specific paths
    revalidatePath("/dashboards/admin/orders")
    revalidatePath(`/dashboards/admin/orders/${validatedInput.id}`)
    revalidatePath(`/dashboards/admin/orders/${validatedInput.id}/edit`)

    const totalItems = await db.orderItem.count({
      where: { orderId: validatedInput.id },
    })

    // Log activity for team members
    await logTeamMemberActivity({
      action: ActivityTypes.ORDER_UPDATED,
      resourceType: "order",
      resourceId: String(result.id),
      metadata: {
        orderNumber: result.orderNumber,
        totalItems,
        totalValue: result.totalPrice,
        status: validatedInput.status,
      },
    })

    return {
      success: true,
      orderId: result.id,
      orderNumber: result.orderNumber,
      message: `Successfully updated order ${result.orderNumber} with ${totalItems} items`,
    }
  } catch (error) {
    console.error("Error editing order:", error)
    return {
      success: false,
      error: getErrorMessage(error),
    }
  }
}
