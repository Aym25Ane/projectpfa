"use server"

import { revalidatePath, revalidateTag } from "next/cache"
import { logTeamMemberActivity } from "@/actions/seller-team/activity"
import { ActivityTypes } from "@/actions/seller-team/activity-types"
import { auth } from "@/auth"
import { z } from "zod"

import type {
  ManualOrderItem,
  OrderCartItem,
  OrderCreationResult,
  OrderScanResult,
} from "../types"

import { requirePermission } from "@/lib/authorize"
import { normalizeCityName } from "@/lib/city-domain"
import { getEffectiveSellerId } from "@/lib/data-scope"
import { isSplitOrderSuggestionEnabled } from "@/lib/feature-flags"
import { planSplitOrderRoutes } from "@/lib/fulfillment-routing/plan-split-order"
import { resolveOrderRoute } from "@/lib/fulfillment-routing/route-order"
import { notifyNewOrder } from "@/lib/notifications"
import { evaluateForceConfirmRisk } from "@/lib/order-risk/engine"
import { resolveOrderStatusFromRisk } from "@/lib/order-risk/order-status"
import { db } from "@/lib/prisma"

import {
  getCustomerByPhone,
  getProductByQRCodeForOrder,
  validateProductVariantAssignmentForOrder,
} from "./queries"
import {
  createOrderSchema,
  customerLookupSchema,
  manualOrderItemsBatchSchema,
  orderQRCodeFormatSchema,
  orderQRCodeSchema,
} from "./validations"

// Scan QR code and return product details for order
export async function scanQRCodeForOrder(
  qrCode: string,
  warehouseId: number
): Promise<OrderScanResult> {
  await requirePermission("orders:create")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    // Validate QR code format
    const formatValidation = orderQRCodeFormatSchema.safeParse(qrCode)
    if (!formatValidation.success) {
      return {
        success: false,
        error:
          "Invalid QR code format. Expected: PRODUCTCODE-VARIANTID-ASSIGNMENTID",
      }
    }

    const validatedInput = orderQRCodeSchema.parse({ code: qrCode })

    const result = await getProductByQRCodeForOrder(
      validatedInput.code,
      warehouseId
    )

    if (!result) {
      return {
        success: false,
        error: "Product not found in this warehouse or out of stock",
      }
    }

    const { warehouseStock, assignment, product, variant } = result

    // Format variant details
    const variantDetails =
      variant.color && variant.size
        ? `${variant.color.name} / ${variant.size.name}`
        : variant.customType && variant.customValue
          ? `${variant.customType.name}: ${variant.customValue}`
          : variant.name

    const availableStock =
      warehouseStock.quantity - warehouseStock.reservedQuantity

    const cartItem: OrderCartItem = {
      id: `${assignment.id}-${Date.now()}`,
      productId: product.id,
      variantAssignmentId: assignment.id,
      warehouseStockId: warehouseStock.id,
      productName: product.name,
      variantDetails,
      productCode: product.code,
      buyPrice: product.buyPrice,
      sellingPrice: product.sellingPrice,
      customPrice: product.sellingPrice, // Default to selling price, can be changed later
      quantity: 1,
      availableStock,
      imageUrl: product.images[0] || undefined,
      addedAt: new Date(),
      addMethod: "SCANNER",
    }

    return {
      success: true,
      item: cartItem,
    }
  } catch (error) {
    console.error("Error scanning QR code for order:", error)
    return {
      success: false,
      error: "Failed to scan QR code",
    }
  }
}

// Add manually selected items to order cart
export async function addManualOrderItems(
  items: ManualOrderItem[],
  warehouseId: number
) {
  await requirePermission("orders:create")
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    const validatedInput = manualOrderItemsBatchSchema.parse({ items })
    const cartItems: OrderCartItem[] = []

    for (const item of validatedInput.items) {
      const validation = await validateProductVariantAssignmentForOrder(
        item.productId,
        item.variantAssignmentId,
        warehouseId
      )

      if (!validation.valid) {
        return {
          success: false,
          error: `Invalid item: ${validation.error}`,
        }
      }

      const { warehouseStock, assignment, product, variant } = validation

      // Check if requested quantity is available
      const availableStock =
        warehouseStock!.quantity - warehouseStock!.reservedQuantity
      if (item.quantity > availableStock) {
        return {
          success: false,
          error: `Not enough stock for ${product!.name}. Available: ${availableStock}, Requested: ${item.quantity}`,
        }
      }

      // Format variant details
      const variantDetails =
        variant!.color && variant!.size
          ? `${variant!.color.name} / ${variant!.size.name}`
          : variant!.customType && variant!.customValue
            ? `${variant!.customType.name}: ${variant!.customValue}`
            : variant!.name

      const cartItem: OrderCartItem = {
        id: `${assignment!.id}-${Date.now()}-${Math.random()}`,
        productId: product!.id,
        variantAssignmentId: assignment!.id,
        warehouseStockId: warehouseStock!.id,
        productName: product!.name,
        variantDetails,
        productCode: product!.code,
        buyPrice: product!.buyPrice,
        sellingPrice: product!.sellingPrice,
        customPrice: product!.sellingPrice, // Default to selling price, can be changed later
        quantity: item.quantity,
        availableStock,
        imageUrl: product!.images[0] || undefined,
        addedAt: new Date(),
        addMethod: "MANUAL",
      }

      cartItems.push(cartItem)
    }

    return {
      success: true,
      items: cartItems,
    }
  } catch (error) {
    console.error("Error adding manual order items:", error)
    return {
      success: false,
      error: "Failed to add manual items",
    }
  }
}

// Look up customer by phone number
export async function lookupCustomerByPhone(phone: string) {
  await requirePermission("orders:create")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    const validatedInput = customerLookupSchema.parse({ phone })

    const effectiveSellerId = await getEffectiveSellerId(session.user.id)
    const customer = await getCustomerByPhone(
      validatedInput.phone,
      effectiveSellerId
    )

    return {
      success: true,
      customer,
      found: !!customer,
    }
  } catch (error) {
    console.error("Error looking up customer:", error)
    return {
      success: false,
      error: "Failed to lookup customer",
      customer: null,
      found: false,
    }
  }
}

const previewRouteSchema = z.object({
  destinationCityId: z.number().int().positive(),
  preferredWarehouseId: z.number().int().positive().optional(),
  allowedWarehouseIds: z.array(z.number().int().positive()).optional(),
  sellerScoped: z.boolean().optional().default(true),
  stockCredits: z
    .array(
      z.object({
        warehouseId: z.number().int().positive(),
        variantAssignmentId: z.number().int().positive(),
        quantity: z.number().int().min(1),
      })
    )
    .optional(),
  items: z
    .array(
      z.object({
        variantAssignmentId: z.number().int().positive(),
        quantity: z.number().int().min(1),
      })
    )
    .default([]),
})

export async function previewOrderRoute(input: {
  destinationCityId: number
  preferredWarehouseId?: number
  allowedWarehouseIds?: number[]
  sellerScoped?: boolean
  stockCredits?: Array<{
    warehouseId: number
    variantAssignmentId: number
    quantity: number
  }>
  items?: Array<{
    variantAssignmentId: number
    quantity: number
  }>
}) {
  await requirePermission("orders:create")

  try {
    const validated = previewRouteSchema.parse(input)
    const route = await resolveOrderRoute(db, {
      destinationCityId: validated.destinationCityId,
      preferredWarehouseId: validated.preferredWarehouseId,
      allowedWarehouseIds: validated.allowedWarehouseIds,
      sellerScoped: validated.sellerScoped,
      stockCredits: validated.stockCredits,
      items: validated.items,
    })

    if (!route) {
      return {
        success: false,
        error:
          "No eligible fulfillment warehouse can serve this city with the requested stock.",
        route: null,
      }
    }

    return {
      success: true,
      error: null,
      route,
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to preview route",
      route: null,
    }
  }
}

const previewSplitPlanSchema = z.object({
  destinationCityId: z.number().int().positive(),
  allowedWarehouseIds: z.array(z.number().int().positive()).optional(),
  sellerScoped: z.boolean().optional().default(true),
  maxSplitOrders: z.number().int().min(2).max(5).optional().default(3),
  stockCredits: z
    .array(
      z.object({
        warehouseId: z.number().int().positive(),
        variantAssignmentId: z.number().int().positive(),
        quantity: z.number().int().min(1),
      })
    )
    .optional(),
  items: z
    .array(
      z.object({
        variantAssignmentId: z.number().int().positive(),
        quantity: z.number().int().min(1),
        sellingPrice: z.number().positive().optional(),
      })
    )
    .min(1),
})

export async function previewSplitOrderPlan(input: {
  destinationCityId: number
  allowedWarehouseIds?: number[]
  sellerScoped?: boolean
  maxSplitOrders?: number
  stockCredits?: Array<{
    warehouseId: number
    variantAssignmentId: number
    quantity: number
  }>
  items: Array<{
    variantAssignmentId: number
    quantity: number
    sellingPrice?: number
  }>
}) {
  await requirePermission("orders:create")

  if (!isSplitOrderSuggestionEnabled()) {
    return {
      success: false,
      error: "Split order suggestion is disabled.",
      reason: "FEATURE_DISABLED",
      plan: null,
    }
  }

  try {
    const validated = previewSplitPlanSchema.parse(input)
    const plan = await planSplitOrderRoutes(db, validated)

    if (!plan.success) {
      return {
        success: false,
        error: plan.message,
        reason: plan.reason,
        plan: null,
      }
    }

    if (plan.splitCount <= 1) {
      return {
        success: false,
        error: "Split suggestion is not required for this cart.",
        reason: "SINGLE_WAREHOUSE_AVAILABLE",
        plan: null,
      }
    }

    return {
      success: true,
      error: null,
      reason: null,
      plan,
    }
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to preview split order plan",
      reason: "UNKNOWN_ERROR",
      plan: null,
    }
  }
}

const createSplitOrdersSchema = createOrderSchema.extend({
  maxSplitOrders: z.number().int().min(2).max(5).optional().default(3),
})

export async function createSplitOrders(orderData: any) {
  await requirePermission("orders:create")

  if (!isSplitOrderSuggestionEnabled()) {
    return {
      success: false,
      error: "Split order suggestion is disabled.",
    }
  }

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    const validatedInput = createSplitOrdersSchema.parse(orderData)

    const effectiveSellerId = await getEffectiveSellerId(session.user.id)
    const seller = await db.user.findUnique({
      where: { id: effectiveSellerId },
      select: { firstName: true, lastName: true, storeName: true },
    })

    if (!seller) {
      return { success: false, error: "Seller not found" }
    }

    const requestedItems = validatedInput.items.map((item) => ({
      variantAssignmentId: item.variantAssignmentId,
      quantity: item.quantity,
      sellingPrice: item.sellingPrice,
    }))

    const itemInputByVariant = new Map<
      number,
      {
        productId: number
        sellingPrice: number
      }
    >()
    for (const item of validatedInput.items) {
      if (!itemInputByVariant.has(item.variantAssignmentId)) {
        itemInputByVariant.set(item.variantAssignmentId, {
          productId: item.productId,
          sellingPrice: item.sellingPrice,
        })
      }
    }

    const result = await db.$transaction(
      async (tx) => {
        let customerId = validatedInput.customerId

        if (!customerId) {
          const existingCustomer = await tx.customer.findUnique({
            where: { phone: validatedInput.customerInfo.phone },
          })

          if (existingCustomer) {
            customerId = existingCustomer.id
          } else {
            const customer = await tx.customer.create({
              data: {
                phone: validatedInput.customerInfo.phone,
                name: validatedInput.customerInfo.name,
              },
            })
            customerId = customer.id
          }
        }

        let destinationCityId = validatedInput.destinationCityId
        let destinationCityName = validatedInput.customerInfo.city

        if (!destinationCityId) {
          const resolvedCity = await tx.city.findFirst({
            where: {
              normalizedName: normalizeCityName(
                validatedInput.customerInfo.city
              ),
              isActive: true,
            },
            select: {
              id: true,
              name: true,
            },
          })

          if (!resolvedCity) {
            throw new Error(
              "Selected delivery city is not supported. Please choose a valid city."
            )
          }

          destinationCityId = resolvedCity.id
          destinationCityName = resolvedCity.name
        }

        const splitPlan = await planSplitOrderRoutes(tx, {
          destinationCityId,
          items: requestedItems,
          sellerScoped: true,
          maxSplitOrders: validatedInput.maxSplitOrders,
        })

        if (!splitPlan.success) {
          throw new Error(splitPlan.message)
        }

        if (splitPlan.splitCount <= 1) {
          throw new Error(
            "Single-warehouse routing is available. Split order is not required."
          )
        }

        const risk = await evaluateForceConfirmRisk(
          {
            customerId,
            sellerId: effectiveSellerId,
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
        }> = []

        const splitGroup = await tx.orderSplitGroup.create({
          data: {
            sellerId: effectiveSellerId,
            customerId,
            destinationCityId: splitPlan.destinationCityId,
            createdById: session.user.id,
            notes: validatedInput.notes,
          },
          select: {
            id: true,
          },
        })

        const now = Date.now()
        const dateStr = new Date().toISOString().split("T")[0]
        const sellerIdentifier =
          seller.storeName || seller.firstName || "seller"
        const orderNumberPrefix = `${sellerIdentifier}_${dateStr}_${now
          .toString()
          .slice(-6)}`

        for (let index = 0; index < splitPlan.orders.length; index += 1) {
          const plannedOrder = splitPlan.orders[index]

          const resolvedItems = plannedOrder.items.map((item) => {
            const fromInput = itemInputByVariant.get(item.variantAssignmentId)
            if (!fromInput) {
              throw new Error(
                `Missing input payload for variant ${item.variantAssignmentId}`
              )
            }

            return {
              productId: fromInput.productId,
              variantAssignmentId: item.variantAssignmentId,
              warehouseStockId: item.warehouseStockId,
              quantity: item.quantity,
              sellingPrice: fromInput.sellingPrice,
            }
          })

          const stockIds = resolvedItems.map((item) => item.warehouseStockId)

          const currentStocks = await tx.warehouseStock.findMany({
            where: {
              id: {
                in: stockIds,
              },
            },
            select: {
              id: true,
              warehouseId: true,
              quantity: true,
              reservedQuantity: true,
              productVariantAssignment: {
                select: {
                  product: {
                    select: { name: true, code: true, sellingPrice: true },
                  },
                },
              },
            },
          })

          if (currentStocks.length !== stockIds.length) {
            throw new Error(
              "One or more stock records are no longer available."
            )
          }

          const stockById = new Map(
            currentStocks.map((stock) => [stock.id, stock])
          )
          const itemCostPrices = new Map<number, number>()

          for (const item of resolvedItems) {
            const stock = stockById.get(item.warehouseStockId)
            if (!stock) {
              throw new Error(
                `Stock not found for item variant ${item.variantAssignmentId}`
              )
            }

            if (stock.warehouseId !== plannedOrder.warehouseId) {
              throw new Error(
                `Stock item ${item.warehouseStockId} does not belong to planned fulfillment warehouse`
              )
            }

            const availableStock = stock.quantity - stock.reservedQuantity
            if (availableStock < item.quantity) {
              const productName = stock.productVariantAssignment.product.name
              const productCode = stock.productVariantAssignment.product.code
              throw new Error(
                `Insufficient stock for ${productName} (${productCode}). Available: ${availableStock}, Requested: ${item.quantity}`
              )
            }

            itemCostPrices.set(
              item.warehouseStockId,
              stock.productVariantAssignment.product.sellingPrice
            )
          }

          const warehouse = await tx.warehouse.findUnique({
            where: { id: plannedOrder.warehouseId },
            select: {
              id: true,
              deliveryCompanyId: true,
            },
          })

          if (!warehouse) {
            throw new Error("Warehouse not found")
          }

          const deliveryFee = await tx.deliveryFee.findUnique({
            where: { id: plannedOrder.deliveryFeeId },
            select: {
              id: true,
              city: true,
              cityId: true,
              companyId: true,
              fee: true,
            },
          })

          if (!deliveryFee) {
            throw new Error("Delivery fee not found")
          }

          if (
            warehouse.deliveryCompanyId &&
            deliveryFee.companyId !== warehouse.deliveryCompanyId
          ) {
            throw new Error(
              "Selected delivery city does not belong to this warehouse delivery company"
            )
          }

          const totalPrice = resolvedItems.reduce(
            (sum, item) => sum + item.sellingPrice * item.quantity,
            0
          )

          const orderNumber = `${orderNumberPrefix}-S${index + 1}`

          const routingDecision = {
            destinationCityId: splitPlan.destinationCityId,
            destinationCityName: splitPlan.destinationCityName,
            warehouseId: plannedOrder.warehouseId,
            warehouseName: plannedOrder.warehouseName,
            pricingSource: plannedOrder.pricingSource,
            pricingPolicyId: plannedOrder.pricingPolicyId,
            isLocal: plannedOrder.isLocal,
            deliveryType: plannedOrder.deliveryType,
          }

          const order = await tx.order.create({
            data: {
              orderNumber,
              sellerId: effectiveSellerId,
              customerId,
              address: validatedInput.customerInfo.address,
              destinationCityId: splitPlan.destinationCityId,
              destinationCityName: splitPlan.destinationCityName,
              pricingPolicyId: plannedOrder.pricingPolicyId,
              pricingSource: plannedOrder.pricingSource,
              routingDecision,
              splitGroupId: splitGroup.id,
              deliveryFeeId: plannedOrder.deliveryFeeId,
              deliveryFeeAmount: plannedOrder.deliveryFeeAmount,
              totalPrice,
              paymentMethod: validatedInput.paymentMethod,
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
              sellerId: effectiveSellerId,
              policyId: risk.policyId,
              policyVersion: risk.policyVersion,
              decision: risk.decision,
              score: risk.score,
              triggeredRules: risk.triggeredRules,
              metricsSnapshot: risk.metricsSnapshot,
            },
          })

          for (const item of resolvedItems) {
            await tx.orderItem.create({
              data: {
                orderId: order.id,
                productId: item.productId,
                productVariantAssignmentId: item.variantAssignmentId,
                warehouseStockId: item.warehouseStockId,
                quantity: item.quantity,
                price: item.sellingPrice,
                costPrice: itemCostPrices.get(item.warehouseStockId),
                totalPrice: item.sellingPrice * item.quantity,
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
                    increment: item.quantity,
                  },
                },
              })

              await tx.stockMovement.create({
                data: {
                  type: "ADJUSTMENT",
                  productVariantAssignmentId: item.variantAssignmentId,
                  quantity: item.quantity,
                  fromLocation: "WAREHOUSE",
                  fromWarehouseId: plannedOrder.warehouseId,
                  userId: session.user.id,
                  orderId: order.id,
                  notes: `Split order created as not confirmed - reserved quantity - ${orderNumber}`,
                },
              })
            } else if (effectiveStatus === "CONFIRMED") {
              await tx.warehouseStock.update({
                where: { id: item.warehouseStockId },
                data: {
                  quantity: {
                    decrement: item.quantity,
                  },
                },
              })

              await tx.stockMovement.create({
                data: {
                  type: "SALE",
                  productVariantAssignmentId: item.variantAssignmentId,
                  quantity: -item.quantity,
                  fromLocation: "WAREHOUSE",
                  fromWarehouseId: plannedOrder.warehouseId,
                  userId: session.user.id,
                  orderId: order.id,
                  notes: `Split order created as confirmed - sold directly - ${orderNumber}`,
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
          })
        }

        destinationCityName = splitPlan.destinationCityName

        return {
          createdOrders,
          splitGroupId: splitGroup.id,
          destinationCityName,
          effectiveStatus,
          risk,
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

    for (const order of result.createdOrders) {
      revalidateTag(`warehouse-${order.fulfillmentWarehouseId}`)
    }

    revalidatePath("/dashboards/admin/orders")
    revalidatePath("/dashboards/admin/stock/warehouses")

    const totalItems = validatedInput.items.reduce(
      (sum, item) => sum + item.quantity,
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

    await logTeamMemberActivity({
      action: ActivityTypes.ORDER_CREATED,
      resourceType: "order",
      resourceId: result.createdOrders.map((order) => order.id).join(","),
      metadata: {
        splitOrder: true,
        splitCount: result.createdOrders.length,
        orderNumbers: result.createdOrders.map((order) => order.orderNumber),
        totalItems,
        totalValue,
        status: result.effectiveStatus,
        riskDecision: result.risk.decision,
      },
    })

    await Promise.all(
      result.createdOrders.map((order) =>
        notifyNewOrder({
          orderId: order.id,
          orderNumber: order.orderNumber,
          sellerId: effectiveSellerId,
          warehouseId: order.fulfillmentWarehouseId,
          totalPrice: order.totalPrice,
          totalItems,
          sellerStoreName: seller.storeName || seller.firstName || undefined,
        }).catch((err) => {
          console.error(
            "[Notifications] Failed to send split order notification:",
            err
          )
        })
      )
    )

    return {
      success: true,
      splitCount: result.createdOrders.length,
      splitGroupId: result.splitGroupId,
      orderIds: result.createdOrders.map((order) => order.id),
      orderNumbers: result.createdOrders.map((order) => order.orderNumber),
      totalItems,
      totalValue,
      deliveryFeeAmount: totalDeliveryFee,
      message: `Successfully created ${result.createdOrders.length} split orders`,
      status: result.effectiveStatus as
        | "NOT_CONFIRMED"
        | "FORCE_CONFIRMED"
        | "CONFIRMED",
      riskDecision: result.risk.decision,
      riskReasons: result.risk.reasons,
    }
  } catch (error) {
    console.error("Error creating split orders:", error)
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to create split orders",
    }
  }
}

// Create new order
export async function createOrder(
  orderData: any
): Promise<OrderCreationResult> {
  await requirePermission("orders:create")
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    const validatedInput = createOrderSchema.parse(orderData)

    // Get effective seller ID (handles team members - uses parent seller's ID)
    const effectiveSellerId = await getEffectiveSellerId(session.user.id)

    // Get seller info to generate order number (use effective seller, not logged-in user)
    const seller = await db.user.findUnique({
      where: { id: effectiveSellerId },
      select: { firstName: true, lastName: true, storeName: true },
    })

    if (!seller) {
      return { success: false, error: "Seller not found" }
    }

    // Generate unique order number: storeName_YYYY-MM-DD_uniqueId
    // Use storeName if available, otherwise fall back to firstName
    const today = new Date()
    const dateStr = today.toISOString().split("T")[0] // YYYY-MM-DD format
    const uniqueId = Date.now().toString().slice(-6) // Last 6 digits of timestamp
    const sellerIdentifier = seller.storeName || seller.firstName || "seller"
    const orderNumber = `${sellerIdentifier}_${dateStr}_${uniqueId}`

    // Start transaction
    const result = await db.$transaction(
      async (tx) => {
        let customerId = validatedInput.customerId

        // Handle customer creation/lookup
        if (!customerId) {
          // First try to find existing customer by phone
          const existingCustomer = await tx.customer.findUnique({
            where: { phone: validatedInput.customerInfo.phone },
          })

          if (existingCustomer) {
            customerId = existingCustomer.id
          } else {
            // Create new customer only if not found
            const customer = await tx.customer.create({
              data: {
                phone: validatedInput.customerInfo.phone,
                name: validatedInput.customerInfo.name,
              },
            })
            customerId = customer.id
          }
        }

        let destinationCityId = validatedInput.destinationCityId
        let destinationCityName = validatedInput.customerInfo.city

        if (!destinationCityId) {
          const resolvedCity = await tx.city.findFirst({
            where: {
              normalizedName: normalizeCityName(
                validatedInput.customerInfo.city
              ),
              isActive: true,
            },
            select: {
              id: true,
              name: true,
            },
          })

          if (!resolvedCity) {
            throw new Error(
              "Selected delivery city is not supported. Please choose a valid city."
            )
          }

          destinationCityId = resolvedCity.id
          destinationCityName = resolvedCity.name
        }

        const requestedItems = validatedInput.items.map((item) => ({
          variantAssignmentId: item.variantAssignmentId,
          quantity: item.quantity,
        }))

        const route = await resolveOrderRoute(tx, {
          destinationCityId,
          items: requestedItems,
          sellerScoped: true,
          preferredWarehouseId: validatedInput.warehouseId,
        })

        if (!route) {
          throw new Error(
            "No eligible fulfillment warehouse can serve this city with the requested stock."
          )
        }

        const effectiveWarehouseId = route.warehouseId

        const resolvedItems: Array<{
          productId: number
          variantAssignmentId: number
          warehouseStockId: number
          quantity: number
          sellingPrice: number
        }> = validatedInput.items.map((item) => {
          const routeItem = route.items.find(
            (routedItem) =>
              routedItem.variantAssignmentId === item.variantAssignmentId
          )

          if (!routeItem) {
            throw new Error(
              `Unable to resolve stock for variant ${item.variantAssignmentId}`
            )
          }

          return {
            ...item,
            warehouseStockId: routeItem.warehouseStockId,
          }
        })

        // CRITICAL: Validate stock availability in real-time within transaction
        // Also collect costPrice for each item
        const itemCostPrices = new Map<number, number>() // warehouseStockId -> costPrice
        for (const item of resolvedItems) {
          const currentStock = await tx.warehouseStock.findUnique({
            where: { id: item.warehouseStockId },
            select: {
              id: true,
              warehouseId: true,
              quantity: true,
              reservedQuantity: true,
              productVariantAssignment: {
                select: {
                  product: {
                    select: { name: true, code: true, sellingPrice: true },
                  },
                },
              },
            },
          })

          if (!currentStock) {
            throw new Error(`Stock not found for item ${item.productId}`)
          }

          if (currentStock.warehouseId !== effectiveWarehouseId) {
            throw new Error(
              `Stock item ${item.warehouseStockId} does not belong to selected fulfillment warehouse`
            )
          }

          const availableStock =
            currentStock.quantity - currentStock.reservedQuantity

          if (availableStock < item.quantity) {
            const productName =
              currentStock.productVariantAssignment.product.name
            const productCode =
              currentStock.productVariantAssignment.product.code
            throw new Error(
              `Insufficient stock for ${productName} (${productCode}). Available: ${availableStock}, Requested: ${item.quantity}`
            )
          }

          // Store the costPrice (product's sellingPrice at order time)
          itemCostPrices.set(
            item.warehouseStockId,
            currentStock.productVariantAssignment.product.sellingPrice
          )
        }

        // Calculate totals
        const totalPrice = resolvedItems.reduce(
          (sum, item) => sum + item.sellingPrice * item.quantity,
          0
        )

        const warehouse = await tx.warehouse.findUnique({
          where: { id: effectiveWarehouseId },
          select: {
            id: true,
            deliveryCompanyId: true,
          },
        })

        if (!warehouse) {
          throw new Error("Warehouse not found")
        }

        const effectiveDeliveryFeeId = route.deliveryFeeId

        if (!effectiveDeliveryFeeId) {
          throw new Error("Delivery fee could not be resolved")
        }

        const deliveryFee = await tx.deliveryFee.findUnique({
          where: { id: effectiveDeliveryFeeId },
          select: {
            id: true,
            city: true,
            cityId: true,
            companyId: true,
            fee: true,
          },
        })

        if (!deliveryFee) {
          throw new Error("Delivery fee not found")
        }

        if (
          warehouse.deliveryCompanyId &&
          deliveryFee.companyId !== warehouse.deliveryCompanyId
        ) {
          throw new Error(
            "Selected delivery city does not belong to this warehouse delivery company"
          )
        }

        const effectiveDeliveryFeeAmount = route.deliveryFeeAmount

        const effectivePricingPolicyId = route.pricingPolicyId
        const effectivePricingSource = route.pricingSource

        const effectiveRoutingDecision = {
          destinationCityId: route.destinationCityId,
          destinationCityName: route.destinationCityName,
          warehouseId: route.warehouseId,
          warehouseName: route.warehouseName,
          pricingSource: route.pricingSource,
          pricingPolicyId: route.pricingPolicyId,
          isLocal: route.isLocal,
          deliveryType: route.deliveryType,
        }

        destinationCityName = route.destinationCityName
        destinationCityId = route.destinationCityId

        // Note: totalPrice now only includes products, no delivery fee
        // deliveryFeeAmount is stored separately for stats/benefits calculation

        const risk = await evaluateForceConfirmRisk(
          {
            customerId,
            sellerId: effectiveSellerId,
          },
          tx
        )

        const effectiveStatus = resolveOrderStatusFromRisk(
          validatedInput.status,
          risk.decision
        )

        // Create order
        const orderCreateData: any = {
          orderNumber,
          sellerId: effectiveSellerId, // Use effective seller (parent for team members)
          customerId,
          address: validatedInput.customerInfo.address,
          destinationCityId,
          destinationCityName,
          pricingPolicyId: effectivePricingPolicyId,
          pricingSource: effectivePricingSource,
          routingDecision: effectiveRoutingDecision,
          deliveryFeeId: effectiveDeliveryFeeId,
          deliveryFeeAmount: effectiveDeliveryFeeAmount,
          totalPrice, // Only product prices, no delivery fee
          paymentMethod: validatedInput.paymentMethod,
          status: effectiveStatus,
          notes: validatedInput.notes,
          fulfillmentWarehouseId: effectiveWarehouseId,
        }

        const order = await tx.order.create({
          data: orderCreateData,
        })

        await (
          tx as unknown as {
            orderRiskAssessment: { create: (args: any) => Promise<any> }
          }
        ).orderRiskAssessment.create({
          data: {
            orderId: order.id,
            customerId,
            sellerId: effectiveSellerId,
            policyId: risk.policyId,
            policyVersion: risk.policyVersion,
            decision: risk.decision,
            score: risk.score,
            triggeredRules: risk.triggeredRules,
            metricsSnapshot: risk.metricsSnapshot,
          },
        })

        // Create order items and update stock based on order status
        for (const item of resolvedItems) {
          // Get costPrice from our pre-collected map
          const costPrice = itemCostPrices.get(item.warehouseStockId)

          // Create order item with costPrice for benefit calculation
          await tx.orderItem.create({
            data: {
              orderId: order.id,
              productId: item.productId,
              productVariantAssignmentId: item.variantAssignmentId,
              warehouseStockId: item.warehouseStockId,
              quantity: item.quantity,
              price: item.sellingPrice,
              costPrice, // Store product's sellingPrice at order creation time
              totalPrice: item.sellingPrice * item.quantity,
            },
          })

          if (
            effectiveStatus === "NOT_CONFIRMED" ||
            effectiveStatus === "FORCE_CONFIRMED"
          ) {
            // For PENDING orders: only reserve the quantity in warehouse stock
            await tx.warehouseStock.update({
              where: { id: item.warehouseStockId },
              data: {
                reservedQuantity: {
                  increment: item.quantity,
                },
              },
            })

            // Create stock movement record for reservation
            await tx.stockMovement.create({
              data: {
                type: "ADJUSTMENT",
                productVariantAssignmentId: item.variantAssignmentId,
                quantity: item.quantity, // Positive for reservation
                fromLocation: "WAREHOUSE",
                fromWarehouseId: effectiveWarehouseId,
                userId: session.user.id,
                orderId: order.id,
                notes: `Order created as not confirmed - reserved quantity - ${orderNumber}`,
              },
            })
          } else if (effectiveStatus === "CONFIRMED") {
            // For CONFIRMED orders: follow the same lifecycle as NOT_CONFIRMED → CONFIRMED
            // Step 1: Reserve the stock (same as NOT_CONFIRMED path)
            // Step 2: Confirm the reservation (decrement both quantity and reserved)
            // Combined net effect: quantity decremented, reservedQuantity unchanged
            // This ensures the revert path (CONFIRMED → NOT_CONFIRMED) works symmetrically
            await tx.warehouseStock.update({
              where: { id: item.warehouseStockId },
              data: {
                quantity: {
                  decrement: item.quantity,
                },
              },
            })

            // Create stock movement record for sale
            await tx.stockMovement.create({
              data: {
                type: "SALE",
                productVariantAssignmentId: item.variantAssignmentId,
                quantity: -item.quantity, // Negative for outgoing stock
                fromLocation: "WAREHOUSE",
                fromWarehouseId: effectiveWarehouseId,
                userId: session.user.id,
                orderId: order.id,
                notes: `Order created as confirmed - sold directly - ${orderNumber}`,
              },
            })
          }
        }

        return {
          order,
          effectiveStatus,
          risk,
        }
      },
      {
        timeout: 60000, // 60 seconds timeout
      }
    )

    // Revalidate caches
    revalidateTag("orders")
    revalidateTag("customers")
    revalidateTag("warehouse-stock")
    revalidateTag(`warehouse-${result.order.fulfillmentWarehouseId}`)
    revalidateTag("stock-movements")

    // Revalidate specific paths
    revalidatePath("/dashboards/admin/orders")
    revalidatePath("/dashboards/admin/stock/warehouses")

    const totalItems = validatedInput.items.reduce(
      (sum, item) => sum + item.quantity,
      0
    )

    // Log activity for team members
    await logTeamMemberActivity({
      action: ActivityTypes.ORDER_CREATED,
      resourceType: "order",
      resourceId: String(result.order.id),
      metadata: {
        orderNumber: result.order.orderNumber,
        totalItems,
        totalValue: result.order.totalPrice,
        status: result.effectiveStatus,
        riskDecision: result.risk.decision,
      },
    })

    // Send notification to warehouse manager and admins
    // This is non-blocking - we don't wait for the notification to be sent
    notifyNewOrder({
      orderId: result.order.id,
      orderNumber: result.order.orderNumber,
      sellerId: effectiveSellerId,
      warehouseId: result.order.fulfillmentWarehouseId,
      totalPrice: result.order.totalPrice,
      totalItems,
      sellerStoreName: seller.storeName || seller.firstName || undefined,
    }).catch((err) => {
      // Log but don't fail the order creation if notification fails
      console.error(
        "[Notifications] Failed to send new order notification:",
        err
      )
    })

    return {
      success: true,
      orderId: result.order.id,
      orderNumber: result.order.orderNumber,
      totalItems,
      totalValue: result.order.totalPrice,
      deliveryFeeAmount: result.order.deliveryFeeAmount,
      message: `Successfully created order ${result.order.orderNumber} with ${totalItems} items`,
      status: result.effectiveStatus as
        | "NOT_CONFIRMED"
        | "FORCE_CONFIRMED"
        | "CONFIRMED",
      riskDecision: result.risk.decision,
      riskReasons: result.risk.reasons,
    }
  } catch (error) {
    console.error("Error creating order:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to create order",
    }
  }
}

// Validate order cart items before processing
export async function validateOrderCartItems(
  items: OrderCartItem[],
  warehouseId: number
) {
  await requirePermission("orders:create")
  try {
    const warnings: string[] = []
    const errors: string[] = []

    for (const item of items) {
      // Check if warehouse stock still exists and has enough quantity
      const warehouseStock = await db.warehouseStock.findFirst({
        where: {
          id: item.warehouseStockId,
          warehouseId,
          productVariantAssignmentId: item.variantAssignmentId,
        },
        include: {
          productVariantAssignment: {
            include: {
              product: true,
            },
          },
        },
      })

      if (!warehouseStock) {
        errors.push(
          `${item.productName} (${item.variantDetails}) is no longer available`
        )
        continue
      }

      const availableStock =
        warehouseStock.quantity - warehouseStock.reservedQuantity

      if (availableStock < item.quantity) {
        if (availableStock === 0) {
          errors.push(
            `${item.productName} (${item.variantDetails}) is out of stock`
          )
        } else {
          errors.push(
            `${item.productName} (${item.variantDetails}) has insufficient stock. Available: ${availableStock}, In cart: ${item.quantity}`
          )
        }
        continue
      }

      // Check if price has changed
      if (
        warehouseStock.productVariantAssignment.product.sellingPrice !==
        item.sellingPrice
      ) {
        warnings.push(
          `Price for ${item.productName} has changed from $${item.sellingPrice} to $${warehouseStock.productVariantAssignment.product.sellingPrice}`
        )
      }

      // Check if product is still available
      if (
        warehouseStock.productVariantAssignment.product.status !== "AVAILABLE"
      ) {
        errors.push(`${item.productName} is no longer available for sale`)
      }
    }

    return {
      success: true,
      valid: errors.length === 0,
      errors,
      warnings,
    }
  } catch (error) {
    console.error("Error validating order cart items:", error)
    return {
      success: false,
      valid: false,
      errors: ["Failed to validate cart items"],
      warnings: [],
    }
  }
}

// Search delivery cities for a warehouse with pagination
export interface SearchCitiesResult {
  cities: Array<{
    city: string
    cityId: number
    baseFee: number | null
  }>
  hasMore: boolean
  total: number
}

export async function searchDeliveryCities(
  warehouseId?: number,
  search: string = "",
  cursor: number = 0,
  limit: number = 30
): Promise<SearchCitiesResult> {
  await requirePermission("orders:create")
  try {
    const whereClause: any = {
      isActive: true,
      OR: [
        {
          warehousePolicies: {
            none: {},
          },
        },
        {
          warehousePolicies: {
            some: {
              isVisible: true,
              isEligible: true,
            },
          },
        },
      ],
    }

    if (warehouseId) {
      const warehouse = await db.warehouse.findUnique({
        where: { id: warehouseId },
        select: {
          deliveryCompanyId: true,
        },
      })

      if (!warehouse?.deliveryCompanyId) {
        return {
          cities: [],
          hasMore: false,
          total: 0,
        }
      }

      whereClause.companyCities = {
        some: {
          companyId: warehouse.deliveryCompanyId,
          isActive: true,
        },
      }

      whereClause.OR = [
        {
          warehousePolicies: {
            none: {
              warehouseId,
            },
          },
        },
        {
          warehousePolicies: {
            some: {
              warehouseId,
              isVisible: true,
              isEligible: true,
            },
          },
        },
      ]
    } else {
      const now = new Date()

      whereClause.deliveryFees = {
        some: {
          companyId: {
            not: null,
          },
        },
      }

      whereClause.pricingPolicies = {
        some: {
          isActive: true,
          effectiveFrom: { lte: now },
          OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
        },
      }
    }

    if (search.trim()) {
      whereClause.name = {
        contains: search.trim(),
        mode: "insensitive",
      }
    }

    const total = await db.city.count({
      where: whereClause,
    })

    const cities = await db.city.findMany({
      where: whereClause,
      select: {
        id: true,
        name: true,
        pricingPolicies: {
          where: {
            isActive: true,
            effectiveFrom: { lte: new Date() },
            OR: [{ effectiveTo: null }, { effectiveTo: { gt: new Date() } }],
          },
          select: {
            baseFee: true,
          },
          orderBy: {
            effectiveFrom: "desc",
          },
          take: 1,
        },
      },
      orderBy: { name: "asc" },
      skip: cursor,
      take: limit,
    })

    return {
      cities: cities.map((c) => ({
        city: c.name,
        cityId: c.id,
        baseFee: c.pricingPolicies[0]?.baseFee ?? null,
      })),
      hasMore: cursor + cities.length < total,
      total,
    }
  } catch (error) {
    console.error("Error searching delivery cities:", error)
    return {
      cities: [],
      hasMore: false,
      total: 0,
    }
  }
}
