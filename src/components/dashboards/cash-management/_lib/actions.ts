"use server"

import { revalidateTag } from "next/cache"
import { auth } from "@/auth"

import type { InitialBalanceInput, WithdrawalInput } from "./validations"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

import { initialBalanceSchema, withdrawalSchema } from "./validations"

/**
 * Initialize or update the cash balance for a warehouse
 * This sets the starting point for cash tracking
 * Only admin can do this
 */
export async function initializeCashBalance(
  warehouseId: number,
  data: InitialBalanceInput
) {
  try {
    await requirePermission("pos:access")

    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Not authenticated" }
    }

    // Validate input
    const validatedData = initialBalanceSchema.safeParse(data)
    if (!validatedData.success) {
      return {
        success: false,
        error: validatedData.error.errors[0]?.message || "Invalid data",
      }
    }

    // Upsert the cash balance (create or update)
    const cashBalance = await db.warehouseCashBalance.upsert({
      where: { warehouseId },
      create: {
        warehouseId,
        initialBalance: validatedData.data.initialBalance,
        notes: validatedData.data.notes || null,
        initializedById: session.user.id,
      },
      update: {
        initialBalance: validatedData.data.initialBalance,
        notes: validatedData.data.notes || null,
        // Don't update initializedBy on updates - keep original
      },
      include: {
        initializedBy: {
          select: {
            firstName: true,
            lastName: true,
          },
        },
      },
    })

    revalidateTag("cash-management")
    revalidateTag(`warehouse-${warehouseId}`)

    return { success: true, data: cashBalance }
  } catch (error) {
    console.error("Error initializing cash balance:", error)
    return { success: false, error: "Failed to initialize cash balance" }
  }
}

/**
 * Record a cash withdrawal from a warehouse
 */
export async function recordWithdrawal(
  warehouseId: number,
  data: WithdrawalInput
) {
  try {
    await requirePermission("pos:access")

    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Not authenticated" }
    }

    // Validate input
    const validatedData = withdrawalSchema.safeParse(data)
    if (!validatedData.success) {
      return {
        success: false,
        error: validatedData.error.errors[0]?.message || "Invalid data",
      }
    }

    // Record the withdrawal directly linked to warehouse
    const withdrawal = await db.cashWithdrawal.create({
      data: {
        warehouseId,
        amount: validatedData.data.amount,
        reason: validatedData.data.reason || null,
        withdrawnById: session.user.id,
      },
      include: {
        withdrawnBy: {
          select: {
            firstName: true,
            lastName: true,
          },
        },
      },
    })

    revalidateTag("cash-management")
    revalidateTag(`warehouse-${warehouseId}`)

    return { success: true, data: withdrawal }
  } catch (error) {
    console.error("Error recording withdrawal:", error)
    return { success: false, error: "Failed to record withdrawal" }
  }
}

/**
 * Delete a withdrawal
 */
export async function deleteWithdrawal(withdrawalId: number) {
  try {
    await requirePermission("pos:access")

    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Not authenticated" }
    }

    // Get the withdrawal to find the warehouse
    const withdrawal = await db.cashWithdrawal.findUnique({
      where: { id: withdrawalId },
    })

    if (!withdrawal) {
      return { success: false, error: "Withdrawal not found" }
    }

    await db.cashWithdrawal.delete({
      where: { id: withdrawalId },
    })

    revalidateTag("cash-management")
    revalidateTag(`warehouse-${withdrawal.warehouseId}`)

    return { success: true }
  } catch (error) {
    console.error("Error deleting withdrawal:", error)
    return { success: false, error: "Failed to delete withdrawal" }
  }
}
