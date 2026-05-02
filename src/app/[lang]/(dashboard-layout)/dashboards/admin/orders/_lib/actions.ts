"use server"

import { revalidatePath, revalidateTag } from "next/cache"
import { logTeamMemberActivity } from "@/actions/seller-team/activity"
import { ActivityTypes } from "@/actions/seller-team/activity-types"
import { auth } from "@/auth"

import type {
  AddOrderItemSchema,
  DeleteOrdersSchema,
  EditOrderGroupSchema,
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
import type { OrderCreationResult } from "../new/types"

import { requirePermission } from "@/lib/authorize"
import { normalizeCityName } from "@/lib/city-domain"
import { getEffectiveSellerId } from "@/lib/data-scope"
import { planSplitOrderRoutes } from "@/lib/fulfillment-routing/plan-split-order"
import { resolveOrderRoute } from "@/lib/fulfillment-routing/route-order"
import { getErrorMessage } from "@/lib/handle-error"
import { notifyNewOrder } from "@/lib/notifications"
import { evaluateForceConfirmRisk } from "@/lib/order-risk/engine"
import { resolveOrderStatusFromRisk } from "@/lib/order-risk/order-status"
import { db } from "@/lib/prisma"
import { hasPermission } from "@/lib/rbac"

import {
  addOrderItemSchema,
  deleteOrdersSchema,
  editOrderGroupSchema,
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

function appendOrderNote(existingNote: string | null, addition: string) {
  const trimmedExisting = existingNote?.trim()
  const trimmedAddition = addition.trim()

  if (!trimmedExisting) {
    return trimmedAddition
  }

  return `${trimmedExisting}\n\n${trimmedAddition}`
}

export async function editOrderGroup(
  input: EditOrderGroupSchema
): Promise<OrderCreationResult> {
  await requirePermission("orders:update")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    const validatedInput = editOrderGroupSchema.parse(input)
    const effectiveSellerId = await getEffectiveSellerId(session.user.id)
    const isAdmin = await hasPermission(
      session.user.id,
      "dashboard:admin:access"
    )

    const result = await db.$transaction(
      async (tx) => {
        const splitGroup = await tx.orderSplitGroup.findUnique({
          where: { id: validatedInput.splitGroupId },
          select: {
            id: true,
            sellerId: true,
            createdById: true,
            orders: {
              orderBy: { id: "asc" },
              include: {
                orderItems: true,
              },
            },
          },
        })

        if (!splitGroup || splitGroup.orders.length === 0) {
          throw new Error("Split order group not found")
        }

        if (!isAdmin && splitGroup.sellerId !== effectiveSellerId) {
          throw new Error("You don't have permission to edit this split order")
        }

        const nonEditableOrder = splitGroup.orders.find(
          (order) =>
            order.status !== "NOT_CONFIRMED" &&
            order.status !== "FORCE_CONFIRMED" &&
            order.status !== "CONFIRMED"
        )

        if (nonEditableOrder) {
          throw new Error(
            `Order ${nonEditableOrder.orderNumber} can no longer be edited`
          )
        }

        const seller = await tx.user.findUnique({
          where: { id: splitGroup.sellerId },
          select: { firstName: true, storeName: true },
        })

        if (!seller) {
          throw new Error("Seller not found")
        }

        const allowedWarehouseIds = Array.from(
          new Set(
            splitGroup.orders.map((order) => order.fulfillmentWarehouseId)
          )
        )
        const stockCredits = splitGroup.orders.flatMap((order) =>
          order.orderItems.map((item) => ({
            warehouseId: order.fulfillmentWarehouseId,
            variantAssignmentId: item.productVariantAssignmentId,
            quantity: item.quantity,
          }))
        )

        for (const order of splitGroup.orders) {
          const keepsReservedStock =
            order.status === "NOT_CONFIRMED" || order.status === "FORCE_CONFIRMED"

          for (const item of order.orderItems) {
            if (keepsReservedStock) {
              await tx.warehouseStock.update({
                where: { id: item.warehouseStockId },
                data: {
                  reservedQuantity: {
                    decrement: item.quantity,
                  },
                },
              })
            } else {
              await tx.warehouseStock.update({
                where: { id: item.warehouseStockId },
                data: {
                  quantity: {
                    increment: item.quantity,
                  },
                },
              })
            }

            await tx.stockMovement.create({
              data: {
                type: "RETURN",
                productVariantAssignmentId: item.productVariantAssignmentId,
                quantity: item.quantity,
                toLocation: "WAREHOUSE",
                toWarehouseId: order.fulfillmentWarehouseId,
                orderId: order.id,
                userId: session.user.id,
                notes: `Split group edit - reversing ${order.orderNumber}`,
              },
            })
          }
        }

        let customerId = validatedInput.customerId

        if (customerId) {
          const existingByPhone = await tx.customer.findUnique({
            where: { phone: validatedInput.customerInfo.phone },
          })

          if (existingByPhone && existingByPhone.id !== customerId) {
            customerId = existingByPhone.id
            await tx.customer.update({
              where: { id: existingByPhone.id },
              data: {
                name: validatedInput.customerInfo.name,
              },
            })
          } else {
            await tx.customer.update({
              where: { id: customerId },
              data: {
                name: validatedInput.customerInfo.name,
                phone: validatedInput.customerInfo.phone,
              },
            })
          }
        } else {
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
            const createdCustomer = await tx.customer.create({
              data: {
                phone: validatedInput.customerInfo.phone,
                name: validatedInput.customerInfo.name,
              },
            })
            customerId = createdCustomer.id
          }
        }

        if (!customerId) {
          throw new Error("Customer could not be resolved")
        }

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

        const requestedRouteItems = validatedInput.items.map((item) => ({
          variantAssignmentId: item.variantAssignmentId,
          quantity: item.quantity,
        }))

        const requestedSplitItems = validatedInput.items.map((item) => ({
          variantAssignmentId: item.variantAssignmentId,
          quantity: item.quantity,
          sellingPrice: item.sellingPrice,
        }))

        const itemInputByVariant = new Map(
          validatedInput.items.map((item) => [
            item.variantAssignmentId,
            {
              productId: item.productId,
              sellingPrice: item.sellingPrice,
            },
          ])
        )

        const singleRoute = await resolveOrderRoute(tx, {
          destinationCityId: destinationCity.id,
          allowedWarehouseIds,
          items: requestedRouteItems,
          sellerScoped: true,
          stockCredits,
        })

        const ordersToCreate = [] as Array<{
          warehouseId: number
          warehouseName: string
          destinationCityId: number
          destinationCityName: string
          pricingPolicyId: number | null
          pricingSource: "CITY_POLICY" | "CITY_WAREHOUSE_OVERRIDE"
          deliveryFeeId: number
          deliveryFeeAmount: number
          deliveryType: "LOCAL" | "INTER_CITY"
          isLocal: boolean
          items: Array<{
            productId: number
            variantAssignmentId: number
            warehouseStockId: number
            quantity: number
            sellingPrice: number
            costPrice: number | null
          }>
        }>

        if (singleRoute) {
          ordersToCreate.push({
            warehouseId: singleRoute.warehouseId,
            warehouseName: singleRoute.warehouseName,
            destinationCityId: singleRoute.destinationCityId,
            destinationCityName: singleRoute.destinationCityName,
            pricingPolicyId: singleRoute.pricingPolicyId,
            pricingSource: singleRoute.pricingSource,
            deliveryFeeId: singleRoute.deliveryFeeId,
            deliveryFeeAmount: singleRoute.deliveryFeeAmount,
            deliveryType: singleRoute.deliveryType,
            isLocal: singleRoute.isLocal,
            items: singleRoute.items.map((routeItem) => {
              const inputItem = itemInputByVariant.get(
                routeItem.variantAssignmentId
              )
              const requestedItem = requestedRouteItems.find(
                (item) =>
                  item.variantAssignmentId === routeItem.variantAssignmentId
              )

              if (!inputItem || !requestedItem) {
                throw new Error(
                  `Missing input payload for variant ${routeItem.variantAssignmentId}`
                )
              }

              return {
                productId: inputItem.productId,
                variantAssignmentId: routeItem.variantAssignmentId,
                warehouseStockId: routeItem.warehouseStockId,
                quantity: requestedItem.quantity,
                sellingPrice: inputItem.sellingPrice,
                costPrice: routeItem.costPrice,
              }
            }),
          })
        } else {
          const splitReplacementOrders = await planSplitOrderRoutes(tx, {
            destinationCityId: destinationCity.id,
            allowedWarehouseIds,
            items: requestedSplitItems,
            sellerScoped: true,
            maxSplitOrders: validatedInput.maxSplitOrders,
            stockCredits,
          })

          if (!splitReplacementOrders.success) {
            throw new Error(
              splitReplacementOrders.message ??
                "Could not resolve a replacement routing plan"
            )
          }

          for (const plannedOrder of splitReplacementOrders.orders) {
            ordersToCreate.push({
              warehouseId: plannedOrder.warehouseId,
              warehouseName: plannedOrder.warehouseName,
              destinationCityId: splitReplacementOrders.destinationCityId,
              destinationCityName: splitReplacementOrders.destinationCityName,
              pricingPolicyId: plannedOrder.pricingPolicyId,
              pricingSource: plannedOrder.pricingSource,
              deliveryFeeId: plannedOrder.deliveryFeeId,
              deliveryFeeAmount: plannedOrder.deliveryFeeAmount,
              deliveryType: plannedOrder.deliveryType,
              isLocal: plannedOrder.isLocal,
              items: plannedOrder.items.map((plannedItem) => {
                const inputItem = itemInputByVariant.get(
                  plannedItem.variantAssignmentId
                )

                if (!inputItem) {
                  throw new Error(
                    `Missing input payload for variant ${plannedItem.variantAssignmentId}`
                  )
                }

                return {
                  productId: inputItem.productId,
                  variantAssignmentId: plannedItem.variantAssignmentId,
                  warehouseStockId: plannedItem.warehouseStockId,
                  quantity: plannedItem.quantity,
                  sellingPrice: inputItem.sellingPrice,
                  costPrice: plannedItem.costPrice,
                }
              }),
            })
          }
        }

        const risk = await evaluateForceConfirmRisk(
          {
            customerId,
            sellerId: splitGroup.sellerId,
          },
          tx
        )

        const effectiveStatus = resolveOrderStatusFromRisk(
          validatedInput.status,
          risk.decision
        )

        const createdOrders: Array<{
          id: number
          orderNumber: string
          fulfillmentWarehouseId: number
          totalPrice: number
          deliveryFeeAmount: number
          totalItems: number
        }> = []

        const newSplitGroup =
          ordersToCreate.length > 1
            ? await tx.orderSplitGroup.create({
                data: {
                  sellerId: splitGroup.sellerId,
                  customerId,
                  destinationCityId: destinationCity.id,
                  createdById: splitGroup.createdById ?? splitGroup.sellerId,
                  notes: validatedInput.notes,
                },
                select: {
                  id: true,
                },
              })
            : null

        const now = Date.now()
        const dateStr = new Date().toISOString().split("T")[0]
        const sellerIdentifier = seller.storeName || seller.firstName || "seller"
        const orderNumberPrefix = `${sellerIdentifier}_${dateStr}_${now
          .toString()
          .slice(-6)}`

        for (let index = 0; index < ordersToCreate.length; index += 1) {
          const plannedOrder = ordersToCreate[index]
          const totalPrice = plannedOrder.items.reduce(
            (sum, item) => sum + item.sellingPrice * (item.quantity ?? 0),
            0
          )
          const totalItems = plannedOrder.items.reduce(
            (sum, item) => sum + (item.quantity ?? 0),
            0
          )
          const orderNumber =
            ordersToCreate.length > 1
              ? `${orderNumberPrefix}-S${index + 1}`
              : orderNumberPrefix

          const order = await tx.order.create({
            data: {
              orderNumber,
              sellerId: splitGroup.sellerId,
              customerId,
              address: validatedInput.customerInfo.address,
              destinationCityId: plannedOrder.destinationCityId,
              destinationCityName: plannedOrder.destinationCityName,
              pricingPolicyId: plannedOrder.pricingPolicyId,
              pricingSource: plannedOrder.pricingSource,
              routingDecision: {
                destinationCityId: plannedOrder.destinationCityId,
                destinationCityName: plannedOrder.destinationCityName,
                warehouseId: plannedOrder.warehouseId,
                warehouseName: plannedOrder.warehouseName,
                pricingPolicyId: plannedOrder.pricingPolicyId,
                pricingSource: plannedOrder.pricingSource,
                isLocal: plannedOrder.isLocal,
                deliveryType: plannedOrder.deliveryType,
              },
              splitGroupId: newSplitGroup?.id,
              deliveryFeeId: plannedOrder.deliveryFeeId,
              deliveryFeeAmount: plannedOrder.deliveryFeeAmount,
              totalPrice,
              paymentMethod: validatedInput.paymentMethod,
              paymentStatus: validatedInput.paymentStatus ?? "UNPAID",
              status: effectiveStatus,
              notes: validatedInput.notes,
              fulfillmentWarehouseId: plannedOrder.warehouseId,
            },
          })

          await (
            tx as unknown as {
              orderRiskAssessment: { create: (args: any) => Promise<any> }
            }
          ).orderRiskAssessment.create({
            data: {
              orderId: order.id,
              customerId,
              sellerId: splitGroup.sellerId,
              policyId: risk.policyId,
              policyVersion: risk.policyVersion,
              decision: risk.decision,
              score: risk.score,
              triggeredRules: risk.triggeredRules,
              metricsSnapshot: risk.metricsSnapshot,
            },
          })

          for (const item of plannedOrder.items) {
            const quantity = item.quantity ?? 0

            await tx.orderItem.create({
              data: {
                orderId: order.id,
                productId: item.productId,
                productVariantAssignmentId: item.variantAssignmentId,
                warehouseStockId: item.warehouseStockId,
                quantity,
                price: item.sellingPrice,
                costPrice: item.costPrice,
                totalPrice: item.sellingPrice * quantity,
              },
            })

            if (
              effectiveStatus === "NOT_CONFIRMED" ||
              effectiveStatus === "FORCE_CONFIRMED"
            ) {
              await tx.warehouseStock.update({
                where: { id: item.warehouseStockId },
                data: {
                  reservedQuantity: {
                    increment: quantity,
                  },
                },
              })

              await tx.stockMovement.create({
                data: {
                  type: "ADJUSTMENT",
                  productVariantAssignmentId: item.variantAssignmentId,
                  quantity,
                  fromLocation: "WAREHOUSE",
                  fromWarehouseId: plannedOrder.warehouseId,
                  orderId: order.id,
                  userId: session.user.id,
                  notes: `Split group edit - reserved quantity for ${orderNumber}`,
                },
              })
            } else {
              await tx.warehouseStock.update({
                where: { id: item.warehouseStockId },
                data: {
                  quantity: {
                    decrement: quantity,
                  },
                },
              })

              await tx.stockMovement.create({
                data: {
                  type: "SALE",
                  productVariantAssignmentId: item.variantAssignmentId,
                  quantity: -quantity,
                  fromLocation: "WAREHOUSE",
                  fromWarehouseId: plannedOrder.warehouseId,
                  orderId: order.id,
                  userId: session.user.id,
                  notes: `Split group edit - sold quantity for ${orderNumber}`,
                },
              })
            }
          }

          createdOrders.push({
            id: order.id,
            orderNumber: order.orderNumber,
            fulfillmentWarehouseId: order.fulfillmentWarehouseId,
            totalPrice: order.totalPrice,
            deliveryFeeAmount: order.deliveryFeeAmount,
            totalItems,
          })
        }

        const replacementSummary = `Replaced by split group edit: ${createdOrders
          .map((order) => order.orderNumber)
          .join(", ")}`

        for (const order of splitGroup.orders) {
          await tx.order.update({
            where: { id: order.id },
            data: {
              status: "CANCELLED",
              notes: appendOrderNote(order.notes, replacementSummary),
              updatedAt: new Date(),
            },
          })
        }

        return {
          createdOrders,
          oldOrderIds: splitGroup.orders.map((order) => order.id),
          oldOrderNumbers: splitGroup.orders.map((order) => order.orderNumber),
          oldWarehouseIds: splitGroup.orders.map(
            (order) => order.fulfillmentWarehouseId
          ),
          splitGroupId: newSplitGroup?.id,
          effectiveStatus,
          risk,
          sellerId: splitGroup.sellerId,
          sellerStoreName: seller.storeName || seller.firstName || undefined,
        }
      },
      {
        timeout: 60000,
      }
    )

    revalidateTag("orders")
    revalidateTag("customers")
    revalidateTag("warehouse-stock")
    revalidateTag("stock-movements")

    const affectedWarehouseIds = new Set<number>([
      ...result.oldWarehouseIds,
      ...result.createdOrders.map((order) => order.fulfillmentWarehouseId),
    ])

    for (const warehouseId of affectedWarehouseIds) {
      revalidateTag(`warehouse-${warehouseId}`)
    }

    for (const orderId of result.oldOrderIds) {
      revalidateTag(`order-${orderId}`)
    }

    for (const order of result.createdOrders) {
      revalidateTag(`order-${order.id}`)
    }

    revalidatePath("/[lang]/dashboards/admin/orders", "layout")
    revalidatePath("/[lang]/dashboards/warehouse/orders", "layout")
    revalidatePath("/[lang]/dashboards/seller/orders", "layout")

    await logTeamMemberActivity({
      action: ActivityTypes.ORDER_UPDATED,
      resourceType: "order",
      resourceId: result.createdOrders.map((order) => order.id).join(","),
      metadata: {
        splitOrderEdit: true,
        replacedOrderNumbers: result.oldOrderNumbers,
        orderNumbers: result.createdOrders.map((order) => order.orderNumber),
        splitCount: result.createdOrders.length,
        status: result.effectiveStatus,
        riskDecision: result.risk.decision,
      },
    })

    await Promise.all(
      result.createdOrders.map((order) =>
        notifyNewOrder({
          orderId: order.id,
          orderNumber: order.orderNumber,
          sellerId: result.sellerId,
          warehouseId: order.fulfillmentWarehouseId,
          totalPrice: order.totalPrice,
          totalItems: order.totalItems,
          sellerStoreName: result.sellerStoreName,
        }).catch((error) => {
          console.error(
            "[Notifications] Failed to send split edit order notification:",
            error
          )
        })
      )
    )

    const totalItems = result.createdOrders.reduce(
      (sum, order) => sum + order.totalItems,
      0
    )
    const totalValue = result.createdOrders.reduce(
      (sum, order) => sum + order.totalPrice,
      0
    )
    const totalDeliveryFee = result.createdOrders.reduce(
      (sum, order) => sum + order.deliveryFeeAmount,
      0
    )

    return {
      success: true,
      orderIds: result.createdOrders.map((order) => order.id),
      orderNumbers: result.createdOrders.map((order) => order.orderNumber),
      splitCount: result.createdOrders.length,
      splitGroupId: result.splitGroupId,
      totalItems,
      totalValue,
      deliveryFeeAmount: totalDeliveryFee,
      status: result.effectiveStatus,
      riskDecision: result.risk.decision,
      riskReasons: result.risk.reasons,
      message: `Successfully replaced split order group with ${result.createdOrders.length} order${result.createdOrders.length === 1 ? "" : "s"}`,
    }
  } catch (error) {
    console.error("Error editing split order group:", error)
    return {
      success: false,
      error: getErrorMessage(error),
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
          orderItems: {
            select: {
              productVariantAssignmentId: true,
              quantity: true,
            },
          },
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

      const route = await resolveOrderRoute(tx, {
        destinationCityId: validatedInput.destinationCityId,
        items: order.orderItems.map((item) => ({
          variantAssignmentId: item.productVariantAssignmentId,
          quantity: item.quantity,
        })),
        sellerScoped: false,
        preferredWarehouseId: order.fulfillmentWarehouseId,
      })

      if (!route) {
        throw new Error(
          "No eligible route found for selected city and order items"
        )
      }

      if (route.warehouseId !== order.fulfillmentWarehouseId) {
        throw new Error(
          "Selected city cannot be served by this order's fulfillment warehouse"
        )
      }

      const updatedOrder = await tx.order.update({
        where: { id: order.id },
        data: {
          deliveryFeeId: route.deliveryFeeId,
          deliveryFeeAmount: route.deliveryFeeAmount,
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
          updatedAt: new Date(),
        },
        include: {
          destinationCity: {
            select: {
              name: true,
            },
          },
        },
      })

      return {
        orderId: updatedOrder.id,
        city: updatedOrder.destinationCity?.name ?? route.destinationCityName,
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
