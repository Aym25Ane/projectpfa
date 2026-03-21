"use server"

import { revalidatePath, revalidateTag } from "next/cache"
import { auth } from "@/auth"

import type { CancelWithdrawalSchema, CreateWithdrawalSchema } from "./schemas"

import { requirePermission } from "@/lib/authorize"
import { getEffectiveSellerId } from "@/lib/data-scope"
import { getErrorMessage } from "@/lib/handle-error"
import {
  attachPendingLiabilitiesToWithdrawal,
  detachLiabilitiesFromWithdrawal,
  getSellerPendingLiabilitySummary,
} from "@/lib/liability/service"
import { db } from "@/lib/prisma"

import { cancelWithdrawalSchema, createWithdrawalSchema } from "./schemas"

// ============================================================================
// Seller Actions
// ============================================================================

/**
 * Create a new withdrawal request for the seller
 */
export async function createWithdrawalRequest(input: CreateWithdrawalSchema) {
  await requirePermission("withdrawals:view")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    const validatedInput = createWithdrawalSchema.parse(input)
    const effectiveSellerId = await getEffectiveSellerId(session.user.id)

    // Verify all benefits belong to this seller and are available
    const benefits = await db.orderBenefit.findMany({
      where: {
        id: { in: validatedInput.benefitIds },
        sellerId: effectiveSellerId,
        withdrawalStatus: "AVAILABLE",
        isVoided: false,
      },
    })

    if (benefits.length !== validatedInput.benefitIds.length) {
      return {
        success: false,
        error: "Some selected orders are not available for withdrawal",
      }
    }

    // Calculate total amount
    const totalAmount = benefits.reduce((sum, b) => sum + b.benefitAmount, 0)

    if (totalAmount <= 0) {
      return {
        success: false,
        error: "Total withdrawal amount must be greater than zero",
      }
    }

    // Generate withdrawal number
    const timestamp = Date.now().toString(36).toUpperCase()
    const sellerPrefix = effectiveSellerId.slice(0, 4).toUpperCase()
    const withdrawalNumber = `WD-${sellerPrefix}-${timestamp}`

    // Create withdrawal and update benefits in a transaction
    const withdrawal = await db.$transaction(async (tx) => {
      // Create withdrawal request
      const newWithdrawal = await tx.sellerWithdrawal.create({
        data: {
          withdrawalNumber,
          sellerId: effectiveSellerId,
          requestedAmount: totalAmount,
          orderCount: benefits.length,
          status: "PENDING",
          sellerNotes: validatedInput.notes,
        },
      })

      // Update all benefits to REQUESTED status
      await tx.orderBenefit.updateMany({
        where: {
          id: { in: validatedInput.benefitIds },
        },
        data: {
          withdrawalStatus: "REQUESTED",
          withdrawalId: newWithdrawal.id,
        },
      })

      return newWithdrawal
    })

    revalidateTag("withdrawals")
    revalidateTag("seller-benefits")
    revalidatePath("/[lang]/dashboards/seller/withdrawals", "layout")

    return {
      success: true,
      withdrawalId: withdrawal.id,
      withdrawalNumber: withdrawal.withdrawalNumber,
    }
  } catch (error) {
    console.error("[Withdrawals] Error creating withdrawal:", error)
    return {
      success: false,
      error: getErrorMessage(error),
    }
  }
}

/**
 * Minimum withdrawal amount in DH
 */
const MINIMUM_WITHDRAWAL_AMOUNT = 100

/**
 * Create a withdrawal request for ALL available benefits (automatic selection)
 * This is the new simplified flow where seller doesn't select individual orders
 */
export async function createWithdrawalRequestForAll(input?: {
  notes?: string
}) {
  await requirePermission("withdrawals:view")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    const effectiveSellerId = await getEffectiveSellerId(session.user.id)

    const [benefits, pendingLiability] = await Promise.all([
      // Get ALL available benefits for this seller
      db.orderBenefit.findMany({
        where: {
          sellerId: effectiveSellerId,
          withdrawalStatus: "AVAILABLE",
          isVoided: false,
        },
        select: {
          id: true,
          benefitAmount: true,
        },
      }),
      getSellerPendingLiabilitySummary(effectiveSellerId),
    ])

    if (benefits.length === 0) {
      return {
        success: false,
        error: "No available benefits for withdrawal",
      }
    }

    // Calculate total amount (can include negative benefits)
    const grossAmount = benefits.reduce((sum, b) => sum + b.benefitAmount, 0)
    const totalAmount = grossAmount - pendingLiability.amount

    // Validation: Total must be positive
    if (totalAmount <= 0) {
      return {
        success: false,
        error:
          "Cannot request withdrawal. Your total available amount is negative or zero due to order adjustments.",
      }
    }

    // Validation: Minimum amount
    if (totalAmount < MINIMUM_WITHDRAWAL_AMOUNT) {
      return {
        success: false,
        error: `Minimum withdrawal amount is ${MINIMUM_WITHDRAWAL_AMOUNT} DH. Your available amount is ${totalAmount.toFixed(2)} DH.`,
      }
    }

    // Generate withdrawal number
    const timestamp = Date.now().toString(36).toUpperCase()
    const sellerPrefix = effectiveSellerId.slice(0, 4).toUpperCase()
    const withdrawalNumber = `WD-${sellerPrefix}-${timestamp}`

    // Create withdrawal and update benefits in a transaction
    const withdrawal = await db.$transaction(async (tx) => {
      // Create withdrawal request
      const newWithdrawal = await tx.sellerWithdrawal.create({
        data: {
          withdrawalNumber,
          sellerId: effectiveSellerId,
          requestedAmount: totalAmount,
          orderCount: benefits.length,
          status: "PENDING",
          sellerNotes: input?.notes,
        },
      })

      // Update all benefits to REQUESTED status
      await tx.orderBenefit.updateMany({
        where: {
          id: { in: benefits.map((b) => b.id) },
        },
        data: {
          withdrawalStatus: "REQUESTED",
          withdrawalId: newWithdrawal.id,
        },
      })

      await attachPendingLiabilitiesToWithdrawal(
        effectiveSellerId,
        newWithdrawal.id,
        tx
      )

      const attachedLiability = await tx.sellerLiabilityCharge.aggregate({
        where: {
          sellerId: effectiveSellerId,
          status: "PENDING",
          withdrawalId: newWithdrawal.id,
        },
        _sum: { amount: true },
      })

      return {
        ...newWithdrawal,
        liabilityDeductionAmount: attachedLiability._sum.amount ?? 0,
      }
    })

    revalidateTag("withdrawals")
    revalidateTag("seller-benefits")
    revalidatePath("/[lang]/dashboards/seller/withdrawals", "layout")

    return {
      success: true,
      withdrawalId: withdrawal.id,
      withdrawalNumber: withdrawal.withdrawalNumber,
      amount: totalAmount,
      grossAmount,
      liabilityDeductionAmount: withdrawal.liabilityDeductionAmount,
      liabilityCount: pendingLiability.count,
      orderCount: benefits.length,
    }
  } catch (error) {
    console.error("[Withdrawals] Error creating withdrawal for all:", error)
    return {
      success: false,
      error: getErrorMessage(error),
    }
  }
}

/**
 * Cancel a pending withdrawal request (seller can only cancel their own pending requests)
 */
export async function cancelWithdrawalRequest(input: CancelWithdrawalSchema) {
  await requirePermission("withdrawals:view")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    const validatedInput = cancelWithdrawalSchema.parse(input)
    const effectiveSellerId = await getEffectiveSellerId(session.user.id)

    // Verify withdrawal belongs to seller and is cancellable
    const withdrawal = await db.sellerWithdrawal.findUnique({
      where: { id: validatedInput.withdrawalId },
    })

    if (!withdrawal) {
      return { success: false, error: "Withdrawal not found" }
    }

    if (withdrawal.sellerId !== effectiveSellerId) {
      return { success: false, error: "Unauthorized" }
    }

    if (!["PENDING", "REVIEWING"].includes(withdrawal.status)) {
      return {
        success: false,
        error:
          "This withdrawal cannot be cancelled. Only pending or reviewing withdrawals can be cancelled.",
      }
    }

    // Cancel withdrawal and restore benefits
    await db.$transaction(async (tx) => {
      // Update withdrawal status
      await tx.sellerWithdrawal.update({
        where: { id: withdrawal.id },
        data: {
          status: "CANCELLED",
          cancelledAt: new Date(),
        },
      })

      // Restore benefits to AVAILABLE
      await tx.orderBenefit.updateMany({
        where: {
          withdrawalId: withdrawal.id,
          isVoided: false,
        },
        data: {
          withdrawalStatus: "AVAILABLE",
          withdrawalId: null,
        },
      })

      await detachLiabilitiesFromWithdrawal(withdrawal.id, tx)
    })

    revalidateTag("withdrawals")
    revalidateTag("seller-benefits")
    revalidatePath("/[lang]/dashboards/seller/withdrawals", "layout")

    return { success: true }
  } catch (error) {
    console.error("[Withdrawals] Error cancelling withdrawal:", error)
    return {
      success: false,
      error: getErrorMessage(error),
    }
  }
}

/**
 * Get seller's withdrawals list
 */
export async function getSellerWithdrawals(options?: {
  page?: number
  limit?: number
  status?: string
}) {
  await requirePermission("withdrawals:view")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized", data: null }
    }

    const { page = 1, limit = 20, status } = options ?? {}
    const effectiveSellerId = await getEffectiveSellerId(session.user.id)

    const where: any = {
      sellerId: effectiveSellerId,
    }

    if (status && status !== "all") {
      where.status = status.toUpperCase()
    }

    const [withdrawals, total] = await Promise.all([
      db.sellerWithdrawal.findMany({
        where,
        orderBy: { requestedAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.sellerWithdrawal.count({ where }),
    ])

    return {
      success: true,
      data: {
        withdrawals,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    }
  } catch (error) {
    console.error("[Withdrawals] Error fetching withdrawals:", error)
    return {
      success: false,
      error: getErrorMessage(error),
      data: null,
    }
  }
}

/**
 * Get withdrawal details with orders
 */
export async function getWithdrawalDetails(withdrawalId: string) {
  await requirePermission("withdrawals:view")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized", data: null }
    }

    const effectiveSellerId = await getEffectiveSellerId(session.user.id)

    const withdrawal = await db.sellerWithdrawal.findUnique({
      where: { id: withdrawalId },
      include: {
        benefits: {
          include: {
            order: {
              select: {
                id: true,
                orderNumber: true,
                createdAt: true,
                totalPrice: true,
                deliveryFeeAmount: true,
                status: true,
                customer: {
                  select: {
                    name: true,
                    phone: true,
                  },
                },
                fulfillmentWarehouse: {
                  select: {
                    name: true,
                    city: true,
                  },
                },
                orderItems: {
                  select: {
                    id: true,
                    quantity: true,
                    price: true,
                    totalPrice: true,
                    productVariantAssignment: {
                      select: {
                        product: { select: { name: true } },
                        productVariant: { select: { name: true, sku: true } },
                      },
                    },
                  },
                },
              },
            },
          },
          orderBy: { completedAt: "desc" },
        },
      },
    })

    if (!withdrawal) {
      return { success: false, error: "Withdrawal not found", data: null }
    }

    if (withdrawal.sellerId !== effectiveSellerId) {
      return { success: false, error: "Unauthorized", data: null }
    }

    return { success: true, data: withdrawal }
  } catch (error) {
    console.error("[Withdrawals] Error fetching withdrawal details:", error)
    return {
      success: false,
      error: getErrorMessage(error),
      data: null,
    }
  }
}
