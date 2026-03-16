"use server"

import { revalidatePath, revalidateTag } from "next/cache"
import { auth } from "@/auth"

import type {
  BulkUpdateWithdrawalsSchema,
  ProcessPaymentSchema,
  ReviewWithdrawalSchema,
} from "./schemas"

import { requirePermission } from "@/lib/authorize"
import { getErrorMessage } from "@/lib/handle-error"
import { db } from "@/lib/prisma"

import {
  bulkUpdateWithdrawalsSchema,
  processPaymentSchema,
  reviewWithdrawalSchema,
} from "./schemas"

// ============================================================================
// Admin Actions
// ============================================================================

/**
 * Review and approve/reject a withdrawal request
 */
export async function reviewWithdrawal(input: ReviewWithdrawalSchema) {
  await requirePermission("withdrawals:manage")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    // TODO: Check admin permissions
    const validatedInput = reviewWithdrawalSchema.parse(input)

    const withdrawal = await db.sellerWithdrawal.findUnique({
      where: { id: validatedInput.withdrawalId },
      include: {
        benefits: {
          where: { isVoided: false },
        },
      },
    })

    if (!withdrawal) {
      return { success: false, error: "Withdrawal not found" }
    }

    // Handle different actions
    switch (validatedInput.action) {
      case "start_review": {
        if (withdrawal.status !== "PENDING") {
          return {
            success: false,
            error: "Only pending withdrawals can be reviewed",
          }
        }

        await db.sellerWithdrawal.update({
          where: { id: withdrawal.id },
          data: {
            status: "REVIEWING",
            reviewedById: session.user.id,
            reviewedAt: new Date(),
          },
        })
        break
      }

      case "approve": {
        if (!["PENDING", "REVIEWING"].includes(withdrawal.status)) {
          return {
            success: false,
            error: "This withdrawal cannot be approved",
          }
        }

        // If specific benefits are selected, only approve those
        const benefitIdsToApprove = validatedInput.approvedBenefitIds?.length
          ? validatedInput.approvedBenefitIds
          : withdrawal.benefits.map((b) => b.id)

        // Calculate approved amount
        const approvedBenefits = withdrawal.benefits.filter((b) =>
          benefitIdsToApprove.includes(b.id)
        )
        const approvedAmount = approvedBenefits.reduce(
          (sum, b) => sum + b.benefitAmount,
          0
        )

        // Get rejected benefits (if partial approval)
        const rejectedBenefitIds = withdrawal.benefits
          .filter((b) => !benefitIdsToApprove.includes(b.id))
          .map((b) => b.id)

        await db.$transaction(async (tx) => {
          // Update withdrawal
          await tx.sellerWithdrawal.update({
            where: { id: withdrawal.id },
            data: {
              status: "APPROVED",
              approvedAmount,
              orderCount: approvedBenefits.length,
              approvedById: session.user.id,
              approvedAt: new Date(),
              adminNotes: validatedInput.adminNotes,
            },
          })

          // Update approved benefits
          if (benefitIdsToApprove.length > 0) {
            await tx.orderBenefit.updateMany({
              where: { id: { in: benefitIdsToApprove } },
              data: { withdrawalStatus: "APPROVED" },
            })
          }

          // Return rejected benefits to AVAILABLE
          if (rejectedBenefitIds.length > 0) {
            await tx.orderBenefit.updateMany({
              where: { id: { in: rejectedBenefitIds } },
              data: {
                withdrawalStatus: "AVAILABLE",
                withdrawalId: null,
              },
            })
          }
        })
        break
      }

      case "reject": {
        if (!["PENDING", "REVIEWING"].includes(withdrawal.status)) {
          return {
            success: false,
            error: "This withdrawal cannot be rejected",
          }
        }

        await db.$transaction(async (tx) => {
          // Update withdrawal
          await tx.sellerWithdrawal.update({
            where: { id: withdrawal.id },
            data: {
              status: "REJECTED",
              rejectedAt: new Date(),
              rejectionReason: validatedInput.rejectionReason,
              adminNotes: validatedInput.adminNotes,
            },
          })

          // Return all benefits to AVAILABLE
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
        })
        break
      }
    }

    revalidateTag("withdrawals")
    revalidateTag("seller-benefits")
    revalidatePath("/[lang]/dashboards/admin/withdrawals", "layout")
    revalidatePath("/[lang]/dashboards/seller/withdrawals", "layout")

    return { success: true }
  } catch (error) {
    console.error("[Admin Withdrawals] Error reviewing withdrawal:", error)
    return {
      success: false,
      error: getErrorMessage(error),
    }
  }
}

/**
 * Process payment for an approved withdrawal
 */
export async function processWithdrawalPayment(input: ProcessPaymentSchema) {
  await requirePermission("withdrawals:manage")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    const validatedInput = processPaymentSchema.parse(input)

    const withdrawal = await db.sellerWithdrawal.findUnique({
      where: { id: validatedInput.withdrawalId },
    })

    if (!withdrawal) {
      return { success: false, error: "Withdrawal not found" }
    }

    if (withdrawal.status !== "APPROVED") {
      return {
        success: false,
        error: "Only approved withdrawals can be marked as paid",
      }
    }

    await db.$transaction(async (tx) => {
      // Update withdrawal to PAID
      await tx.sellerWithdrawal.update({
        where: { id: withdrawal.id },
        data: {
          status: "PAID",
          paidAt: new Date(),
          paidById: session.user.id,
          paymentMethod: validatedInput.paymentMethod,
          paymentRef: validatedInput.paymentRef,
          adminNotes: validatedInput.adminNotes
            ? `${withdrawal.adminNotes ?? ""}\n${validatedInput.adminNotes}`.trim()
            : withdrawal.adminNotes,
        },
      })

      // Update all benefits to WITHDRAWN
      await tx.orderBenefit.updateMany({
        where: {
          withdrawalId: withdrawal.id,
          isVoided: false,
        },
        data: {
          withdrawalStatus: "WITHDRAWN",
          withdrawnAt: new Date(),
        },
      })
    })

    revalidateTag("withdrawals")
    revalidateTag("seller-benefits")
    revalidatePath("/[lang]/dashboards/admin/withdrawals", "layout")
    revalidatePath("/[lang]/dashboards/seller/withdrawals", "layout")

    return { success: true }
  } catch (error) {
    console.error("[Admin Withdrawals] Error processing payment:", error)
    return {
      success: false,
      error: getErrorMessage(error),
    }
  }
}

/**
 * Get all withdrawal requests for admin (with filters)
 */
export async function getAdminWithdrawals(options?: {
  page?: number
  limit?: number
  status?: string
  sellerId?: string
  search?: string
  startDate?: Date
  endDate?: Date
}) {
  await requirePermission("withdrawals:view")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized", data: null }
    }

    const {
      page = 1,
      limit = 20,
      status,
      sellerId,
      search,
      startDate,
      endDate,
    } = options ?? {}

    const where: any = {}

    if (status && status !== "all") {
      where.status = status.toUpperCase()
    }

    if (sellerId) {
      where.sellerId = sellerId
    }

    if (search) {
      where.OR = [
        { withdrawalNumber: { contains: search, mode: "insensitive" } },
        {
          seller: {
            OR: [
              { firstName: { contains: search, mode: "insensitive" } },
              { lastName: { contains: search, mode: "insensitive" } },
              { storeName: { contains: search, mode: "insensitive" } },
            ],
          },
        },
      ]
    }

    if (startDate || endDate) {
      where.requestedAt = {}
      if (startDate) where.requestedAt.gte = startDate
      if (endDate) where.requestedAt.lte = endDate
    }

    const [withdrawals, total, statusCounts] = await Promise.all([
      db.sellerWithdrawal.findMany({
        where,
        include: {
          seller: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              storeName: true,
              phone: true,
              bankName: true,
              bankAccountNumber: true,
              bankAccountHolderName: true,
            },
          },
          _count: {
            select: { benefits: true },
          },
        },
        orderBy: { requestedAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.sellerWithdrawal.count({ where }),
      // Get status counts for tabs
      db.sellerWithdrawal.groupBy({
        by: ["status"],
        _count: { status: true },
      }),
    ])

    const statusCountsMap = statusCounts.reduce(
      (acc, { status, _count }) => {
        acc[status.toLowerCase()] = _count.status
        return acc
      },
      {} as Record<string, number>
    )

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
        statusCounts: statusCountsMap,
      },
    }
  } catch (error) {
    console.error("[Admin Withdrawals] Error fetching withdrawals:", error)
    return {
      success: false,
      error: getErrorMessage(error),
      data: null,
    }
  }
}

/**
 * Get withdrawal details for admin review
 */
export async function getAdminWithdrawalDetails(withdrawalId: string) {
  await requirePermission("withdrawals:view")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized", data: null }
    }

    const withdrawal = await db.sellerWithdrawal.findUnique({
      where: { id: withdrawalId },
      include: {
        seller: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            storeName: true,
            phone: true,
            email: true,
            bankName: true,
            bankAccountNumber: true,
            bankAccountHolderName: true,
            iban: true,
          },
        },
        reviewer: {
          select: { firstName: true, lastName: true },
        },
        approver: {
          select: { firstName: true, lastName: true },
        },
        payer: {
          select: { firstName: true, lastName: true },
        },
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

    return { success: true, data: withdrawal }
  } catch (error) {
    console.error(
      "[Admin Withdrawals] Error fetching withdrawal details:",
      error
    )
    return {
      success: false,
      error: getErrorMessage(error),
      data: null,
    }
  }
}

/**
 * Bulk update withdrawal statuses (approve, reject, or mark as paid)
 */
export async function bulkUpdateWithdrawals(
  input: BulkUpdateWithdrawalsSchema
) {
  await requirePermission("withdrawals:manage")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { data: null, error: "Unauthorized" }
    }

    const validatedInput = bulkUpdateWithdrawalsSchema.parse(input)
    const { withdrawalIds, action } = validatedInput

    // Fetch all target withdrawals
    const withdrawals = await db.sellerWithdrawal.findMany({
      where: { id: { in: withdrawalIds } },
      include: {
        benefits: {
          where: { isVoided: false },
        },
      },
    })

    if (withdrawals.length === 0) {
      return { data: null, error: "No withdrawals found" }
    }

    // Validate status transitions
    const errors: string[] = []

    switch (action) {
      case "approve": {
        const invalid = withdrawals.filter(
          (w) => !["PENDING", "REVIEWING"].includes(w.status)
        )
        if (invalid.length > 0) {
          errors.push(
            `${invalid.length} withdrawal(s) cannot be approved (not in PENDING/REVIEWING status)`
          )
        }

        const validWithdrawals = withdrawals.filter((w) =>
          ["PENDING", "REVIEWING"].includes(w.status)
        )

        if (validWithdrawals.length === 0) {
          return { data: null, error: errors.join(". ") }
        }

        await db.$transaction(async (tx) => {
          for (const withdrawal of validWithdrawals) {
            const approvedAmount = withdrawal.benefits.reduce(
              (sum, b) => sum + b.benefitAmount,
              0
            )

            await tx.sellerWithdrawal.update({
              where: { id: withdrawal.id },
              data: {
                status: "APPROVED",
                approvedAmount,
                orderCount: withdrawal.benefits.length,
                approvedById: session.user.id,
                approvedAt: new Date(),
                adminNotes: validatedInput.adminNotes || undefined,
              },
            })

            if (withdrawal.benefits.length > 0) {
              await tx.orderBenefit.updateMany({
                where: {
                  id: { in: withdrawal.benefits.map((b) => b.id) },
                },
                data: { withdrawalStatus: "APPROVED" },
              })
            }
          }
        })
        break
      }

      case "reject": {
        const invalid = withdrawals.filter(
          (w) => !["PENDING", "REVIEWING"].includes(w.status)
        )
        if (invalid.length > 0) {
          errors.push(
            `${invalid.length} withdrawal(s) cannot be rejected (not in PENDING/REVIEWING status)`
          )
        }

        const validWithdrawals = withdrawals.filter((w) =>
          ["PENDING", "REVIEWING"].includes(w.status)
        )

        if (validWithdrawals.length === 0) {
          return { data: null, error: errors.join(". ") }
        }

        await db.$transaction(async (tx) => {
          for (const withdrawal of validWithdrawals) {
            await tx.sellerWithdrawal.update({
              where: { id: withdrawal.id },
              data: {
                status: "REJECTED",
                rejectedAt: new Date(),
                rejectionReason:
                  validatedInput.rejectionReason || "Bulk rejected by admin",
                adminNotes: validatedInput.adminNotes || undefined,
              },
            })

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
          }
        })
        break
      }

      case "mark_paid": {
        const invalid = withdrawals.filter((w) => w.status !== "APPROVED")
        if (invalid.length > 0) {
          errors.push(
            `${invalid.length} withdrawal(s) cannot be marked as paid (not in APPROVED status)`
          )
        }

        const validWithdrawals = withdrawals.filter(
          (w) => w.status === "APPROVED"
        )

        if (validWithdrawals.length === 0) {
          return { data: null, error: errors.join(". ") }
        }

        await db.$transaction(async (tx) => {
          for (const withdrawal of validWithdrawals) {
            await tx.sellerWithdrawal.update({
              where: { id: withdrawal.id },
              data: {
                status: "PAID",
                paidAt: new Date(),
                paidById: session.user.id,
                paymentMethod: validatedInput.paymentMethod || "bulk_payment",
                paymentRef: validatedInput.paymentRef || undefined,
                adminNotes: validatedInput.adminNotes
                  ? `${withdrawal.adminNotes ?? ""}\n${validatedInput.adminNotes}`.trim()
                  : withdrawal.adminNotes,
              },
            })

            await tx.orderBenefit.updateMany({
              where: {
                withdrawalId: withdrawal.id,
                isVoided: false,
              },
              data: {
                withdrawalStatus: "WITHDRAWN",
                withdrawnAt: new Date(),
              },
            })
          }
        })
        break
      }
    }

    revalidateTag("withdrawals")
    revalidateTag("seller-benefits")
    revalidatePath("/[lang]/dashboards/admin/withdrawals", "layout")
    revalidatePath("/[lang]/dashboards/seller/withdrawals", "layout")

    const processed =
      withdrawals.length - (errors.length > 0 ? errors.length : 0)
    return {
      data: { processed },
      error: errors.length > 0 ? errors.join(". ") : null,
    }
  } catch (error) {
    console.error("[Admin Withdrawals] Error bulk updating withdrawals:", error)
    return {
      data: null,
      error: getErrorMessage(error),
    }
  }
}

/**
 * Get dashboard statistics for withdrawals
 */
export async function getWithdrawalDashboardStats() {
  await requirePermission("withdrawals:view")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized", data: null }
    }

    const [pending, approved, paid, totalPaidAmount] = await Promise.all([
      db.sellerWithdrawal.count({ where: { status: "PENDING" } }),
      db.sellerWithdrawal.count({ where: { status: "APPROVED" } }),
      db.sellerWithdrawal.count({ where: { status: "PAID" } }),
      db.sellerWithdrawal.aggregate({
        where: { status: "PAID" },
        _sum: { approvedAmount: true },
      }),
    ])

    return {
      success: true,
      data: {
        pendingCount: pending,
        approvedCount: approved,
        paidCount: paid,
        totalPaidAmount: totalPaidAmount._sum.approvedAmount ?? 0,
      },
    }
  } catch (error) {
    console.error("[Admin Withdrawals] Error fetching dashboard stats:", error)
    return {
      success: false,
      error: getErrorMessage(error),
      data: null,
    }
  }
}
