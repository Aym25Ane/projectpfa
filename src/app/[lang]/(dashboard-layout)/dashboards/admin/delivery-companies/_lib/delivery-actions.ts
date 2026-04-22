"use server"

import { revalidatePath, revalidateTag } from "next/cache"
import { DeliveryStatusSource, InternalDeliveryStatus } from "@prisma/client"

import type { Prisma } from "@prisma/client"

import { GLOG_STATUSES, resolveGlogStatus } from "@/constants/delivery-status"
import { requirePermission } from "@/lib/authorize"
import { createOrderBenefit, voidOrderBenefit } from "@/lib/benefits/service"
import {
  createDeliveryNoteBatch,
  createDeliveryParcel,
  getExternalCityRef,
  parseDeliveryCredentials,
  supportsDeliveryNotes,
} from "@/lib/delivery-client"
import { getLastStatus as glogGetLastStatus } from "@/lib/glog-api"
import { restoreStockForReturnedOrder } from "@/lib/orders/restore-stock"
import { getParcelInfo as ozoneGetParcelInfo } from "@/lib/ozone-api"
import { db } from "@/lib/prisma"

// Response type for actions
type ActionResponse<T = unknown> = {
  success: boolean
  data?: T
  error?: string
}

// Helper function to revalidate delivery and order pages
function revalidateDeliveryPages() {
  // Revalidate cache tags (most reliable for data refresh)
  revalidateTag("orders")
  revalidateTag("pending-orders")
  revalidateTag("confirmed-orders")
  revalidateTag("processing-orders")
  revalidateTag("delivery-orders")

  // Also revalidate paths for good measure
  revalidatePath("/dashboards/admin/delivery")
  revalidatePath("/dashboards/admin/delivery-companies")
  revalidatePath("/dashboards/admin/orders/processing")
  revalidatePath("/dashboards/admin/orders/confirmed")
  revalidatePath("/dashboards/admin/orders/pending")
  revalidatePath("/dashboards/warehouse/delivery")
  revalidatePath("/dashboards/warehouse/orders/processing")
  revalidatePath("/dashboards/warehouse/orders/confirmed")
  revalidatePath("/dashboards/warehouse/orders/pending")
  revalidatePath("/dashboards/seller/delivery")
  revalidatePath("/dashboards/seller/orders")
}

// ========================= STATUS MAPPING ACTIONS =========================

/**
 * Get all status mappings for a delivery company
 */
export async function getCompanyStatusMappings(companyId: number): Promise<
  ActionResponse<{
    statuses: {
      id: number
      code: string
      name: string
      description: string | null
      color: string | null
      isTerminal: boolean
      isSuccess: boolean
      isFailure: boolean
      sortOrder: number
      mapping: {
        id: number
        internalStatus: InternalDeliveryStatus
      } | null
    }[]
  }>
> {
  await requirePermission("delivery-companies:manage")

  try {
    const statuses = await db.deliveryCompanyStatus.findMany({
      where: { companyId, isActive: true },
      orderBy: { sortOrder: "asc" },
      include: {
        statusMapping: {
          select: {
            id: true,
            internalStatus: true,
          },
        },
      },
    })

    return {
      success: true,
      data: {
        statuses: statuses.map((s) => ({
          id: s.id,
          code: s.code,
          name: s.name,
          description: s.description,
          color: s.color,
          isTerminal: s.isTerminal,
          isSuccess: s.isSuccess,
          isFailure: s.isFailure,
          sortOrder: s.sortOrder,
          mapping: s.statusMapping,
        })),
      },
    }
  } catch (error) {
    console.error("Error fetching status mappings:", error)
    return {
      success: false,
      error: "Failed to fetch status mappings",
    }
  }
}

/**
 * Update status mapping for a single external status
 */
export async function updateStatusMapping(input: {
  externalStatusId: number
  internalStatus: InternalDeliveryStatus
  userId?: string
}): Promise<ActionResponse> {
  await requirePermission("delivery-companies:manage")

  try {
    // Upsert the mapping
    await db.deliveryStatusMapping.upsert({
      where: { externalStatusId: input.externalStatusId },
      create: {
        externalStatusId: input.externalStatusId,
        internalStatus: input.internalStatus,
        configuredById: input.userId,
      },
      update: {
        internalStatus: input.internalStatus,
        configuredById: input.userId,
      },
    })

    revalidateDeliveryPages()

    return { success: true }
  } catch (error) {
    console.error("Error updating status mapping:", error)
    return {
      success: false,
      error: "Failed to update status mapping",
    }
  }
}

/**
 * Bulk update status mappings for a delivery company
 */
export async function bulkUpdateStatusMappings(input: {
  companyId: number
  mappings: Array<{
    externalStatusId: number
    internalStatus: InternalDeliveryStatus
  }>
  userId?: string
}): Promise<ActionResponse<{ updated: number }>> {
  await requirePermission("delivery-companies:manage")

  try {
    // Validate all external statuses belong to the company
    const externalStatusIds = input.mappings.map((m) => m.externalStatusId)
    const validStatuses = await db.deliveryCompanyStatus.findMany({
      where: {
        id: { in: externalStatusIds },
        companyId: input.companyId,
      },
      select: { id: true },
    })

    const validIds = new Set(validStatuses.map((s) => s.id))
    const invalidMappings = input.mappings.filter(
      (m) => !validIds.has(m.externalStatusId)
    )

    if (invalidMappings.length > 0) {
      return {
        success: false,
        error: "Some status IDs do not belong to this company",
      }
    }

    // Update mappings in a transaction
    await db.$transaction(
      input.mappings.map((mapping) =>
        db.deliveryStatusMapping.upsert({
          where: { externalStatusId: mapping.externalStatusId },
          create: {
            externalStatusId: mapping.externalStatusId,
            internalStatus: mapping.internalStatus,
            configuredById: input.userId,
          },
          update: {
            internalStatus: mapping.internalStatus,
            configuredById: input.userId,
          },
        })
      )
    )

    revalidateDeliveryPages()

    return {
      success: true,
      data: { updated: input.mappings.length },
    }
  } catch (error) {
    console.error("Error bulk updating status mappings:", error)
    return {
      success: false,
      error: "Failed to update status mappings",
    }
  }
}

// ========================= DELIVERY ORDER ACTIONS =========================

/**
 * Send orders to delivery (Processing → In Delivery)
 * Integrates with Ozone Express API to create parcels automatically
 *
 * Validates:
 * 1. Order is in PROCESSING status
 * 2. Warehouse has a delivery company assigned
 * 3. Delivery company has statuses configured
 * 4. At least one status mapping exists for the delivery company
 * 5. Delivery company has valid API credentials (for Ozone)
 * 6. Delivery fee has external city ID mapped
 */
export async function sendOrdersToDelivery(input: {
  orderIds: number[]
  userId?: string
}): Promise<
  ActionResponse<{
    created: number
    errors: string[]
    trackingNumbers: string[]
  }>
> {
  await requirePermission("delivery:manage")

  try {
    const errors: string[] = []
    let created = 0
    const trackingNumbers: string[] = []

    // Fetch orders with required data
    const orders = await db.order.findMany({
      where: {
        id: { in: input.orderIds },
      },
      include: {
        customer: true,
        destinationCity: {
          select: {
            id: true,
            name: true,
          },
        },
        deliveryOrder: true, // Check if already has delivery order
        orderItems: {
          include: {
            productVariantAssignment: {
              include: {
                product: {
                  select: {
                    id: true,
                    code: true, // Product uses 'code' not 'sku'
                    name: true,
                  },
                },
                productVariant: {
                  select: {
                    name: true,
                    sku: true, // SKU is on ProductVariant
                  },
                },
              },
            },
          },
        },
        fulfillmentWarehouse: {
          include: {
            deliveryCompany: {
              include: {
                statuses: {
                  where: { isActive: true },
                  include: {
                    statusMapping: true, // Check if mappings exist
                  },
                },
              },
            },
          },
        },
      },
    })

    // Track orders not found
    const foundIds = new Set(orders.map((o) => o.id))
    const notFoundIds = input.orderIds.filter((id) => !foundIds.has(id))
    if (notFoundIds.length > 0) {
      errors.push(`Orders not found: ${notFoundIds.join(", ")}`)
    }

    // Group orders by warehouse/company for batch processing
    const ordersByCompany = new Map<
      number,
      {
        company: NonNullable<
          NonNullable<
            (typeof orders)[0]["fulfillmentWarehouse"]
          >["deliveryCompany"]
        >
        warehouse: NonNullable<(typeof orders)[0]["fulfillmentWarehouse"]>
        orders: Array<{
          order: (typeof orders)[0]
          externalCityRef: string
        }>
        credentials: ReturnType<typeof parseDeliveryCredentials>
      }
    >()

    // First pass: validate orders and group by company
    for (const order of orders) {
      const warehouse = order.fulfillmentWarehouse

      // 1. Validate order status transition (must be PROCESSING)
      if (order.status !== "PROCESSING") {
        errors.push(
          `Order ${order.orderNumber}: Cannot send to delivery - status is ${order.status}, must be PROCESSING`
        )
        continue
      }

      // 2. Check if order already has a delivery record
      if (order.deliveryOrder) {
        // If the order has a delivery record but status is still PROCESSING,
        // this indicates a previous partial failure - we should skip and suggest manual fix
        if (order.status === "PROCESSING") {
          errors.push(
            `Order ${order.orderNumber}: Already has a delivery record (tracking: ${order.deliveryOrder.trackingNumber}) but status is still PROCESSING. Please manually update the order status to IN_DELIVERY or remove the delivery record to retry.`
          )
        } else {
          errors.push(
            `Order ${order.orderNumber}: Already sent to delivery (tracking: ${order.deliveryOrder.trackingNumber})`
          )
        }
        continue
      }

      // 3. Check if warehouse has delivery company
      if (!warehouse) {
        errors.push(`Order ${order.orderNumber}: No warehouse assigned`)
        continue
      }

      if (!warehouse.deliveryCompanyId || !warehouse.deliveryCompany) {
        errors.push(
          `Order ${order.orderNumber}: Warehouse "${warehouse.name}" has no delivery company assigned`
        )
        continue
      }

      const company = warehouse.deliveryCompany

      // 4. Check if company has statuses configured
      if (company.statuses.length === 0) {
        errors.push(
          `Order ${order.orderNumber}: Delivery company "${company.name}" has no statuses configured. Please import statuses first.`
        )
        continue
      }

      // 5. Check if at least one status mapping exists
      const statusesWithMapping = company.statuses.filter(
        (s) => s.statusMapping !== null
      )
      if (statusesWithMapping.length === 0) {
        errors.push(
          `Order ${order.orderNumber}: Delivery company "${company.name}" has no status mappings configured. Please configure mappings first.`
        )
        continue
      }

      if (!order.destinationCityId || !order.destinationCity) {
        errors.push(
          `Order ${order.orderNumber}: Missing canonical destination city on order`
        )
        continue
      }

      const companyCityMapping = await db.deliveryCompanyCity.findUnique({
        where: {
          companyId_cityId: {
            companyId: company.id,
            cityId: order.destinationCityId,
          },
        },
        select: {
          externalCityId: true,
          externalName: true,
          isActive: true,
        },
      })

      if (!companyCityMapping?.isActive) {
        errors.push(
          `Order ${order.orderNumber}: No active city mapping for ${order.destinationCity.name} in ${company.name}`
        )
        continue
      }

      // Get external city reference using the unified delivery client
      const externalCityRef = getExternalCityRef(company.code, {
        externalCityId: companyCityMapping.externalCityId,
        externalName: companyCityMapping.externalName,
        cityName: order.destinationCity.name,
      })

      if (!externalCityRef) {
        errors.push(
          `Order ${order.orderNumber}: Destination city "${order.destinationCity.name}" has no usable external city reference for ${company.name}`
        )
        continue
      }

      // Group by company
      if (!ordersByCompany.has(company.id)) {
        const credentials = parseDeliveryCredentials(
          company.code,
          company.apiKeyEncrypted
        )
        ordersByCompany.set(company.id, {
          company,
          warehouse,
          orders: [],
          credentials,
        })
      }
      ordersByCompany.get(company.id)!.orders.push({ order, externalCityRef })
    }

    // Second pass: Process orders by company
    for (const [_companyId, group] of ordersByCompany) {
      const { company, credentials } = group

      // Check credentials
      if (!credentials) {
        for (const { order } of group.orders) {
          errors.push(
            `Order ${order.orderNumber}: Delivery company "${company.name}" has no API credentials configured`
          )
        }
        continue
      }

      // Process each order using the unified delivery client
      for (const { order, externalCityRef } of group.orders) {
        try {
          // Prepare product list
          const products = order.orderItems.map((item) => ({
            ref:
              item.productVariantAssignment?.productVariant?.sku ||
              item.productVariantAssignment?.product?.code ||
              `PROD-${item.productVariantAssignmentId}`,
            qnty: item.quantity,
          }))

          // Build product items description for the note field
          const productItemsDescription = order.orderItems
            .map((item) => {
              const productName =
                item.productVariantAssignment?.product?.name || "Product"
              const variantName =
                item.productVariantAssignment?.productVariant?.name
              return variantName
                ? `${productName} (${item.quantity} / ${variantName})`
                : `${productName} (${item.quantity})`
            })
            .join(" | ")

          // Combine order notes with product items
          const fullNote = order.notes
            ? `${order.notes} --- Articles: ${productItemsDescription}`
            : `Articles: ${productItemsDescription}`

          // Create parcel via unified delivery client (handles Ozone, G-LOG, etc.)
          const parcelResult = await createDeliveryParcel(credentials, {
            orderNumber: order.orderNumber,
            receiverName: order.customer?.name || "Client",
            phone: order.customer?.phone || "",
            cityRef: externalCityRef,
            address: order.address,
            price: order.totalPrice,
            note: fullNote,
            nature: `Commande ${order.orderNumber}`,
            products,
          })

          console.log(
            `${company.code} API result for ${order.orderNumber}:`,
            JSON.stringify(parcelResult, null, 2)
          )

          if (!parcelResult.success) {
            errors.push(
              `Order ${order.orderNumber}: Failed to create parcel in ${company.name} - ${parcelResult.error}`
            )
            continue
          }

          const { trackingNumber, existed: parcelExisted } = parcelResult.data

          if (!trackingNumber) {
            errors.push(
              `Order ${order.orderNumber}: No tracking number received from ${company.name}`
            )
            continue
          }

          // Create delivery order in database
          await db.$transaction(async (tx) => {
            const deliveryOrder = await tx.deliveryOrder.create({
              data: {
                orderId: order.id,
                companyId: company.id,
                warehouseId: group.warehouse.id,
                currentInternalStatus: "NEW_PARCEL",
                trackingNumber,
                externalOrderId: trackingNumber,
                recipientName: order.customer?.name || "Unknown",
                recipientPhone: order.customer?.phone || "",
                recipientAddress: order.address,
                recipientCity: order.destinationCity?.name ?? "Unknown",
                codAmount: order.totalPrice,
                deliveryFeeAmount: order.deliveryFeeAmount,
              },
            })

            // Create initial status history
            await tx.deliveryStatusHistory.create({
              data: {
                deliveryOrderId: deliveryOrder.id,
                newInternalStatus: InternalDeliveryStatus.NEW_PARCEL,
                source: DeliveryStatusSource.SYSTEM,
                notes: parcelExisted
                  ? `Synced from existing ${company.name} parcel - Tracking: ${trackingNumber}`
                  : `Created in ${company.name} - Tracking: ${trackingNumber}`,
                changedById: input.userId,
              },
            })

            // Update order status
            await tx.order.update({
              where: { id: order.id },
              data: { status: "IN_DELIVERY" },
            })
          })

          trackingNumbers.push(trackingNumber)
          created++
        } catch (orderError) {
          console.error(
            `Error creating delivery order for ${order.orderNumber}:`,
            orderError
          )

          const errorMessage =
            orderError instanceof Error ? orderError.message : "Unknown error"
          errors.push(
            `Order ${order.orderNumber}: Failed to save delivery record to database - ${errorMessage}. The parcel may have been created in ${company.name} but not synced locally. Please try again.`
          )
        }
      }
    }

    revalidateDeliveryPages()

    // Build a descriptive error message if no orders were sent
    let finalError: string | undefined
    if (created === 0 && errors.length > 0) {
      finalError = `No orders were sent to delivery. Issues found:\n${errors.slice(0, 3).join("\n")}${errors.length > 3 ? `\n... and ${errors.length - 3} more issues` : ""}`
    } else if (created === 0) {
      finalError =
        "No orders were sent to delivery. Please check if orders are in PROCESSING status and have valid delivery configuration."
    }

    return {
      success: created > 0,
      data: { created, errors, trackingNumbers },
      error: finalError,
    }
  } catch (error) {
    console.error("Error sending orders to delivery:", error)
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error"
    return {
      success: false,
      error: `Failed to send orders to delivery: ${errorMessage}`,
    }
  }
}

/**
 * Create a Bon de Livraison (BL) from selected delivery orders
 *
 * This groups selected delivery orders into a BL for batch pickup.
 * All selected orders must:
 * 1. Be in NEW_PARCEL status
 * 2. Belong to the same delivery company
 * 3. Have valid tracking numbers
 */
export async function createDeliveryNoteBL(input: {
  deliveryOrderIds: string[]
  userId?: string
}): Promise<
  ActionResponse<{
    deliveryNoteRef: string
    pdfUrls: {
      standard: string
      labelsA4: string
      labels10x10: string
    }
    count: number
  }>
> {
  await requirePermission("delivery:manage")

  try {
    if (input.deliveryOrderIds.length === 0) {
      return { success: false, error: "No delivery orders selected" }
    }

    // Fetch delivery orders with company info
    const deliveryOrders = await db.deliveryOrder.findMany({
      where: {
        id: { in: input.deliveryOrderIds },
      },
      select: {
        id: true,
        trackingNumber: true,
        currentInternalStatus: true,
        deliveryNoteRef: true,
        company: {
          select: {
            id: true,
            name: true,
            code: true,
            apiKeyEncrypted: true,
            blMode: true,
          },
        },
      },
    })

    if (deliveryOrders.length === 0) {
      return { success: false, error: "No delivery orders found" }
    }

    // Validate all orders are NEW_PARCEL status
    const nonNewParcel = deliveryOrders.filter(
      (o) => o.currentInternalStatus !== "NEW_PARCEL"
    )
    if (nonNewParcel.length > 0) {
      return {
        success: false,
        error: `${nonNewParcel.length} order(s) are not in NEW_PARCEL status. Only NEW_PARCEL orders can be added to a BL.`,
      }
    }

    // Validate all orders have tracking numbers
    const missingTracking = deliveryOrders.filter((o) => !o.trackingNumber)
    if (missingTracking.length > 0) {
      return {
        success: false,
        error: `${missingTracking.length} order(s) are missing tracking numbers`,
      }
    }

    // Validate all orders belong to the same company
    const companies = new Set(deliveryOrders.map((o) => o.company?.id))
    if (companies.size > 1) {
      return {
        success: false,
        error:
          "Selected orders belong to different delivery companies. Please select orders from the same company.",
      }
    }

    // Validate all orders don't already have a BL
    const hasExistingBL = deliveryOrders.filter((o) => o.deliveryNoteRef)
    if (hasExistingBL.length > 0) {
      return {
        success: false,
        error: `${hasExistingBL.length} order(s) already have a Bon de Livraison assigned`,
      }
    }

    const company = deliveryOrders[0]!.company
    if (!company) {
      return { success: false, error: "Delivery company not found" }
    }

    // Check BL mode — redirect SELF_GENERATED companies to the self-gen action
    if (company.blMode === "SELF_GENERATED") {
      // Import and delegate to the self-generated BL action
      const { createSelfGeneratedBLForDeliveryOrders } =
        await import("@/app/[lang]/(dashboard-layout)/dashboards/admin/bl/_lib/self-generated-bl-actions")
      return createSelfGeneratedBLForDeliveryOrders({
        deliveryOrderIds: input.deliveryOrderIds,
      })
    }

    // Check if this company supports delivery notes via API
    if (!supportsDeliveryNotes(company.code)) {
      return {
        success: false,
        error: `Delivery company "${company.name}" does not support delivery notes (Bon de Livraison). Orders are processed individually.`,
      }
    }

    // Parse API credentials using the unified factory
    const credentials = parseDeliveryCredentials(
      company.code,
      company.apiKeyEncrypted || ""
    )
    if (!credentials) {
      return {
        success: false,
        error: `Delivery company "${company.name}" has no valid API credentials configured`,
      }
    }

    const trackingNumbers = deliveryOrders
      .map((o) => o.trackingNumber)
      .filter(Boolean) as string[]

    console.log(
      "[BL] Creating delivery note for",
      trackingNumbers.length,
      "parcels"
    )

    // Create delivery note via unified client
    const blResult = await createDeliveryNoteBatch(credentials, trackingNumbers)
    console.log("[BL] Create BL result:", JSON.stringify(blResult))

    if (!blResult.success) {
      return {
        success: false,
        error: blResult.error,
      }
    }

    const { ref: deliveryNoteRef, pdfUrls } = blResult.data
    console.log("[BL] Created BL with ref:", deliveryNoteRef)

    // Update delivery orders with BL reference and status
    await db.deliveryOrder.updateMany({
      where: {
        id: { in: input.deliveryOrderIds },
      },
      data: {
        deliveryNoteRef,
        currentInternalStatus: "WAITING_PICKUP",
      },
    })

    // Create status history entries for each delivery order
    await db.deliveryStatusHistory.createMany({
      data: input.deliveryOrderIds.map((deliveryOrderId) => ({
        deliveryOrderId,
        previousInternalStatus: "NEW_PARCEL",
        newInternalStatus: "WAITING_PICKUP",
        source: "SYSTEM",
        notes: `BL created: ${deliveryNoteRef}`,
        changedById: input.userId,
      })),
    })

    revalidateDeliveryPages()

    console.log(
      "[BL] Successfully created BL:",
      deliveryNoteRef,
      "with",
      trackingNumbers.length,
      "parcels"
    )

    return {
      success: true,
      data: {
        deliveryNoteRef,
        pdfUrls,
        count: trackingNumbers.length,
      },
    }
  } catch (error) {
    console.error("Error creating delivery note:", error)
    return {
      success: false,
      error: "Failed to create delivery note",
    }
  }
}

/**
 * Update delivery status manually
 */
export async function updateDeliveryStatus(input: {
  deliveryOrderId: string
  newInternalStatus: InternalDeliveryStatus
  notes?: string
  userId?: string
}): Promise<ActionResponse> {
  await requirePermission("delivery:manage")

  try {
    // Get current delivery order
    const deliveryOrder = await db.deliveryOrder.findUnique({
      where: { id: input.deliveryOrderId },
      select: {
        id: true,
        orderId: true,
        currentInternalStatus: true,
      },
    })

    if (!deliveryOrder) {
      return { success: false, error: "Delivery order not found" }
    }

    // Skip if status hasn't changed
    if (deliveryOrder.currentInternalStatus === input.newInternalStatus) {
      return { success: true, data: { message: "Status unchanged" } }
    }

    // Update delivery order and create history in transaction
    await db.$transaction(async (tx) => {
      // Update delivery order
      const updateData: Record<string, unknown> = {
        currentInternalStatus: input.newInternalStatus,
      }

      // Set timestamps based on status
      if (input.newInternalStatus === "PICKED_UP") {
        updateData.pickedUpAt = new Date()
      } else if (input.newInternalStatus === "DELIVERED") {
        updateData.deliveredAt = new Date()
        updateData.actualDeliveryDate = new Date()
      } else if (
        ["RETURNED", "REFUSED", "CANCELLED"].includes(input.newInternalStatus)
      ) {
        updateData.returnedAt = new Date()
      }

      await tx.deliveryOrder.update({
        where: { id: input.deliveryOrderId },
        data: updateData,
      })

      // Create status history
      await tx.deliveryStatusHistory.create({
        data: {
          deliveryOrderId: input.deliveryOrderId,
          previousInternalStatus: deliveryOrder.currentInternalStatus,
          newInternalStatus: input.newInternalStatus,
          source: "MANUAL" as DeliveryStatusSource,
          notes: input.notes,
          changedById: input.userId,
        },
      })

      // Update parent order status if terminal
      if (input.newInternalStatus === "DELIVERED") {
        await tx.order.update({
          where: { id: deliveryOrder.orderId },
          data: { status: "COMPLETED" },
        })
      } else if (
        ["RETURNED", "REFUSED", "CANCELLED"].includes(input.newInternalStatus)
      ) {
        // Restore stock to warehouse before marking as RETURNED
        await restoreStockForReturnedOrder(
          deliveryOrder.orderId,
          tx,
          `Order ${input.newInternalStatus.toLowerCase()}`
        )

        await tx.order.update({
          where: { id: deliveryOrder.orderId },
          data: { status: "RETURNED" },
        })
      }
    })

    // Handle benefits AFTER transaction succeeds (outside transaction)
    if (input.newInternalStatus === "DELIVERED") {
      await createOrderBenefit(deliveryOrder.orderId)
    } else if (
      ["RETURNED", "REFUSED", "CANCELLED"].includes(input.newInternalStatus)
    ) {
      await voidOrderBenefit(
        deliveryOrder.orderId,
        `Order ${input.newInternalStatus.toLowerCase()}`
      )
    }

    revalidateDeliveryPages()

    return { success: true }
  } catch (error) {
    console.error("Error updating delivery status:", error)
    return {
      success: false,
      error: "Failed to update delivery status",
    }
  }
}

// Terminal success statuses - order is COMPLETED
const TERMINAL_SUCCESS_STATUSES: InternalDeliveryStatus[] = [
  "DELIVERED",
  "PAID",
  "INVOICED",
]

// Terminal failure statuses - order is RETURNED
const TERMINAL_FAILURE_STATUSES: InternalDeliveryStatus[] = [
  "RETURNED",
  "CANCELLED",
  "CANCELLED_TEAM",
  "REFUSED",
  "DAMAGED",
  "BAM_SEIZED",
]

/**
 * Bulk update delivery status for multiple parcels (both internal and external)
 */
export async function bulkUpdateDeliveryStatus(input: {
  internalDeliveryIds?: string[]
  externalDeliveryIds?: string[]
  newInternalStatus: InternalDeliveryStatus
  notes?: string
  userId?: string
}): Promise<
  ActionResponse<{
    successCount: number
    failedCount: number
    errors: Array<{ id: string; error: string }>
  }>
> {
  await requirePermission("delivery:manage")

  console.log("[bulkUpdateDeliveryStatus] ===== FUNCTION CALLED =====")
  console.log(
    "[bulkUpdateDeliveryStatus] Raw input:",
    JSON.stringify(input, null, 2)
  )

  const {
    internalDeliveryIds = [],
    externalDeliveryIds = [],
    newInternalStatus,
    notes,
    userId,
  } = input

  console.log("[bulkUpdateDeliveryStatus] Parsed arrays:", {
    internalDeliveryIds: JSON.stringify(internalDeliveryIds),
    externalDeliveryIds: JSON.stringify(externalDeliveryIds),
    internalCount: internalDeliveryIds.length,
    externalCount: externalDeliveryIds.length,
  })

  if (!internalDeliveryIds.length && !externalDeliveryIds.length) {
    console.log(
      "[bulkUpdateDeliveryStatus] No deliveries provided - returning error"
    )
    return { success: false, error: "No deliveries provided" }
  }

  console.log("[bulkUpdateDeliveryStatus] Starting bulk update:", {
    internalDeliveryIds,
    externalDeliveryIds,
    newInternalStatus,
    notes,
    userId,
  })

  const results: { id: string; success: boolean; error?: string }[] = []

  // Check if this is a terminal status
  const isTerminalSuccess =
    TERMINAL_SUCCESS_STATUSES.includes(newInternalStatus)
  const isTerminalFailure =
    TERMINAL_FAILURE_STATUSES.includes(newInternalStatus)

  console.log("[bulkUpdateDeliveryStatus] Terminal status check:", {
    isTerminalSuccess,
    isTerminalFailure,
    TERMINAL_SUCCESS_STATUSES,
    TERMINAL_FAILURE_STATUSES,
  })

  // Process INTERNAL deliveries
  for (const internalDeliveryId of internalDeliveryIds) {
    console.log(
      `[bulkUpdateDeliveryStatus] Processing internal delivery: ${internalDeliveryId}`
    )
    try {
      // Get current internal delivery
      const internalDelivery = await db.internalDelivery.findUnique({
        where: { id: internalDeliveryId },
        select: {
          id: true,
          deliveryNumber: true,
          orderId: true,
          status: true,
        },
      })

      console.log(`[bulkUpdateDeliveryStatus] Found internal delivery:`, {
        internalDeliveryId,
        found: !!internalDelivery,
        deliveryNumber: internalDelivery?.deliveryNumber,
        currentStatus: internalDelivery?.status,
        orderId: internalDelivery?.orderId,
      })

      if (!internalDelivery) {
        results.push({
          id: internalDeliveryId,
          success: false,
          error: "Internal delivery not found",
        })
        continue
      }

      // Skip if status hasn't changed
      if (internalDelivery.status === newInternalStatus) {
        results.push({ id: internalDeliveryId, success: true })
        continue
      }

      // Update in transaction
      await db.$transaction(async (tx) => {
        // Update internal delivery status
        const updateData: Record<string, unknown> = {
          status: newInternalStatus,
        }

        // Set timestamps based on status
        // NOTE: InternalDelivery uses 'completedAt' for both delivered and returned (not deliveredAt/returnedAt)
        if (newInternalStatus === "PICKED_UP") {
          updateData.pickedUpAt = new Date()
        } else if (isTerminalSuccess || isTerminalFailure) {
          // InternalDelivery uses completedAt for terminal states (delivered or returned)
          updateData.completedAt = new Date()
        }

        console.log(
          `[bulkUpdateDeliveryStatus] Updating internal delivery in transaction:`,
          {
            internalDeliveryId,
            deliveryNumber: internalDelivery.deliveryNumber,
            updateData,
          }
        )

        await tx.internalDelivery.update({
          where: { id: internalDeliveryId },
          data: updateData,
        })

        console.log(
          `[bulkUpdateDeliveryStatus] Creating status history for internal:`,
          {
            internalDeliveryId,
            previousStatus: internalDelivery.status,
            newStatus: newInternalStatus,
          }
        )

        // Create status history
        await tx.internalDeliveryStatusHistory.create({
          data: {
            internalDeliveryId,
            previousStatus: internalDelivery.status,
            newStatus: newInternalStatus,
            notes,
            changedById: userId,
          },
        })

        // Update parent order status
        if (isTerminalSuccess) {
          console.log(
            `[bulkUpdateDeliveryStatus] Updating order to COMPLETED:`,
            {
              orderId: internalDelivery.orderId,
            }
          )
          await tx.order.update({
            where: { id: internalDelivery.orderId },
            data: { status: "COMPLETED" },
          })
        } else if (isTerminalFailure) {
          console.log(
            `[bulkUpdateDeliveryStatus] Updating order to RETURNED:`,
            {
              orderId: internalDelivery.orderId,
            }
          )
          // Restore stock to warehouse before marking as RETURNED
          await restoreStockForReturnedOrder(
            internalDelivery.orderId,
            tx,
            `Order ${newInternalStatus.toLowerCase()}`
          )

          await tx.order.update({
            where: { id: internalDelivery.orderId },
            data: { status: "RETURNED" },
          })
        }
      })

      console.log(
        `[bulkUpdateDeliveryStatus] Transaction completed successfully for internal:`,
        {
          internalDeliveryId,
          deliveryNumber: internalDelivery.deliveryNumber,
        }
      )

      // Handle benefits AFTER transaction succeeds (outside transaction)
      if (isTerminalSuccess) {
        console.log(`[bulkUpdateDeliveryStatus] Creating order benefit for:`, {
          orderId: internalDelivery.orderId,
        })
        await createOrderBenefit(internalDelivery.orderId)
      } else if (isTerminalFailure) {
        console.log(`[bulkUpdateDeliveryStatus] Voiding order benefit for:`, {
          orderId: internalDelivery.orderId,
        })
        await voidOrderBenefit(
          internalDelivery.orderId,
          `Order ${newInternalStatus.toLowerCase()}`
        )
      }

      console.log(
        `[bulkUpdateDeliveryStatus] Internal delivery processed successfully:`,
        {
          internalDeliveryId,
          deliveryNumber: internalDelivery.deliveryNumber,
        }
      )

      results.push({ id: internalDeliveryId, success: true })
    } catch (error) {
      console.error(
        `[bulkUpdateDeliveryStatus] ===== ERROR updating internal delivery =====`
      )
      console.error(
        `[bulkUpdateDeliveryStatus] Internal Delivery ID: ${internalDeliveryId}`
      )
      console.error(
        `[bulkUpdateDeliveryStatus] Error type: ${error?.constructor?.name}`
      )
      console.error(
        `[bulkUpdateDeliveryStatus] Error message: ${error instanceof Error ? error.message : String(error)}`
      )
      console.error(
        `[bulkUpdateDeliveryStatus] Error stack: ${error instanceof Error ? error.stack : "No stack trace"}`
      )
      console.error(`[bulkUpdateDeliveryStatus] Full error object:`, error)

      const errorMessage =
        error instanceof Error ? error.message : String(error)
      results.push({
        id: internalDeliveryId,
        success: false,
        error: errorMessage,
      })
    }
  }

  // Process EXTERNAL deliveries (DeliveryOrder)
  for (const deliveryOrderId of externalDeliveryIds) {
    try {
      // Get current delivery order
      const deliveryOrder = await db.deliveryOrder.findUnique({
        where: { id: deliveryOrderId },
        select: {
          id: true,
          orderId: true,
          currentInternalStatus: true,
        },
      })

      if (!deliveryOrder) {
        results.push({
          id: deliveryOrderId,
          success: false,
          error: "Delivery order not found",
        })
        continue
      }

      // Skip if status hasn't changed
      if (deliveryOrder.currentInternalStatus === newInternalStatus) {
        results.push({ id: deliveryOrderId, success: true })
        continue
      }

      // Update in transaction
      await db.$transaction(async (tx) => {
        // Update delivery order
        const updateData: Record<string, unknown> = {
          currentInternalStatus: newInternalStatus,
        }

        // Set timestamps based on status
        if (newInternalStatus === "PICKED_UP") {
          updateData.pickedUpAt = new Date()
        } else if (isTerminalSuccess) {
          updateData.deliveredAt = new Date()
          updateData.actualDeliveryDate = new Date()
        } else if (isTerminalFailure) {
          updateData.returnedAt = new Date()
        }

        await tx.deliveryOrder.update({
          where: { id: deliveryOrderId },
          data: updateData,
        })

        // Create status history
        await tx.deliveryStatusHistory.create({
          data: {
            deliveryOrderId,
            previousInternalStatus: deliveryOrder.currentInternalStatus,
            newInternalStatus,
            source: "MANUAL" as DeliveryStatusSource,
            notes,
            changedById: userId,
          },
        })

        // Update parent order status
        if (isTerminalSuccess) {
          await tx.order.update({
            where: { id: deliveryOrder.orderId },
            data: { status: "COMPLETED" },
          })
        } else if (isTerminalFailure) {
          // Restore stock to warehouse before marking as RETURNED
          await restoreStockForReturnedOrder(
            deliveryOrder.orderId,
            tx,
            `Order ${newInternalStatus.toLowerCase()}`
          )

          await tx.order.update({
            where: { id: deliveryOrder.orderId },
            data: { status: "RETURNED" },
          })
        }
      })

      // Handle benefits AFTER transaction succeeds (outside transaction)
      if (isTerminalSuccess) {
        await createOrderBenefit(deliveryOrder.orderId)
      } else if (isTerminalFailure) {
        await voidOrderBenefit(
          deliveryOrder.orderId,
          `Order ${newInternalStatus.toLowerCase()}`
        )
      }

      results.push({ id: deliveryOrderId, success: true })
    } catch (error) {
      console.error(`Error updating delivery ${deliveryOrderId}:`, error)
      results.push({
        id: deliveryOrderId,
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      })
    }
  }

  const successCount = results.filter((r) => r.success).length
  const failedCount = results.filter((r) => !r.success).length
  const errors = results
    .filter((r) => !r.success)
    .map((r) => ({ id: r.id, error: r.error || "Unknown error" }))

  console.log("[bulkUpdateDeliveryStatus] Final results:", {
    successCount,
    failedCount,
    errors,
    allResults: results,
  })

  revalidateDeliveryPages()

  return {
    success: true,
    data: { successCount, failedCount, errors },
  }
}

/**
 * Get delivery order details with history
 */
export async function getDeliveryOrderDetails(deliveryOrderId: string): Promise<
  ActionResponse<{
    deliveryOrder: Awaited<ReturnType<typeof db.deliveryOrder.findUnique>>
    history: Awaited<ReturnType<typeof db.deliveryStatusHistory.findMany>>
  }>
> {
  await requirePermission("delivery:view")

  try {
    const [deliveryOrder, history] = await Promise.all([
      db.deliveryOrder.findUnique({
        where: { id: deliveryOrderId },
        include: {
          order: {
            include: {
              seller: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  storeName: true,
                },
              },
              customer: true,
              orderItems: {
                include: {
                  productVariantAssignment: {
                    include: {
                      product: true,
                      productVariant: {
                        include: {
                          color: true,
                          size: true,
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          company: {
            select: {
              id: true,
              name: true,
              code: true,
              logo: true,
              website: true,
            },
          },
          warehouse: {
            select: {
              id: true,
              name: true,
              city: true,
            },
          },
          currentExternalStatus: true,
        },
      }),
      db.deliveryStatusHistory.findMany({
        where: { deliveryOrderId },
        orderBy: { createdAt: "desc" },
        include: {
          externalStatus: true,
          changedBy: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
        },
      }),
    ])

    if (!deliveryOrder) {
      return { success: false, error: "Delivery order not found" }
    }

    return {
      success: true,
      data: { deliveryOrder, history },
    }
  } catch (error) {
    console.error("Error fetching delivery order details:", error)
    return {
      success: false,
      error: "Failed to fetch delivery order details",
    }
  }
}

// ========================= DELIVERY COMPANY STATUS ACTIONS =========================

/**
 * Import/create a new external status for a delivery company
 */
export async function createDeliveryCompanyStatus(input: {
  companyId: number
  code: string
  name: string
  description?: string
  color?: string
  isTerminal?: boolean
  isSuccess?: boolean
  isFailure?: boolean
  internalStatus?: InternalDeliveryStatus
  userId?: string
}): Promise<ActionResponse> {
  await requirePermission("delivery-companies:manage")

  try {
    // Check if status code already exists for this company
    const existing = await db.deliveryCompanyStatus.findUnique({
      where: {
        companyId_code: {
          companyId: input.companyId,
          code: input.code,
        },
      },
    })

    if (existing) {
      return {
        success: false,
        error: "A status with this code already exists for this company",
      }
    }

    // Get max sort order
    const maxOrder = await db.deliveryCompanyStatus.aggregate({
      where: { companyId: input.companyId },
      _max: { sortOrder: true },
    })

    // Create status with optional mapping
    await db.$transaction(async (tx) => {
      const status = await tx.deliveryCompanyStatus.create({
        data: {
          companyId: input.companyId,
          code: input.code,
          name: input.name,
          description: input.description,
          color: input.color,
          isTerminal: input.isTerminal ?? false,
          isSuccess: input.isSuccess ?? false,
          isFailure: input.isFailure ?? false,
          sortOrder: (maxOrder._max.sortOrder ?? 0) + 1,
        },
      })

      // Create mapping if internal status provided
      if (input.internalStatus) {
        await tx.deliveryStatusMapping.create({
          data: {
            externalStatusId: status.id,
            internalStatus: input.internalStatus,
            configuredById: input.userId,
          },
        })
      }
    })

    revalidateDeliveryPages()

    return { success: true }
  } catch (error) {
    console.error("Error creating delivery company status:", error)
    return {
      success: false,
      error: "Failed to create delivery company status",
    }
  }
}

/**
 * Delete an external status from a delivery company
 */
export async function deleteDeliveryCompanyStatus(
  statusId: number
): Promise<ActionResponse> {
  await requirePermission("delivery-companies:manage")

  try {
    // Check if status is in use
    const inUse = await db.deliveryOrder.findFirst({
      where: { currentExternalStatusId: statusId },
    })

    if (inUse) {
      // Soft delete - just mark as inactive
      await db.deliveryCompanyStatus.update({
        where: { id: statusId },
        data: { isActive: false },
      })
    } else {
      // Hard delete if not in use
      await db.deliveryCompanyStatus.delete({
        where: { id: statusId },
      })
    }

    revalidateDeliveryPages()

    return { success: true }
  } catch (error) {
    console.error("Error deleting delivery company status:", error)
    return {
      success: false,
      error: "Failed to delete delivery company status",
    }
  }
}

/**
 * Import statuses from CSV content
 * CSV Format: code,name,description,color,isTerminal,isSuccess,isFailure,internalStatus
 */
export async function importDeliveryCompanyStatuses(input: {
  companyId: number
  csvContent: string
  userId?: string
}): Promise<
  ActionResponse<{ imported: number; skipped: number; errors: string[] }>
> {
  await requirePermission("delivery-companies:manage")

  try {
    const lines = input.csvContent.trim().split("\n")
    if (lines.length < 2) {
      return {
        success: false,
        error: "CSV must have header and at least one data row",
      }
    }

    // Parse header
    const header = lines[0].split(",").map((h) => h.trim().toLowerCase())
    const codeIndex = header.indexOf("code")
    const nameIndex = header.indexOf("name")
    const descriptionIndex = header.indexOf("description")
    const colorIndex = header.indexOf("color")
    const isTerminalIndex = header.indexOf("isterminal")
    const isSuccessIndex = header.indexOf("issuccess")
    const isFailureIndex = header.indexOf("isfailure")
    const internalStatusIndex = header.indexOf("internalstatus")

    if (codeIndex === -1 || nameIndex === -1) {
      return {
        success: false,
        error: "CSV must have 'code' and 'name' columns",
      }
    }

    // Get existing codes for this company
    const existingStatuses = await db.deliveryCompanyStatus.findMany({
      where: { companyId: input.companyId },
      select: { code: true },
    })
    const existingCodes = new Set(existingStatuses.map((s) => s.code))

    // Get max sort order
    const maxOrder = await db.deliveryCompanyStatus.aggregate({
      where: { companyId: input.companyId },
      _max: { sortOrder: true },
    })
    let sortOrder = (maxOrder._max.sortOrder ?? 0) + 1

    const errors: string[] = []
    let imported = 0
    let skipped = 0

    // Parse and import each row
    for (let i = 1; i < lines.length; i++) {
      const values = parseCSVLine(lines[i])
      if (values.length === 0) continue

      const code = values[codeIndex]?.trim().toUpperCase().replace(/\s+/g, "_")
      const name = values[nameIndex]?.trim()

      if (!code || !name) {
        errors.push(`Row ${i + 1}: Missing code or name`)
        continue
      }

      if (existingCodes.has(code)) {
        skipped++
        continue
      }

      try {
        const status = await db.deliveryCompanyStatus.create({
          data: {
            companyId: input.companyId,
            code,
            name,
            description:
              descriptionIndex >= 0
                ? values[descriptionIndex]?.trim() || null
                : null,
            color: colorIndex >= 0 ? values[colorIndex]?.trim() || null : null,
            isTerminal:
              isTerminalIndex >= 0
                ? values[isTerminalIndex]?.toLowerCase() === "true"
                : false,
            isSuccess:
              isSuccessIndex >= 0
                ? values[isSuccessIndex]?.toLowerCase() === "true"
                : false,
            isFailure:
              isFailureIndex >= 0
                ? values[isFailureIndex]?.toLowerCase() === "true"
                : false,
            sortOrder: sortOrder++,
          },
        })

        // Create mapping if internal status provided
        const internalStatus =
          internalStatusIndex >= 0 ? values[internalStatusIndex]?.trim() : null
        if (internalStatus && isValidInternalStatus(internalStatus)) {
          await db.deliveryStatusMapping.create({
            data: {
              externalStatusId: status.id,
              internalStatus: internalStatus as InternalDeliveryStatus,
              configuredById: input.userId,
            },
          })
        }

        existingCodes.add(code)
        imported++
      } catch (rowError) {
        console.error(`Error importing row ${i + 1}:`, rowError)
        errors.push(`Row ${i + 1}: Failed to import`)
      }
    }

    revalidateDeliveryPages()

    return {
      success: imported > 0,
      data: { imported, skipped, errors },
      error: imported === 0 ? "No statuses were imported" : undefined,
    }
  } catch (error) {
    console.error("Error importing statuses:", error)
    return {
      success: false,
      error: "Failed to import statuses",
    }
  }
}

// Helper to parse CSV line (handles quoted values)
function parseCSVLine(line: string): string[] {
  const result: string[] = []
  let current = ""
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    if (char === '"') {
      inQuotes = !inQuotes
    } else if (char === "," && !inQuotes) {
      result.push(current)
      current = ""
    } else {
      current += char
    }
  }
  result.push(current)
  return result
}

// Helper to validate internal status enum
function isValidInternalStatus(status: string): boolean {
  const validStatuses = [
    "NEW_PARCEL",
    "PICKED_UP",
    "IN_TRANSIT",
    "AT_SORTING_CENTER",
    "OUT_FOR_DELIVERY",
    "DELIVERY_ATTEMPT",
    "DELIVERED",
    "DELIVERY_FAILED",
    "CUSTOMER_REFUSED",
    "RETURNED_TO_SENDER",
    "RETURNED_RECEIVED",
    "ON_HOLD",
    "LOST",
    "HANDED_OVER",
    "RETURNED",
    "CANCELLED",
    "REFUSED",
    "NO_ANSWER",
    "WRONG_NUMBER",
    "UNREACHABLE",
    "POSTPONED",
    "CASH_NOT_READY",
    "SCHEDULED",
    "PARTIALLY_DELIVERED",
    "DUPLICATE",
    "WRONG_ADDRESS",
    "CUSTOMER_ABSENT",
    "ADDRESS_ISSUE",
    "DAMAGED",
    "FRAGILE",
    "REQUIRES_SIGNATURE",
    "IN_REVIEW",
    "AWAITING_CUSTOMER",
    "AWAITING_PICKUP",
    "RETURN_IN_PROGRESS",
    "ARCHIVED",
    "EXCEPTION",
    "HOLD_REQUESTED",
    "COD_PENDING",
    "COD_COLLECTED",
  ]
  return validStatuses.includes(status)
}

// ========================= DELIVERY API CREDENTIALS ACTIONS =========================

/**
 * Test Ozone API credentials
 */
export async function testOzoneCredentials(input: {
  customerId: string
  apiKey: string
}): Promise<ActionResponse<{ valid: boolean }>> {
  await requirePermission("delivery-companies:manage")

  try {
    const { validateCredentials } = await import("@/lib/ozone-api")

    const result = await validateCredentials({
      customerId: input.customerId,
      apiKey: input.apiKey,
    })

    if (result.success) {
      return {
        success: true,
        data: { valid: true },
      }
    }

    return {
      success: false,
      error: result.error || "Invalid credentials",
    }
  } catch (error) {
    console.error("Error testing Ozone credentials:", error)
    return {
      success: false,
      error: "Failed to test credentials",
    }
  }
}

/**
 * Test G-LOG API credentials
 */
export async function testGlogCredentials(input: {
  specialToken: string
}): Promise<ActionResponse<{ valid: boolean }>> {
  await requirePermission("delivery-companies:manage")

  try {
    const { validateCredentials } = await import("@/lib/glog-api")

    const result = await validateCredentials({
      specialToken: input.specialToken,
    })

    if (result.success) {
      return {
        success: true,
        data: { valid: true },
      }
    }

    return {
      success: false,
      error: result.error || "Invalid credentials",
    }
  } catch (error) {
    console.error("Error testing G-LOG credentials:", error)
    return {
      success: false,
      error: "Failed to test credentials",
    }
  }
}

/**
 * Update delivery company API credentials
 * Supports both Ozone (customerId/apiKey) and G-LOG (specialToken) formats
 */
export async function updateDeliveryCompanyCredentials(input: {
  companyId: number
  customerId?: string
  apiKey?: string
  specialToken?: string
}): Promise<ActionResponse> {
  await requirePermission("delivery-companies:manage")

  try {
    // Determine the credential format based on what's provided
    let credentialsJson: string

    if (input.specialToken) {
      // G-LOG format
      credentialsJson = JSON.stringify({
        specialToken: input.specialToken,
      })
    } else if (input.customerId && input.apiKey) {
      // Ozone format
      credentialsJson = JSON.stringify({
        customerId: input.customerId,
        apiKey: input.apiKey,
      })
    } else {
      return {
        success: false,
        error:
          "Invalid credentials. Provide either customerId/apiKey (Ozone) or specialToken (G-LOG).",
      }
    }

    await db.deliveryCompany.update({
      where: { id: input.companyId },
      data: {
        apiKeyEncrypted: credentialsJson,
      },
    })

    revalidateDeliveryPages()

    return { success: true }
  } catch (error) {
    console.error("Error updating delivery company credentials:", error)
    return {
      success: false,
      error: "Failed to update credentials",
    }
  }
}

/**
 * Get delivery company credentials (masked)
 * Supports both Ozone (customerId/apiKey) and G-LOG (specialToken) formats
 */
export async function getDeliveryCompanyCredentials(companyId: number): Promise<
  ActionResponse<{
    hasCredentials: boolean
    companyCode?: string
    customerId?: string
    apiKeyMasked?: string
    specialTokenMasked?: string
  }>
> {
  await requirePermission("delivery-companies:manage")

  try {
    const company = await db.deliveryCompany.findUnique({
      where: { id: companyId },
      select: {
        code: true,
        apiKeyEncrypted: true,
      },
    })

    if (!company || !company.apiKeyEncrypted) {
      return {
        success: true,
        data: { hasCredentials: false, companyCode: company?.code },
      }
    }

    // Try parsing based on company code
    const code = company.code.toUpperCase()

    if (code === "GLOG") {
      const { parseGlogCredentials } = await import("@/lib/glog-api")
      const credentials = parseGlogCredentials(company.apiKeyEncrypted)

      if (!credentials) {
        return {
          success: true,
          data: { hasCredentials: false, companyCode: code },
        }
      }

      // Mask token for display
      const maskedToken =
        credentials.specialToken.length > 8
          ? `${credentials.specialToken.slice(0, 4)}${"*".repeat(Math.min(20, credentials.specialToken.length - 8))}${credentials.specialToken.slice(-4)}`
          : "*".repeat(credentials.specialToken.length)

      return {
        success: true,
        data: {
          hasCredentials: true,
          companyCode: code,
          specialTokenMasked: maskedToken,
        },
      }
    } else {
      // Default: Ozone format
      const { parseOzoneCredentials } = await import("@/lib/ozone-api")
      const credentials = parseOzoneCredentials(company.apiKeyEncrypted)

      if (!credentials) {
        return {
          success: true,
          data: { hasCredentials: false, companyCode: code },
        }
      }

      // Mask API key for display
      const maskedKey =
        credentials.apiKey.length > 8
          ? `${credentials.apiKey.slice(0, 4)}${"*".repeat(credentials.apiKey.length - 8)}${credentials.apiKey.slice(-4)}`
          : "*".repeat(credentials.apiKey.length)

      return {
        success: true,
        data: {
          hasCredentials: true,
          companyCode: code,
          customerId: credentials.customerId,
          apiKeyMasked: maskedKey,
        },
      }
    }
  } catch (error) {
    console.error("Error getting delivery company credentials:", error)
    return {
      success: false,
      error: "Failed to get credentials",
    }
  }
}

// ========================= BULK API STATUS SYNC =========================

/**
 * Sync delivery statuses from external APIs (G-LOG, Ozone) for selected orders.
 * This is the fallback when webhooks don't fire — fetches the latest status
 * directly from the delivery company API and processes it through the same
 * status mapping + update pipeline used by webhooks.
 */
export async function syncDeliveryStatusesFromAPI(input: {
  deliveryOrderIds: string[]
}): Promise<
  ActionResponse<{
    updated: number
    unchanged: number
    failed: number
    results: Array<{
      deliveryOrderId: string
      trackingNumber: string
      success: boolean
      previousStatus?: string
      newStatus?: string
      externalStatus?: string
      error?: string
    }>
  }>
> {
  await requirePermission("delivery:manage")

  const { deliveryOrderIds } = input

  if (!deliveryOrderIds.length) {
    return { success: false, error: "No delivery orders selected" }
  }

  // Fetch delivery orders with their company info
  const deliveryOrders = await db.deliveryOrder.findMany({
    where: { id: { in: deliveryOrderIds } },
    select: {
      id: true,
      orderId: true,
      trackingNumber: true,
      externalOrderId: true,
      currentInternalStatus: true,
      currentExternalStatusId: true,
      company: {
        select: {
          id: true,
          code: true,
          name: true,
          apiKeyEncrypted: true,
        },
      },
    },
  })

  if (!deliveryOrders.length) {
    return { success: false, error: "No delivery orders found" }
  }

  // Group by company for credential reuse
  const byCompany = new Map<
    number,
    {
      company: (typeof deliveryOrders)[0]["company"]
      orders: typeof deliveryOrders
    }
  >()

  for (const order of deliveryOrders) {
    if (!byCompany.has(order.company.id)) {
      byCompany.set(order.company.id, {
        company: order.company,
        orders: [],
      })
    }
    byCompany.get(order.company.id)!.orders.push(order)
  }

  const results: Array<{
    deliveryOrderId: string
    trackingNumber: string
    success: boolean
    previousStatus?: string
    newStatus?: string
    externalStatus?: string
    error?: string
  }> = []

  let updated = 0
  let unchanged = 0
  let failed = 0

  for (const [, group] of byCompany) {
    const { company, orders } = group
    const code = company.code.toUpperCase()

    // Parse credentials once per company
    const credentials = parseDeliveryCredentials(code, company.apiKeyEncrypted)

    if (!credentials) {
      for (const order of orders) {
        results.push({
          deliveryOrderId: order.id,
          trackingNumber: order.trackingNumber ?? "",
          success: false,
          error: `No API credentials for ${company.name}`,
        })
        failed++
      }
      continue
    }

    // Process each order
    for (const order of orders) {
      const trackingNumber = order.trackingNumber ?? order.externalOrderId
      if (!trackingNumber) {
        results.push({
          deliveryOrderId: order.id,
          trackingNumber: "",
          success: false,
          error: "No tracking number",
        })
        failed++
        continue
      }

      try {
        // Fetch status from the delivery company API
        let externalStatusCode: string | null = null

        if (code === "GLOG" && credentials.glog) {
          const apiResult = await glogGetLastStatus(
            credentials.glog,
            trackingNumber
          )
          if (apiResult.success) {
            externalStatusCode =
              apiResult.data.data["Last Status"]?.Status ?? null
          } else {
            results.push({
              deliveryOrderId: order.id,
              trackingNumber,
              success: false,
              error: apiResult.error,
            })
            failed++
            continue
          }
        } else if ((code === "OZN" || code === "OZONE") && credentials.ozone) {
          const apiResult = await ozoneGetParcelInfo(
            credentials.ozone,
            trackingNumber
          )
          if (apiResult.success) {
            // Ozone parcel info includes status in various fields
            const data = apiResult.data as unknown as Record<string, unknown>
            externalStatusCode =
              (data["STATUS"] as string) ??
              (data["SITUATION"] as string) ??
              null
          } else {
            results.push({
              deliveryOrderId: order.id,
              trackingNumber,
              success: false,
              error: apiResult.error,
            })
            failed++
            continue
          }
        } else {
          results.push({
            deliveryOrderId: order.id,
            trackingNumber,
            success: false,
            error: `API status sync not supported for ${company.name}`,
          })
          failed++
          continue
        }

        if (!externalStatusCode) {
          results.push({
            deliveryOrderId: order.id,
            trackingNumber,
            success: false,
            error: "No status returned from API",
          })
          failed++
          continue
        }

        // Look up the external status in our database
        let externalStatus: Awaited<
          ReturnType<
            typeof db.deliveryCompanyStatus.findFirst<{
              include: { statusMapping: true }
            }>
          >
        > = await db.deliveryCompanyStatus.findFirst({
          where: {
            companyId: company.id,
            code: externalStatusCode,
            isActive: true,
          },
          include: { statusMapping: true },
        })

        // FALLBACK: If not found in DB and this is G-LOG, try accent-insensitive
        // matching against the hardcoded mapping and auto-seed the status + mapping
        if (!externalStatus && code === "GLOG") {
          const resolvedInternal = resolveGlogStatus(externalStatusCode)

          if (resolvedInternal) {
            // Find seed data for this status (or build a default)
            const seedData = GLOG_STATUSES.find(
              (s) => s.code === externalStatusCode
            )

            // Auto-create the DeliveryCompanyStatus + DeliveryStatusMapping
            const created = await db.deliveryCompanyStatus.create({
              data: {
                companyId: company.id,
                code: externalStatusCode,
                name: seedData?.name ?? externalStatusCode,
                color: seedData?.color ?? "#808080",
                isTerminal: seedData?.isTerminal ?? false,
                isSuccess: seedData?.isSuccess ?? false,
                isFailure: seedData?.isFailure ?? false,
                isActive: true,
                statusMapping: {
                  create: {
                    internalStatus: resolvedInternal,
                  },
                },
              },
              include: { statusMapping: true },
            })

            externalStatus = created
            console.info(
              `[API Sync] Auto-seeded G-LOG status "${externalStatusCode}" → ${resolvedInternal}`
            )
          }
        }

        if (!externalStatus) {
          results.push({
            deliveryOrderId: order.id,
            trackingNumber,
            success: false,
            externalStatus: externalStatusCode,
            error: `Unknown status "${externalStatusCode}" — configure mapping in delivery company settings`,
          })
          failed++
          continue
        }

        if (!externalStatus.statusMapping) {
          results.push({
            deliveryOrderId: order.id,
            trackingNumber,
            success: false,
            externalStatus: externalStatusCode,
            error: `No mapping for "${externalStatusCode}" — configure in delivery company settings`,
          })
          failed++
          continue
        }

        const newInternalStatus = externalStatus.statusMapping
          .internalStatus as InternalDeliveryStatus

        // Check if status actually changed
        if (order.currentInternalStatus === newInternalStatus) {
          results.push({
            deliveryOrderId: order.id,
            trackingNumber,
            success: true,
            previousStatus: order.currentInternalStatus,
            newStatus: newInternalStatus,
            externalStatus: externalStatusCode,
          })
          unchanged++
          continue
        }

        // Apply the status update
        const previousStatus = order.currentInternalStatus

        await db.$transaction(async (tx) => {
          const updateData: Prisma.DeliveryOrderUpdateInput = {
            currentInternalStatus: newInternalStatus,
            currentExternalStatus: { connect: { id: externalStatus.id } },
          }

          // Set timestamps based on status
          if (newInternalStatus === "PICKED_UP") {
            updateData.pickedUpAt = new Date()
          } else if (newInternalStatus === "DELIVERED") {
            updateData.deliveredAt = new Date()
            updateData.actualDeliveryDate = new Date()
          } else if (
            ["RETURNED", "REFUSED", "CANCELLED", "DAMAGED"].includes(
              newInternalStatus
            )
          ) {
            updateData.returnedAt = new Date()
          }

          await tx.deliveryOrder.update({
            where: { id: order.id },
            data: updateData,
          })

          await tx.deliveryStatusHistory.create({
            data: {
              deliveryOrderId: order.id,
              previousInternalStatus: previousStatus,
              newInternalStatus,
              externalStatusId: externalStatus.id,
              source: "API_POLL" as DeliveryStatusSource,
              notes: `Manual API sync — ${externalStatusCode}`,
            },
          })

          // Update parent order for terminal statuses
          if (newInternalStatus === "DELIVERED") {
            await tx.order.update({
              where: { id: order.orderId },
              data: { status: "COMPLETED" },
            })
            await createOrderBenefit(order.orderId, tx)
          } else if (
            [
              "RETURNED",
              "REFUSED",
              "CANCELLED",
              "DAMAGED",
              "BAM_SEIZED",
            ].includes(newInternalStatus)
          ) {
            // Restore stock to warehouse before marking as RETURNED
            await restoreStockForReturnedOrder(
              order.orderId,
              tx,
              `Order ${newInternalStatus.toLowerCase().replace("_", " ")}`
            )

            await tx.order.update({
              where: { id: order.orderId },
              data: { status: "RETURNED" },
            })
            await voidOrderBenefit(
              order.orderId,
              `Order ${newInternalStatus.toLowerCase().replace("_", " ")}`,
              tx
            )
          }
        })

        results.push({
          deliveryOrderId: order.id,
          trackingNumber,
          success: true,
          previousStatus,
          newStatus: newInternalStatus,
          externalStatus: externalStatusCode,
        })
        updated++
      } catch (error) {
        console.error(`[API Sync] Error processing ${trackingNumber}:`, error)
        results.push({
          deliveryOrderId: order.id,
          trackingNumber,
          success: false,
          error: error instanceof Error ? error.message : "Unexpected error",
        })
        failed++
      }
    }
  }

  if (updated > 0) {
    revalidateDeliveryPages()
  }

  return {
    success: true,
    data: { updated, unchanged, failed, results },
  }
}

// ===================== SYNC ALL ACTIVE DELIVERY STATUSES =====================

/** Statuses that are "active" — i.e. in-flight, worth polling the API for */
const ACTIVE_DELIVERY_STATUSES: InternalDeliveryStatus[] = [
  "WAITING_PICKUP",
  "PRE_PICKED_UP",
  "PICKED_UP",
  "SENT",
  "SENT_TO_AGENCY",
  "RECEIVED",
  "RECEIVED_IN_AGENCY",
  "DISTRIBUTION",
  "IN_PROGRESS",
  "SCHEDULED",
  "SCHEDULED_TODAY",
  "OUT_OF_AREA",
  "NO_ANSWER",
  "NO_ANSWER_DAY_2",
  "NO_ANSWER_DAY_3",
  "UNREACHABLE",
  "VOICEMAIL",
  "PHONE_NUMBER_ERROR",
  "NO_ADDRESS",
  "NO_ANSWER_TEAM",
  "UNREACHABLE_TEAM",
  "VOICEMAIL_TEAM",
  "CANCELLED_TEAM",
  "POSTPONED_TEAM",
  "CUSTOMER_INTERESTED",
  "NO_ANSWER_WITH_MOVE",
  "NO_ANSWER_WITH_MOVE_DAY_2",
  "NO_ANSWER_WITH_MOVE_DAY_3",
  "POSTPONED",
]

/**
 * Sync statuses for ALL external delivery orders that are still active.
 * This polls delivery company APIs for every non-terminal external order,
 * which is the safety-net when webhooks don't fire.
 *
 * Only fetches orders in WAITING_PICKUP through in-progress statuses —
 * skips NEW_PARCEL (not yet sent) and terminal states (DELIVERED, RETURNED, etc.)
 */
export async function syncAllActiveDeliveryStatuses(): Promise<
  ActionResponse<{
    updated: number
    unchanged: number
    failed: number
    total: number
    results: Array<{
      deliveryOrderId: string
      trackingNumber: string
      success: boolean
      previousStatus?: string
      newStatus?: string
      externalStatus?: string
      error?: string
    }>
  }>
> {
  await requirePermission("delivery:manage")

  // Find all external delivery orders in active statuses
  const activeOrders = await db.deliveryOrder.findMany({
    where: {
      currentInternalStatus: { in: ACTIVE_DELIVERY_STATUSES },
      trackingNumber: { not: null },
    },
    select: { id: true },
  })

  if (activeOrders.length === 0) {
    return {
      success: true,
      data: {
        updated: 0,
        unchanged: 0,
        failed: 0,
        total: 0,
        results: [],
      },
    }
  }

  // Delegate to the existing per-ID sync action
  const result = await syncDeliveryStatusesFromAPI({
    deliveryOrderIds: activeOrders.map((o) => o.id),
  })

  if (!result.success) {
    return result as ActionResponse<never>
  }

  return {
    success: true,
    data: {
      ...result.data!,
      total: activeOrders.length,
    },
  }
}
