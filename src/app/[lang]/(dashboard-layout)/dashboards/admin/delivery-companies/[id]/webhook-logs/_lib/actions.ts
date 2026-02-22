"use server"

import { revalidatePath } from "next/cache"

import { requirePermission } from "@/lib/authorize"
import { retryWebhook } from "@/lib/delivery-webhook"
import { db } from "@/lib/prisma"

type ActionResponse<T = unknown> = {
  success: boolean
  data?: T
  error?: string
}

/**
 * Retry processing a failed webhook
 */
export async function retryWebhookAction(
  logId: string
): Promise<ActionResponse> {
  await requirePermission("delivery-companies:manage")

  try {
    const result = await retryWebhook(logId)

    revalidatePath("/dashboards/admin/delivery-companies")
    revalidatePath("/dashboards/admin/delivery")

    if (result.success) {
      return {
        success: true,
        data: {
          deliveryOrderId: result.deliveryOrderId,
          newStatus: result.newStatus,
        },
      }
    }

    return {
      success: false,
      error: result.error ?? "Retry failed",
    }
  } catch (error) {
    console.error("Error retrying webhook:", error)
    return {
      success: false,
      error: "Failed to retry webhook",
    }
  }
}

/**
 * Retry all failed webhooks for a company (batch operation)
 */
export async function retryAllFailedWebhooks(
  companyId: number
): Promise<ActionResponse<{ succeeded: number; failed: number }>> {
  await requirePermission("delivery-companies:manage")

  try {
    const failedLogs = await db.deliveryWebhookLog.findMany({
      where: {
        companyId,
        processed: false,
        createdAt: {
          gte: new Date(Date.now() - 24 * 60 * 60 * 1000), // Last 24h
        },
      },
      select: { id: true },
      take: 100, // Limit batch size
    })

    let succeeded = 0
    let failed = 0

    for (const log of failedLogs) {
      const result = await retryWebhook(log.id)
      if (result.success || result.errorCode === "DUPLICATE_UPDATE") {
        succeeded++
      } else {
        failed++
      }
    }

    revalidatePath("/dashboards/admin/delivery-companies")
    revalidatePath("/dashboards/admin/delivery")

    return {
      success: true,
      data: { succeeded, failed },
    }
  } catch (error) {
    console.error("Error retrying webhooks:", error)
    return {
      success: false,
      error: "Failed to retry webhooks",
    }
  }
}

/**
 * Delete old webhook logs (cleanup)
 */
export async function cleanupOldWebhookLogs(
  companyId: number,
  olderThanDays: number = 30
): Promise<ActionResponse<{ deleted: number }>> {
  await requirePermission("delivery-companies:manage")

  try {
    const cutoffDate = new Date(
      Date.now() - olderThanDays * 24 * 60 * 60 * 1000
    )

    const result = await db.deliveryWebhookLog.deleteMany({
      where: {
        companyId,
        createdAt: { lt: cutoffDate },
        processed: true, // Only delete processed logs
      },
    })

    revalidatePath("/dashboards/admin/delivery-companies")

    return {
      success: true,
      data: { deleted: result.count },
    }
  } catch (error) {
    console.error("Error cleaning up webhook logs:", error)
    return {
      success: false,
      error: "Failed to cleanup webhook logs",
    }
  }
}
