"use server"

import { revalidatePath, revalidateTag } from "next/cache"
import {
  updateOrder,
  updateOrders,
} from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/actions"
import { auth } from "@/auth"
import { z } from "zod"

import { requirePermission } from "@/lib/authorize"
import { getEffectiveSellerId } from "@/lib/data-scope"
import { evaluateForceConfirmRisk } from "@/lib/order-risk/engine"
import { db } from "@/lib/prisma"

const updateSellerOrderStatusSchema = z.object({
  id: z.number().int().positive(),
  status: z.enum(["NOT_CONFIRMED", "CONFIRMED"]),
})

const confirmSellerOrdersSchema = z.object({
  ids: z.array(z.number().int().positive()).min(1),
})

function revalidateSellerOrderViews() {
  revalidateTag("orders")
  revalidateTag("pending-orders")
  revalidatePath("/[lang]/dashboards/admin/orders", "layout")
  revalidatePath("/[lang]/dashboards/warehouse/orders", "layout")
  revalidatePath("/[lang]/dashboards/seller/orders", "layout")
}

export async function updateSellerOrderStatusWithRisk(input: unknown) {
  try {
    const parsed = updateSellerOrderStatusSchema.parse(input)

    const session = await auth()
    if (!session?.user?.id) {
      return { data: null, error: "Unauthorized" }
    }
    await requirePermission("orders:update")

    const effectiveSellerId = await getEffectiveSellerId(session.user.id)
    const order = await db.order.findFirst({
      where: {
        id: parsed.id,
        sellerId: effectiveSellerId,
      },
      select: {
        id: true,
        customerId: true,
        status: true,
      },
    })

    if (!order) {
      return { data: null, error: "Order not found" }
    }

    if (parsed.status === "NOT_CONFIRMED") {
      return updateOrder({ id: parsed.id, status: "NOT_CONFIRMED" })
    }

    const risk = await evaluateForceConfirmRisk({
      customerId: order.customerId,
      sellerId: effectiveSellerId,
    })

    if (risk.decision === "FORCE_CONFIRMED") {
      if (order.status !== "FORCE_CONFIRMED") {
        await db.order.update({
          where: { id: order.id },
          data: {
            status: "FORCE_CONFIRMED",
            updatedAt: new Date(),
          },
        })
        revalidateSellerOrderViews()
      }

      return {
        data: {
          status: "FORCE_CONFIRMED" as const,
          riskDecision: risk.decision,
          riskReasons: risk.reasons,
        },
        error: null,
      }
    }

    return updateOrder({ id: parsed.id, status: "CONFIRMED" })
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Failed to update order",
    }
  }
}

export async function confirmSellerOrdersWithRisk(input: unknown) {
  try {
    const parsed = confirmSellerOrdersSchema.parse(input)

    const session = await auth()
    if (!session?.user?.id) {
      return { data: null, error: "Unauthorized" }
    }
    await requirePermission("orders:update")

    const effectiveSellerId = await getEffectiveSellerId(session.user.id)

    const orders = await db.order.findMany({
      where: {
        id: { in: parsed.ids },
        sellerId: effectiveSellerId,
      },
      select: {
        id: true,
        customerId: true,
        status: true,
      },
    })

    if (orders.length !== parsed.ids.length) {
      return {
        data: null,
        error: "Some selected orders are not accessible",
      }
    }

    const pendingOrders = orders.filter(
      (order) =>
        order.status === "NOT_CONFIRMED" || order.status === "FORCE_CONFIRMED"
    )

    if (pendingOrders.length === 0) {
      return {
        data: {
          confirmedCount: 0,
          forceConfirmedCount: 0,
        },
        error: null,
      }
    }

    const riskResults = await Promise.all(
      pendingOrders.map(async (order) => {
        const risk = await evaluateForceConfirmRisk({
          customerId: order.customerId,
          sellerId: effectiveSellerId,
        })

        return {
          orderId: order.id,
          riskDecision: risk.decision,
        }
      })
    )

    const forceConfirmedIds = riskResults
      .filter((result) => result.riskDecision === "FORCE_CONFIRMED")
      .map((result) => result.orderId)

    const confirmedIds = riskResults
      .filter((result) => result.riskDecision === "NORMAL")
      .map((result) => result.orderId)

    if (forceConfirmedIds.length > 0) {
      await db.order.updateMany({
        where: { id: { in: forceConfirmedIds } },
        data: {
          status: "FORCE_CONFIRMED",
          updatedAt: new Date(),
        },
      })
      revalidateSellerOrderViews()
    }

    if (confirmedIds.length > 0) {
      const result = await updateOrders({
        ids: confirmedIds,
        status: "CONFIRMED",
      })
      if (result.error) {
        return { data: null, error: result.error }
      }
    }

    return {
      data: {
        confirmedCount: confirmedIds.length,
        forceConfirmedCount: forceConfirmedIds.length,
      },
      error: null,
    }
  } catch (error) {
    return {
      data: null,
      error:
        error instanceof Error
          ? error.message
          : "Failed to confirm selected orders",
    }
  }
}
