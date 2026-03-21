/**
 * Delivery Webhook Service
 *
 * Handles webhook signature validation, payload parsing, and status synchronization
 * for all delivery company integrations.
 */

import crypto from "crypto"

import type {
  DeliveryStatusSource,
  InternalDeliveryStatus,
  Prisma,
} from "@prisma/client"
import type {
  DeliveryStatusUpdate,
  GenericWebhookPayload,
  GlogWebhookPayload,
  OzoneWebhookPayload,
  WebhookConfig,
  WebhookProcessingResult,
} from "./types"
import { getWebhookConfig } from "./types"

import { GLOG_STATUSES, resolveGlogStatus } from "@/constants/delivery-status"
import { createOrderBenefit, voidOrderBenefit } from "@/lib/benefits/service"
import { restoreStockForReturnedOrder } from "@/lib/orders/restore-stock"
import { db } from "@/lib/prisma"

// ============================================================================
// Signature Validation
// ============================================================================

/**
 * Verify webhook signature from delivery company
 */
export function verifyWebhookSignature(
  payload: string,
  signature: string,
  secret: string,
  config: WebhookConfig
): boolean {
  if (!signature || !secret) {
    console.warn(
      `[Webhook] Missing signature or secret for ${config.companyCode}`
    )
    return false
  }

  const algorithm = config.signatureAlgorithm ?? "sha256"
  const encoding = config.signatureEncoding ?? "hex"

  const expectedSignature = crypto
    .createHmac(algorithm, secret)
    .update(payload)
    .digest(encoding as crypto.BinaryToTextEncoding)

  // Use timing-safe comparison to prevent timing attacks
  try {
    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    )
  } catch {
    // Buffers may be different lengths
    return false
  }
}

/**
 * Extract signature from request headers
 */
export function extractSignature(
  headers: Headers,
  config: WebhookConfig
): string | null {
  const headerName = config.signatureHeader ?? "X-Webhook-Signature"

  // Try exact match first
  let signature = headers.get(headerName)
  if (signature) return signature

  // Try lowercase
  signature = headers.get(headerName.toLowerCase())
  if (signature) return signature

  // Try common variations
  const variations = [
    "x-signature",
    "x-hub-signature",
    "x-hook-signature",
    "webhook-signature",
  ]

  for (const variant of variations) {
    signature = headers.get(variant)
    if (signature) return signature
  }

  return null
}

// ============================================================================
// Payload Parsing
// ============================================================================

/**
 * Parse webhook payload based on company configuration
 */
export function parseWebhookPayload(
  payload: unknown,
  companyCode: string
): DeliveryStatusUpdate | null {
  const config = getWebhookConfig(companyCode)

  try {
    // Company-specific parsing
    switch (companyCode.toUpperCase()) {
      case "OZN":
      case "OZONE":
        return parseOzonePayload(payload as OzoneWebhookPayload)
      case "GLOG":
        return parseGlogPayload(payload as GlogWebhookPayload)
      default:
        return parseGenericPayload(payload as GenericWebhookPayload, config)
    }
  } catch (error) {
    console.error(
      `[Webhook] Failed to parse payload for ${companyCode}:`,
      error
    )
    return null
  }
}

/**
 * Parse Ozone Express webhook payload
 * Format: { orderId, orderStatus, situation, note }
 */
function parseOzonePayload(payload: OzoneWebhookPayload): DeliveryStatusUpdate {
  return {
    trackingNumber: payload.orderId, // Code de suivi
    externalOrderId: payload.orderId,
    externalStatusCode: payload.orderStatus, // Code Du Statut actuel
    statusDescription: payload.situation, // Situation can provide additional context
    timestamp: new Date(),
    notes: payload.note, // Commentaire from delivery agent
    rawPayload: payload as unknown as Record<string, unknown>,
  }
}

/**
 * Parse G-LOG webhook payload
 * Format: { reference, status, reporter, comment }
 * - reference: tracking number / code_suivi
 * - status: French status name (e.g., "LIVRÉ", "Nouvelle")
 * - reporter: date string in d-m-Y format (e.g., "22-01-2025")
 * - comment: optional comment
 */
function parseGlogPayload(payload: GlogWebhookPayload): DeliveryStatusUpdate {
  // Parse the G-LOG date format (d-m-Y → DD-MM-YYYY)
  let timestamp = new Date()
  if (payload.reporter) {
    const parts = payload.reporter.split("-")
    if (parts.length === 3) {
      // d-m-Y format → YYYY-MM-DD
      const [day, month, year] = parts
      const parsedDate = new Date(`${year}-${month}-${day}`)
      if (!isNaN(parsedDate.getTime())) {
        timestamp = parsedDate
      }
    }
  }

  return {
    trackingNumber: payload.reference,
    externalOrderId: payload.reference,
    externalStatusCode: payload.status, // French status name (used as code)
    statusDescription: payload.status,
    timestamp,
    notes: payload.comment || undefined,
    rawPayload: payload as unknown as Record<string, unknown>,
  }
}

/**
 * Parse generic webhook payload using field mappings
 */
function parseGenericPayload(
  payload: GenericWebhookPayload,
  config: WebhookConfig
): DeliveryStatusUpdate {
  const mappings = config.fieldMappings ?? {}

  const getValue = (paths: string | string[] | undefined): unknown => {
    if (!paths) return undefined
    const pathArray = Array.isArray(paths) ? paths : [paths]

    for (const path of pathArray) {
      const value = getNestedValue(payload, path)
      if (value !== undefined) return value
    }
    return undefined
  }

  // Determine timestamp
  const timestampValue = getValue(mappings.timestamp)
  let timestamp = new Date()
  if (timestampValue) {
    if (typeof timestampValue === "string") {
      timestamp = new Date(timestampValue)
    } else if (typeof timestampValue === "number") {
      // Unix timestamp (might be seconds or milliseconds)
      timestamp = new Date(
        timestampValue > 10000000000 ? timestampValue : timestampValue * 1000
      )
    }
  }

  return {
    trackingNumber: getValue(mappings.trackingNumber) as string | undefined,
    externalOrderId: getValue(mappings.externalOrderId) as string | undefined,
    externalStatusCode: getValue(mappings.statusCode) as string,
    timestamp,
    location: getValue(mappings.location) as string | undefined,
    rawPayload: payload,
  }
}

/**
 * Get nested value from object using dot notation path
 */
function getNestedValue(obj: Record<string, unknown>, path: string): unknown {
  const parts = path.split(".")
  let current: unknown = obj

  for (const part of parts) {
    if (current === null || current === undefined) return undefined
    if (typeof current !== "object") return undefined
    current = (current as Record<string, unknown>)[part]
  }

  return current
}

// ============================================================================
// Status Synchronization
// ============================================================================

/**
 * Process a webhook status update
 */
export async function processWebhookStatusUpdate(
  companyId: number,
  statusUpdate: DeliveryStatusUpdate
): Promise<WebhookProcessingResult> {
  try {
    // 1. Find the delivery order by tracking number or external ID
    const deliveryOrder = await findDeliveryOrder(
      companyId,
      statusUpdate.trackingNumber,
      statusUpdate.externalOrderId
    )

    if (!deliveryOrder) {
      return {
        success: false,
        error: "Delivery order not found",
        errorCode: "ORDER_NOT_FOUND",
      }
    }

    // 2. Find the external status in our database
    let externalStatus = await db.deliveryCompanyStatus.findFirst({
      where: {
        companyId,
        code: statusUpdate.externalStatusCode,
        isActive: true,
      },
      include: {
        statusMapping: true,
      },
    })

    // FALLBACK: If not found, check if this is a G-LOG company and try
    // accent-insensitive matching against the hardcoded mapping, then auto-seed
    if (!externalStatus) {
      const company = await db.deliveryCompany.findUnique({
        where: { id: companyId },
        select: { code: true },
      })

      if (company?.code?.toUpperCase() === "GLOG") {
        const resolvedInternal = resolveGlogStatus(
          statusUpdate.externalStatusCode
        )

        if (resolvedInternal) {
          const seedData = GLOG_STATUSES.find(
            (s) => s.code === statusUpdate.externalStatusCode
          )

          const created = await db.deliveryCompanyStatus.create({
            data: {
              companyId,
              code: statusUpdate.externalStatusCode,
              name: seedData?.name ?? statusUpdate.externalStatusCode,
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
            `[Webhook] Auto-seeded G-LOG status "${statusUpdate.externalStatusCode}" → ${resolvedInternal}`
          )
        }
      }
    }

    if (!externalStatus) {
      // Log unmapped status for admin review
      console.warn(
        `[Webhook] Unknown status code "${statusUpdate.externalStatusCode}" for company ${companyId}`
      )
      return {
        success: false,
        error: `Unknown status code: ${statusUpdate.externalStatusCode}`,
        errorCode: "STATUS_NOT_FOUND",
      }
    }

    // 3. Get the internal status mapping
    if (!externalStatus.statusMapping) {
      console.warn(
        `[Webhook] No mapping for status "${statusUpdate.externalStatusCode}" (id: ${externalStatus.id})`
      )
      return {
        success: false,
        error: `No mapping configured for status: ${statusUpdate.externalStatusCode}`,
        errorCode: "MAPPING_NOT_FOUND",
      }
    }

    const newInternalStatus = externalStatus.statusMapping.internalStatus

    // 4. Check if status has actually changed
    if (deliveryOrder.currentInternalStatus === newInternalStatus) {
      return {
        success: true,
        deliveryOrderId: deliveryOrder.id,
        previousStatus: deliveryOrder.currentInternalStatus,
        newStatus: newInternalStatus,
        error: "Status unchanged (duplicate update)",
        errorCode: "DUPLICATE_UPDATE",
      }
    }

    // 5. Update delivery order and create history
    const previousStatus = deliveryOrder.currentInternalStatus

    await db.$transaction(async (tx) => {
      // Build update data
      const updateData: Record<string, unknown> = {
        currentInternalStatus: newInternalStatus,
        currentExternalStatusId: externalStatus.id,
      }

      // Set timestamps based on status
      if (newInternalStatus === "PICKED_UP") {
        updateData.pickedUpAt = statusUpdate.timestamp
      } else if (newInternalStatus === "DELIVERED") {
        updateData.deliveredAt = statusUpdate.timestamp
        updateData.actualDeliveryDate = statusUpdate.timestamp
      } else if (
        ["RETURNED", "REFUSED", "CANCELLED", "DAMAGED"].includes(
          newInternalStatus
        )
      ) {
        updateData.returnedAt = statusUpdate.timestamp
      }

      // Update delivery order
      await tx.deliveryOrder.update({
        where: { id: deliveryOrder.id },
        data: updateData,
      })

      // Create status history entry
      await tx.deliveryStatusHistory.create({
        data: {
          deliveryOrderId: deliveryOrder.id,
          previousInternalStatus: previousStatus,
          newInternalStatus,
          externalStatusId: externalStatus.id,
          source: "WEBHOOK" as DeliveryStatusSource,
          rawPayload: statusUpdate.rawPayload as
            | Prisma.InputJsonValue
            | undefined,
          location: statusUpdate.location,
          latitude: statusUpdate.latitude,
          longitude: statusUpdate.longitude,
          notes: statusUpdate.notes,
        },
      })

      // Update parent order status for terminal statuses
      await updateParentOrderStatus(
        tx,
        deliveryOrder.orderId,
        newInternalStatus
      )
    })

    return {
      success: true,
      deliveryOrderId: deliveryOrder.id,
      previousStatus,
      newStatus: newInternalStatus,
    }
  } catch (error) {
    console.error("[Webhook] Error processing status update:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Processing error",
      errorCode: "PROCESSING_ERROR",
    }
  }
}

/**
 * Find delivery order by tracking number or external order ID
 */
async function findDeliveryOrder(
  companyId: number,
  trackingNumber?: string,
  externalOrderId?: string
) {
  // Try tracking number first (most common)
  if (trackingNumber) {
    const order = await db.deliveryOrder.findFirst({
      where: {
        companyId,
        trackingNumber,
      },
    })
    if (order) return order
  }

  // Try external order ID
  if (externalOrderId) {
    const order = await db.deliveryOrder.findFirst({
      where: {
        companyId,
        externalOrderId,
      },
    })
    if (order) return order

    // Also try to match against our order number (some companies use this as reference)
    const orderByNumber = await db.deliveryOrder.findFirst({
      where: {
        companyId,
        order: {
          orderNumber: externalOrderId,
        },
      },
    })
    if (orderByNumber) return orderByNumber
  }

  return null
}

/**
 * Update parent order status based on delivery status
 */
async function updateParentOrderStatus(
  tx: Prisma.TransactionClient,
  orderId: number,
  deliveryStatus: InternalDeliveryStatus
) {
  // Define which delivery statuses should update the parent order
  const successStatuses: InternalDeliveryStatus[] = ["DELIVERED"]
  const returnStatuses: InternalDeliveryStatus[] = [
    "RETURNED",
    "REFUSED",
    "CANCELLED",
    "DAMAGED",
    "BAM_SEIZED",
  ]

  if (successStatuses.includes(deliveryStatus)) {
    await tx.order.update({
      where: { id: orderId },
      data: { status: "COMPLETED" },
    })

    // Create benefit record for successful delivery
    await createOrderBenefit(orderId, tx)
  } else if (returnStatuses.includes(deliveryStatus)) {
    // Restore stock to warehouse before marking as RETURNED
    await restoreStockForReturnedOrder(
      orderId,
      tx,
      `Order ${deliveryStatus.toLowerCase().replace("_", " ")}`
    )

    await tx.order.update({
      where: { id: orderId },
      data: { status: "RETURNED" },
    })

    // Void any existing benefit (if order was previously completed)
    await voidOrderBenefit(
      orderId,
      `Order ${deliveryStatus.toLowerCase().replace("_", " ")}`,
      tx
    )

    // Seller is liable for return fee when a force-confirmed order hits a
    // policy-configured chargeable return status.
    await applyForceConfirmedReturnLiability(tx, orderId, deliveryStatus)
  }
  // For non-terminal statuses, keep order in IN_DELIVERY status
}

async function applyForceConfirmedReturnLiability(
  tx: Prisma.TransactionClient,
  orderId: number,
  deliveryStatus: InternalDeliveryStatus
) {
  const latestForceConfirmAssessment = await tx.orderRiskAssessment.findFirst({
    where: {
      orderId,
      decision: "FORCE_CONFIRMED",
    },
    select: {
      id: true,
      policyId: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  })

  if (!latestForceConfirmAssessment) {
    return
  }

  if (latestForceConfirmAssessment.policyId) {
    const policy = await (tx as any).forceConfirmPolicy.findUnique({
      where: { id: latestForceConfirmAssessment.policyId },
      select: {
        rules: {
          where: {
            enabled: true,
            ruleType: "RETURNED_ORDERS",
          },
        },
      },
    })

    const hasChargeableReturnedStatus =
      policy?.rules.some((rule: any) =>
        (rule.returnedStatuses ?? []).includes(deliveryStatus)
      ) ?? false

    if (!hasChargeableReturnedStatus) {
      return
    }
  }

  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: {
      sellerId: true,
      deliveryFee: {
        select: {
          returnFee: true,
        },
      },
    },
  })

  if (!order) {
    return
  }

  const liabilityAmount = order.deliveryFee.returnFee
  if (!(liabilityAmount > 0)) {
    return
  }

  await tx.sellerLiabilityCharge.upsert({
    where: {
      idempotencyKey: `force-confirm-return:${orderId}`,
    },
    update: {},
    create: {
      orderId,
      sellerId: order.sellerId,
      amount: liabilityAmount,
      reason: `Force-confirmed order return liability (${deliveryStatus})`,
      idempotencyKey: `force-confirm-return:${orderId}`,
    },
  })
}

// ============================================================================
// Webhook Logging
// ============================================================================

/**
 * Log incoming webhook for audit/debugging
 */
export async function logWebhook(input: {
  companyId: number
  endpoint: string
  method: string
  headers: Record<string, string>
  payload: unknown
}): Promise<string> {
  const log = await db.deliveryWebhookLog.create({
    data: {
      companyId: input.companyId,
      endpoint: input.endpoint,
      method: input.method,
      headers: input.headers,
      payload: input.payload as object,
      processed: false,
    },
  })

  return log.id
}

/**
 * Mark webhook as processed
 */
export async function markWebhookProcessed(
  logId: string,
  result: WebhookProcessingResult
) {
  await db.deliveryWebhookLog.update({
    where: { id: logId },
    data: {
      processed: result.success || result.errorCode === "DUPLICATE_UPDATE",
      processedAt: new Date(),
      orderId: result.deliveryOrderId
        ? await getOrderIdFromDeliveryOrder(result.deliveryOrderId)
        : null,
      errorMessage: result.error,
    },
  })
}

/**
 * Get order ID from delivery order ID
 */
async function getOrderIdFromDeliveryOrder(
  deliveryOrderId: string
): Promise<number | null> {
  const deliveryOrder = await db.deliveryOrder.findUnique({
    where: { id: deliveryOrderId },
    select: { orderId: true },
  })
  return deliveryOrder?.orderId ?? null
}

// ============================================================================
// Batch Processing (for retry/recovery)
// ============================================================================

/**
 * Get unprocessed webhooks for retry
 */
export async function getUnprocessedWebhooks(
  companyId?: number,
  limit = 100
): Promise<
  {
    id: string
    companyId: number
    payload: unknown
  }[]
> {
  return db.deliveryWebhookLog.findMany({
    where: {
      processed: false,
      companyId: companyId,
      // Only get webhooks from last 24 hours
      createdAt: {
        gte: new Date(Date.now() - 24 * 60 * 60 * 1000),
      },
    },
    select: {
      id: true,
      companyId: true,
      payload: true,
    },
    orderBy: { createdAt: "asc" },
    take: limit,
  })
}

/**
 * Retry processing a failed webhook
 */
export async function retryWebhook(
  webhookLogId: string
): Promise<WebhookProcessingResult> {
  const log = await db.deliveryWebhookLog.findUnique({
    where: { id: webhookLogId },
    include: {
      company: {
        select: { code: true },
      },
    },
  })

  if (!log) {
    return {
      success: false,
      error: "Webhook log not found",
      errorCode: "PROCESSING_ERROR",
    }
  }

  // Parse the stored payload
  const statusUpdate = parseWebhookPayload(log.payload, log.company.code)

  if (!statusUpdate) {
    return {
      success: false,
      error: "Failed to parse stored payload",
      errorCode: "INVALID_PAYLOAD",
    }
  }

  // Process the update
  const result = await processWebhookStatusUpdate(log.companyId, statusUpdate)

  // Update the log
  await markWebhookProcessed(webhookLogId, result)

  return result
}
