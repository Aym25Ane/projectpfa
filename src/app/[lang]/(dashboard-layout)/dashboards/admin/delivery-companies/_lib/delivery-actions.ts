"use server"

import { revalidatePath, revalidateTag } from "next/cache"
import { DeliveryStatusSource, InternalDeliveryStatus } from "@prisma/client"

import type { OzoneCredentials } from "@/lib/ozone-api"

import { requirePermission } from "@/lib/authorize"
import { createOrderBenefit, voidOrderBenefit } from "@/lib/benefits/service"
import {
  addParcelsToDeliveryNote,
  createDeliveryNote,
  createParcel,
  extractOzoneCityIdFromReference,
  getDeliveryNotePdfUrls,
  getParcelInfo,
  parseOzoneCredentials,
  saveDeliveryNote,
} from "@/lib/ozone-api"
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
        deliveryFee: true,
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
          externalCityId: string
        }>
        credentials: OzoneCredentials | null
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

      // 6. Check if delivery fee exists and has city ID
      if (!order.deliveryFee) {
        errors.push(
          `Order ${order.orderNumber}: No delivery fee information found`
        )
        continue
      }

      // Get external city ID (from field or extract from reference)
      const externalCityId =
        order.deliveryFee.externalCityId ||
        extractOzoneCityIdFromReference(order.deliveryFee.reference)

      if (!externalCityId) {
        errors.push(
          `Order ${order.orderNumber}: Delivery fee "${order.deliveryFee.city}" has no external city ID mapped. Please update delivery fee configuration or re-import cities.`
        )
        continue
      }

      // Group by company
      if (!ordersByCompany.has(company.id)) {
        const credentials = parseOzoneCredentials(company.apiKeyEncrypted)
        ordersByCompany.set(company.id, {
          company,
          warehouse,
          orders: [],
          credentials,
        })
      }
      ordersByCompany.get(company.id)!.orders.push({ order, externalCityId })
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

      // Process each order

      for (const { order, externalCityId } of group.orders) {
        try {
          // First, check if this order already exists in Ozone (by our order number)
          // This handles the case where a previous attempt created the parcel but our DB update failed
          let ozoneTracking: string | null = null
          let parcelExistedInOzone = false

          const existingParcelCheck = await getParcelInfo(
            credentials,
            order.orderNumber
          )
          if (
            existingParcelCheck.success &&
            existingParcelCheck.data?.["TRACKING-NUMBER"]
          ) {
            // Parcel already exists in Ozone - use it instead of creating a new one
            ozoneTracking = existingParcelCheck.data["TRACKING-NUMBER"]
            parcelExistedInOzone = true
            console.log(
              `Order ${order.orderNumber}: Found existing parcel in Ozone with tracking ${ozoneTracking}`
            )
          } else {
            // Prepare product list for Ozone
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
                const variantSku =
                  item.productVariantAssignment?.productVariant?.sku
                const itemDesc = variantSku
                  ? `${productName} (${variantSku})`
                  : productName
                return `${item.quantity}x ${itemDesc}`
              })
              .join(" | ")

            // Combine order notes with product items
            const fullNote = order.notes
              ? `${order.notes} --- Articles: ${productItemsDescription}`
              : `Articles: ${productItemsDescription}`

            // Create parcel in Ozone
            const parcelResult = await createParcel(credentials, {
              trackingNumber: order.orderNumber, // Use our order number
              receiverName: order.customer?.name || "Client",
              phone: order.customer?.phone || "",
              cityId: externalCityId,
              address: order.address,
              // COD amount - just totalPrice since delivery fee is already included in product prices
              price: order.totalPrice,
              note: fullNote,
              nature: `Commande ${order.orderNumber}`,
              stock: 1, // From warehouse stock
              products,
            })

            console.log(
              `Ozone API result for ${order.orderNumber}:`,
              JSON.stringify(parcelResult, null, 2)
            )

            if (!parcelResult.success) {
              errors.push(
                `Order ${order.orderNumber}: Failed to create parcel in Ozone - ${parcelResult.error}`
              )
              continue
            }

            ozoneTracking = parcelResult.data["TRACKING-NUMBER"]
          }

          if (!ozoneTracking) {
            errors.push(
              `Order ${order.orderNumber}: No tracking number received from Ozone`
            )
            continue
          }

          // Create delivery order in database
          await db.$transaction(async (tx) => {
            // Create delivery order with Ozone tracking
            const deliveryOrder = await tx.deliveryOrder.create({
              data: {
                orderId: order.id,
                companyId: company.id,
                warehouseId: group.warehouse.id,
                currentInternalStatus: "NEW_PARCEL",
                trackingNumber: ozoneTracking,
                externalOrderId: ozoneTracking,
                recipientName: order.customer?.name || "Unknown",
                recipientPhone: order.customer?.phone || "",
                recipientAddress: order.address,
                recipientCity: order.deliveryFee!.city,
                // COD is just the order total - delivery fee is already included in product prices
                // We track deliveryFeeAmount separately for seller profit calculation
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
                notes: parcelExistedInOzone
                  ? `Synced from existing Ozone parcel - Tracking: ${ozoneTracking}`
                  : `Created in Ozone Express - Tracking: ${ozoneTracking}`,
                changedById: input.userId,
              },
            })

            // Update order status
            await tx.order.update({
              where: { id: order.id },
              data: { status: "IN_DELIVERY" },
            })
          })

          trackingNumbers.push(ozoneTracking)
          created++
        } catch (orderError) {
          console.error(
            `Error creating delivery order for ${order.orderNumber}:`,
            orderError
          )

          // Provide more detailed error message
          const errorMessage =
            orderError instanceof Error ? orderError.message : "Unknown error"
          errors.push(
            `Order ${order.orderNumber}: Failed to save delivery record to database - ${errorMessage}. The parcel may have been created in Ozone but not synced locally. Please try again.`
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

    // Parse API credentials
    const credentials = parseOzoneCredentials(company.apiKeyEncrypted || "")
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

    // Step 1: Create empty BL
    const blResult = await createDeliveryNote(credentials)
    console.log("[BL] Create BL result:", JSON.stringify(blResult))

    if (!blResult.success) {
      return {
        success: false,
        error: `Failed to create delivery note: ${blResult.error}`,
      }
    }

    const deliveryNoteRef = blResult.data.ref
    console.log("[BL] Created BL with ref:", deliveryNoteRef)

    // Step 2: Add parcels to BL
    const addResult = await addParcelsToDeliveryNote(
      credentials,
      deliveryNoteRef,
      trackingNumbers
    )
    console.log("[BL] Add parcels result:", JSON.stringify(addResult))

    if (!addResult.success) {
      return {
        success: false,
        error: `BL created (${deliveryNoteRef}) but failed to add parcels: ${addResult.error}`,
      }
    }

    // Step 3: Save/finalize BL
    const saveResult = await saveDeliveryNote(credentials, deliveryNoteRef)
    console.log("[BL] Save BL result:", JSON.stringify(saveResult))

    if (!saveResult.success) {
      return {
        success: false,
        error: `BL created but failed to finalize: ${saveResult.error}`,
      }
    }

    // Step 4: Update delivery orders with BL reference and status
    await db.deliveryOrder.updateMany({
      where: {
        id: { in: input.deliveryOrderIds },
      },
      data: {
        deliveryNoteRef,
        currentInternalStatus: "WAITING_PICKUP",
      },
    })

    // Step 5: Create status history entries for each delivery order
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

    // Get PDF URLs
    const pdfUrls = getDeliveryNotePdfUrls(deliveryNoteRef)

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

// ========================= OZONE API CREDENTIALS ACTIONS =========================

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
 * Update delivery company API credentials
 */
export async function updateDeliveryCompanyCredentials(input: {
  companyId: number
  customerId: string
  apiKey: string
}): Promise<ActionResponse> {
  await requirePermission("delivery-companies:manage")

  try {
    // Store as JSON (should be encrypted in production)
    const credentialsJson = JSON.stringify({
      customerId: input.customerId,
      apiKey: input.apiKey,
    })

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
 */
export async function getDeliveryCompanyCredentials(companyId: number): Promise<
  ActionResponse<{
    hasCredentials: boolean
    customerId?: string
    apiKeyMasked?: string
  }>
> {
  await requirePermission("delivery-companies:manage")

  try {
    const company = await db.deliveryCompany.findUnique({
      where: { id: companyId },
      select: {
        apiKeyEncrypted: true,
      },
    })

    if (!company || !company.apiKeyEncrypted) {
      return {
        success: true,
        data: { hasCredentials: false },
      }
    }

    const credentials = parseOzoneCredentials(company.apiKeyEncrypted)

    if (!credentials) {
      return {
        success: true,
        data: { hasCredentials: false },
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
        customerId: credentials.customerId,
        apiKeyMasked: maskedKey,
      },
    }
  } catch (error) {
    console.error("Error getting delivery company credentials:", error)
    return {
      success: false,
      error: "Failed to get credentials",
    }
  }
}
