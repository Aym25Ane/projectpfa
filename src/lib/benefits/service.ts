"use server"

import type { Prisma } from "@prisma/client"

import { db } from "@/lib/prisma"

// ============================================================================
// Order Benefit Computation
// ============================================================================

/**
 * Calculate and create an OrderBenefit record when an order reaches COMPLETED status.
 * This function computes the seller's profit and stores it in a denormalized table
 * for fast withdrawal queries.
 *
 * @param orderId - The ID of the completed order
 * @param tx - Optional transaction client for atomic operations
 */
export async function createOrderBenefit(
  orderId: number,
  tx?: Prisma.TransactionClient
): Promise<{ success: boolean; benefitId?: string; error?: string }> {
  const prisma = tx || db

  try {
    // Check if benefit already exists for this order
    const existingBenefit = await prisma.orderBenefit.findUnique({
      where: { orderId },
    })

    if (existingBenefit) {
      // If benefit exists but was voided, we can restore it
      if (existingBenefit.isVoided) {
        await prisma.orderBenefit.update({
          where: { orderId },
          data: {
            isVoided: false,
            voidedAt: null,
            voidReason: null,
            withdrawalStatus: "AVAILABLE",
            completedAt: new Date(),
            updatedAt: new Date(),
          },
        })
        return { success: true, benefitId: existingBenefit.id }
      }
      // Benefit already exists and is not voided
      return { success: true, benefitId: existingBenefit.id }
    }

    // Get order with all necessary data for benefit calculation
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        orderItems: {
          include: {
            productVariantAssignment: {
              include: {
                product: {
                  select: {
                    sellingPrice: true,
                  },
                },
              },
            },
          },
        },
      },
    })

    if (!order) {
      return { success: false, error: "Order not found" }
    }

    // Calculate benefit amounts
    // totalRevenue = Sum of (item.price × quantity) - what seller charged customer
    const totalRevenue = order.orderItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    )

    // totalCostPrice = Sum of (costPrice × quantity) - seller's cost
    // Use stored costPrice if available, otherwise use product's current sellingPrice
    const totalCostPrice = order.orderItems.reduce((sum, item) => {
      const costPrice =
        item.costPrice ?? item.productVariantAssignment.product.sellingPrice
      return sum + costPrice * item.quantity
    }, 0)

    // deliveryFee = what seller pays for delivery
    const deliveryFee = order.deliveryFeeAmount

    // benefitAmount = profit (can be negative if seller sold at a loss)
    const benefitAmount = totalRevenue - totalCostPrice - deliveryFee

    // Create the benefit record
    const benefit = await prisma.orderBenefit.create({
      data: {
        orderId,
        sellerId: order.sellerId,
        totalRevenue,
        totalCostPrice,
        deliveryFee,
        benefitAmount,
        withdrawalStatus: "AVAILABLE",
        completedAt: new Date(),
      },
    })

    console.log(
      `[Benefits] Created benefit for order ${orderId}: ${benefitAmount.toFixed(2)} DH`
    )

    return { success: true, benefitId: benefit.id }
  } catch (error) {
    console.error(
      `[Benefits] Error creating benefit for order ${orderId}:`,
      error
    )
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to create benefit",
    }
  }
}

/**
 * Void an OrderBenefit when an order is returned/cancelled after completion.
 * This prevents the seller from withdrawing benefits for failed deliveries.
 *
 * @param orderId - The ID of the order that was returned/cancelled
 * @param reason - The reason for voiding (e.g., "Order returned", "Order cancelled")
 * @param tx - Optional transaction client for atomic operations
 */
export async function voidOrderBenefit(
  orderId: number,
  reason: string,
  tx?: Prisma.TransactionClient
): Promise<{ success: boolean; error?: string }> {
  const prisma = tx || db

  try {
    const benefit = await prisma.orderBenefit.findUnique({
      where: { orderId },
    })

    if (!benefit) {
      // No benefit to void - this is okay, order might never have been completed
      return { success: true }
    }

    if (benefit.isVoided) {
      // Already voided
      return { success: true }
    }

    // Check if benefit is already in a withdrawal
    if (
      benefit.withdrawalStatus === "REQUESTED" ||
      benefit.withdrawalStatus === "APPROVED"
    ) {
      // Benefit is in an active withdrawal - need to remove it
      if (benefit.withdrawalId) {
        // Remove from withdrawal and void
        await prisma.orderBenefit.update({
          where: { orderId },
          data: {
            isVoided: true,
            voidedAt: new Date(),
            voidReason: reason,
            withdrawalStatus: "VOIDED",
            withdrawalId: null, // Remove from withdrawal
          },
        })

        // Recalculate withdrawal amounts
        await recalculateWithdrawalAmounts(benefit.withdrawalId, prisma)
      }
    } else if (benefit.withdrawalStatus === "WITHDRAWN") {
      // Benefit already paid - this is a problem!
      // In production, this might trigger a refund process
      console.warn(
        `[Benefits] Voiding already withdrawn benefit for order ${orderId}. Manual refund may be needed.`
      )
      await prisma.orderBenefit.update({
        where: { orderId },
        data: {
          isVoided: true,
          voidedAt: new Date(),
          voidReason: `${reason} (Note: Already withdrawn - refund may be required)`,
          withdrawalStatus: "VOIDED",
        },
      })
    } else {
      // Benefit is AVAILABLE - simply void it
      await prisma.orderBenefit.update({
        where: { orderId },
        data: {
          isVoided: true,
          voidedAt: new Date(),
          voidReason: reason,
          withdrawalStatus: "VOIDED",
        },
      })
    }

    console.log(`[Benefits] Voided benefit for order ${orderId}: ${reason}`)

    return { success: true }
  } catch (error) {
    console.error(
      `[Benefits] Error voiding benefit for order ${orderId}:`,
      error
    )
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to void benefit",
    }
  }
}

/**
 * Recalculate withdrawal amounts after a benefit is removed.
 * Updates the order count and approved amount.
 */
async function recalculateWithdrawalAmounts(
  withdrawalId: string,
  tx: Prisma.TransactionClient
) {
  const benefits = await tx.orderBenefit.findMany({
    where: {
      withdrawalId,
      isVoided: false,
    },
    select: {
      benefitAmount: true,
    },
  })

  const totalAmount = benefits.reduce((sum, b) => sum + b.benefitAmount, 0)

  await tx.sellerWithdrawal.update({
    where: { id: withdrawalId },
    data: {
      orderCount: benefits.length,
      approvedAmount: totalAmount,
      updatedAt: new Date(),
    },
  })
}

// ============================================================================
// Benefit Query Utilities
// ============================================================================

/**
 * Get seller's available benefits summary (for dashboard)
 */
export async function getSellerBenefitsSummary(sellerId: string) {
  const [available, withdrawn, pending] = await Promise.all([
    // Available for withdrawal
    db.orderBenefit.aggregate({
      where: {
        sellerId,
        withdrawalStatus: "AVAILABLE",
        isVoided: false,
      },
      _sum: { benefitAmount: true },
      _count: true,
    }),
    // Already withdrawn
    db.orderBenefit.aggregate({
      where: {
        sellerId,
        withdrawalStatus: "WITHDRAWN",
        isVoided: false,
      },
      _sum: { benefitAmount: true },
      _count: true,
    }),
    // In pending withdrawals (requested/approved but not yet paid)
    db.orderBenefit.aggregate({
      where: {
        sellerId,
        withdrawalStatus: { in: ["REQUESTED", "APPROVED"] },
        isVoided: false,
      },
      _sum: { benefitAmount: true },
      _count: true,
    }),
  ])

  return {
    availableAmount: available._sum.benefitAmount ?? 0,
    availableCount: available._count,
    withdrawnAmount: withdrawn._sum.benefitAmount ?? 0,
    withdrawnCount: withdrawn._count,
    pendingAmount: pending._sum.benefitAmount ?? 0,
    pendingCount: pending._count,
  }
}

/**
 * Get available benefits for a seller (for withdrawal request)
 */
export async function getAvailableBenefits(
  sellerId: string,
  options?: {
    page?: number
    limit?: number
    startDate?: Date
    endDate?: Date
  }
) {
  const { page = 1, limit = 50, startDate, endDate } = options ?? {}

  const where: Prisma.OrderBenefitWhereInput = {
    sellerId,
    withdrawalStatus: "AVAILABLE",
    isVoided: false,
  }

  if (startDate || endDate) {
    where.completedAt = {}
    if (startDate) where.completedAt.gte = startDate
    if (endDate) where.completedAt.lte = endDate
  }

  const [benefits, total] = await Promise.all([
    db.orderBenefit.findMany({
      where,
      include: {
        order: {
          select: {
            orderNumber: true,
            createdAt: true,
            totalPrice: true,
            customer: {
              select: {
                name: true,
                phone: true,
              },
            },
          },
        },
      },
      orderBy: { completedAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.orderBenefit.count({ where }),
  ])

  return {
    benefits,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  }
}
