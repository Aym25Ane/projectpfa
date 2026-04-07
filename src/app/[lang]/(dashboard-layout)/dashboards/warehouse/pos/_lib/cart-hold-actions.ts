"use server"

import { revalidateTag } from "next/cache"
import { auth } from "@/auth"

import type { Prisma } from "@prisma/client"
import type {
  POSCartHoldActionResult,
  POSCartHoldListResult,
  POSCartHoldWithItems,
  SaveCartHoldPayload,
} from "../types"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { hasPermission } from "@/lib/rbac"

import {
  aggregateHoldQuantities,
  computeHoldAvailability,
} from "./cart-hold-helpers"

const CART_HOLD_MISSING_TABLE_MESSAGE =
  "POS waiting list requires the latest Prisma migrations. Please apply the schema updates that create POSCartHold tables."

function isMissingCartHoldTables(error: unknown) {
  if (!error || typeof error !== "object") {
    return false
  }

  const code = (error as { code?: string }).code
  if (code !== "P2021") {
    return false
  }

  const tableMeta = (error as { meta?: { table?: string } }).meta?.table
  if (typeof tableMeta === "string" && !tableMeta.includes("POSCartHold")) {
    return false
  }

  cartHoldTablesAvailability = {
    value: false,
    checkedAt: Date.now(),
  }

  return true
}

let cartHoldTablesAvailability: { value: boolean; checkedAt: number } | null =
  null
const CART_HOLD_TABLE_CHECK_INTERVAL = 60_000

async function ensureCartHoldTablesReady(force = false): Promise<boolean> {
  const now = Date.now()
  const cached = cartHoldTablesAvailability
  if (
    !force &&
    cached &&
    now - cached.checkedAt < CART_HOLD_TABLE_CHECK_INTERVAL
  ) {
    return cached.value
  }

  try {
    const result = await db.$queryRaw<{ exists: boolean }[]>`
      SELECT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'POSCartHold'
      ) as "exists"
    `

    const exists = Boolean(result?.[0]?.exists)
    cartHoldTablesAvailability = { value: exists, checkedAt: now }
    return exists
  } catch (error) {
    console.warn("Failed to verify POS cart hold tables", error)
    cartHoldTablesAvailability = { value: false, checkedAt: now }
    return false
  }
}

const DEFAULT_HOLD_MINUTES = 30

async function resolveWarehouseContext() {
  const session = await auth()

  if (!session?.user?.id) {
    throw new Error("Not authenticated")
  }

  const canManagePOS = await hasPermission(
    session.user.id,
    "dashboard:warehouse:access"
  )
  if (!canManagePOS) {
    throw new Error("Insufficient permissions")
  }

  const userWarehouse = await db.user.findUnique({
    where: { id: session.user.id },
    include: { managedWarehouse: true },
  })

  if (!userWarehouse?.managedWarehouse) {
    throw new Error("You are not assigned to manage any warehouse")
  }

  return {
    userId: session.user.id,
    warehouseId: userWarehouse.managedWarehouse.id,
  }
}

async function attachAvailability(
  holds: Prisma.POSCartHoldGetPayload<{ include: { items: true } }>[]
): Promise<POSCartHoldWithItems[]> {
  if (!holds.length) {
    return []
  }

  const stockIds = Array.from(
    new Set(
      holds.flatMap((hold) => hold.items.map((item) => item.warehouseStockId))
    )
  )

  const stocks = stockIds.length
    ? await db.warehouseStock.findMany({
        where: { id: { in: stockIds } },
        select: {
          id: true,
          quantity: true,
          reservedQuantity: true,
        },
      })
    : []

  const stockMap = new Map(stocks.map((stock) => [stock.id, stock]))

  return holds.map((hold) => ({
    ...hold,
    items: hold.items.map((item) => {
      const stock = stockMap.get(item.warehouseStockId)
      const available = stock
        ? computeHoldAvailability({
            stockQuantity: stock.quantity,
            stockReserved: stock.reservedQuantity,
            holdQuantity: item.quantity,
          })
        : item.quantity

      return {
        ...item,
        availableQuantity: available,
      }
    }),
  }))
}

async function markExpiredHolds(warehouseId: number) {
  if (!(await ensureCartHoldTablesReady())) {
    return
  }

  try {
    await db.$transaction(async (tx) => {
      const now = new Date()
      const expired = await tx.pOSCartHold.findMany({
        where: {
          warehouseId,
          status: "ACTIVE",
          expiresAt: {
            not: null,
            lte: now,
          },
        },
        include: { items: true },
      })

      if (!expired.length) {
        return
      }

      await Promise.all(
        expired.map(async (hold) => {
          await releaseHoldInventory(tx, hold)
          await tx.pOSCartHold.update({
            where: { id: hold.id },
            data: {
              status: "EXPIRED",
              updatedAt: now,
            },
          })
        })
      )
    })
  } catch (error) {
    if (!isMissingCartHoldTables(error)) {
      throw error
    }
  }
}

async function releaseHoldInventory(
  tx: Prisma.TransactionClient,
  hold: Prisma.POSCartHoldGetPayload<{ include: { items: true } }>
) {
  if (!hold.items.length) {
    return
  }

  const reductions = aggregateHoldQuantities(hold.items)
  const stocks = await tx.warehouseStock.findMany({
    where: { id: { in: Array.from(reductions.keys()) } },
    select: { id: true, reservedQuantity: true },
  })

  const stockMap = new Map(
    stocks.map((stock) => [stock.id, stock.reservedQuantity])
  )

  for (const [stockId, quantity] of reductions) {
    const reserved = stockMap.get(stockId) ?? 0

    if (reserved < quantity) {
      throw new Error("Reserved quantity mismatch while releasing hold stock")
    }

    await tx.warehouseStock.update({
      where: { id: stockId },
      data: {
        reservedQuantity: {
          decrement: quantity,
        },
      },
    })
  }
}

export async function listPOSCartHolds(): Promise<POSCartHoldListResult> {
  await requirePermission("pos:access")

  try {
    const { warehouseId } = await resolveWarehouseContext()

    const hasTables = await ensureCartHoldTablesReady()
    if (!hasTables) {
      console.warn(
        "Skipping waiting list fetch because POSCartHold tables are missing"
      )
      return {
        success: true,
        data: [],
      }
    }

    await markExpiredHolds(warehouseId)

    const holds = await db.pOSCartHold.findMany({
      where: {
        warehouseId,
        status: {
          in: ["ACTIVE"] as const,
        },
      },
      include: { items: true },
      orderBy: { createdAt: "asc" },
    })

    const data = await attachAvailability(holds)

    return {
      success: true,
      data,
    }
  } catch (error) {
    if (isMissingCartHoldTables(error)) {
      console.warn(
        "POS cart hold tables missing. Returning empty waiting list."
      )
      return {
        success: true,
        data: [],
      }
    }

    console.error("listPOSCartHolds error", error)
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to load waiting list",
    }
  }
}

export async function savePOSCartHold(
  payload: SaveCartHoldPayload
): Promise<POSCartHoldActionResult> {
  await requirePermission("pos:access")

  try {
    const { userId, warehouseId } = await resolveWarehouseContext()

    if (!(await ensureCartHoldTablesReady())) {
      return {
        success: false,
        error: CART_HOLD_MISSING_TABLE_MESSAGE,
      }
    }

    if (!payload.items?.length) {
      return {
        success: false,
        error: "Add at least one item before creating a hold",
      }
    }

    const expiresAt = new Date(
      Date.now() + (payload.expiresInMinutes ?? DEFAULT_HOLD_MINUTES) * 60_000
    )

    const sanitizedPhone = payload.customerPhone?.trim() || null
    const sanitizedName = payload.customerName?.trim() || null
    const sanitizedNotes = payload.notes?.trim() || null

    const latestHold = await db.$transaction(async (tx) => {
      const existingHold = payload.holdId
        ? await tx.pOSCartHold.findUnique({
            where: { id: payload.holdId },
            include: { items: true },
          })
        : null

      if (
        payload.holdId &&
        (!existingHold || existingHold.warehouseId !== warehouseId)
      ) {
        throw new Error("Hold not found")
      }

      if (existingHold && existingHold.status !== "ACTIVE") {
        throw new Error("Only active holds can be updated")
      }

      const stockIds = Array.from(
        new Set([
          ...payload.items.map((item) => item.warehouseStockId),
          ...(existingHold?.items.map((item) => item.warehouseStockId) ?? []),
        ])
      )

      const stocks = await tx.warehouseStock.findMany({
        where: { id: { in: stockIds } },
        select: {
          id: true,
          warehouseId: true,
          quantity: true,
          reservedQuantity: true,
        },
      })

      const stockMap = new Map(stocks.map((stock) => [stock.id, stock]))
      const previousTotals = aggregateHoldQuantities(existingHold?.items ?? [])
      const requestedTotals = aggregateHoldQuantities(payload.items)

      for (const [stockId, requestedQuantity] of requestedTotals) {
        const stock = stockMap.get(stockId)

        if (!stock || stock.warehouseId !== warehouseId) {
          throw new Error(
            "One of the selected items is not available in this warehouse"
          )
        }

        const previousQuantity = previousTotals.get(stockId) ?? 0
        const available =
          stock.quantity - stock.reservedQuantity + previousQuantity

        if (requestedQuantity > available) {
          throw new Error(
            "Not enough stock to reserve the requested quantity. Please refresh and try again."
          )
        }
      }

      let targetHoldId = existingHold?.id

      if (!existingHold) {
        const created = await tx.pOSCartHold.create({
          data: {
            holdNumber: `HOLD-${warehouseId}-${Date.now()}`,
            warehouseId,
            cashierId: userId,
            customerName: sanitizedName,
            customerPhone: sanitizedPhone,
            notes: sanitizedNotes,
            status: "ACTIVE",
            expiresAt,
          },
        })

        targetHoldId = created.id
      } else {
        await tx.pOSCartHold.update({
          where: { id: existingHold.id },
          data: {
            customerName: sanitizedName,
            customerPhone: sanitizedPhone,
            notes: sanitizedNotes,
            expiresAt,
          },
        })

        await tx.pOSCartHoldItem.deleteMany({
          where: { holdId: existingHold.id },
        })
      }

      if (!targetHoldId) {
        throw new Error("Unable to create hold")
      }

      await tx.pOSCartHoldItem.createMany({
        data: payload.items.map((item) => ({
          holdId: targetHoldId!,
          productId: item.productId,
          productVariantAssignmentId: item.productVariantAssignmentId,
          warehouseStockId: item.warehouseStockId,
          productName: item.productName,
          variantName: item.variantName,
          sku: item.sku,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          customerPrice: item.customerPrice,
          bulkPrice: item.bulkPrice,
          imageUrl: item.imageUrl,
        })),
      })

      const allStockIds = Array.from(
        new Set([...previousTotals.keys(), ...requestedTotals.keys()])
      )

      await Promise.all(
        allStockIds.map(async (stockId) => {
          const previous = previousTotals.get(stockId) ?? 0
          const next = requestedTotals.get(stockId) ?? 0
          const delta = next - previous

          if (delta === 0) {
            return
          }

          await tx.warehouseStock.update({
            where: { id: stockId },
            data: {
              reservedQuantity:
                delta > 0
                  ? {
                      increment: delta,
                    }
                  : {
                      decrement: Math.abs(delta),
                    },
            },
          })
        })
      )

      return tx.pOSCartHold.findUnique({
        where: { id: targetHoldId },
        include: { items: true },
      })
    })

    if (!latestHold) {
      throw new Error("Failed to persist hold")
    }

    const [holdWithAvailability] = await attachAvailability([latestHold])

    revalidateTag("warehouse-stock")
    revalidateTag("pos-cart-holds")

    return {
      success: true,
      data: holdWithAvailability,
    }
  } catch (error) {
    if (isMissingCartHoldTables(error)) {
      return {
        success: false,
        error: CART_HOLD_MISSING_TABLE_MESSAGE,
      }
    }

    console.error("savePOSCartHold error", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to save hold",
    }
  }
}

export async function cancelPOSCartHold(
  holdId: string
): Promise<POSCartHoldActionResult> {
  await requirePermission("pos:access")

  try {
    const { warehouseId } = await resolveWarehouseContext()

    if (!(await ensureCartHoldTablesReady())) {
      return {
        success: false,
        error: CART_HOLD_MISSING_TABLE_MESSAGE,
      }
    }

    const cancelledHold = await db.$transaction(async (tx) => {
      const hold = await tx.pOSCartHold.findUnique({
        where: { id: holdId },
        include: { items: true },
      })

      if (!hold || hold.warehouseId !== warehouseId) {
        throw new Error("Hold not found")
      }

      if (hold.status !== "ACTIVE") {
        throw new Error("This hold is no longer active")
      }

      await releaseHoldInventory(tx, hold)

      return tx.pOSCartHold.update({
        where: { id: holdId },
        data: {
          status: "CANCELLED",
          updatedAt: new Date(),
        },
        include: { items: true },
      })
    })

    const [holdWithAvailability] = await attachAvailability([cancelledHold])

    revalidateTag("warehouse-stock")
    revalidateTag("pos-cart-holds")

    return {
      success: true,
      data: holdWithAvailability,
    }
  } catch (error) {
    if (isMissingCartHoldTables(error)) {
      return {
        success: false,
        error: CART_HOLD_MISSING_TABLE_MESSAGE,
      }
    }

    console.error("cancelPOSCartHold error", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to cancel hold",
    }
  }
}
