"use server"

import { revalidatePath, revalidateTag } from "next/cache"
import { auth } from "@/auth"
import { Prisma } from "@prisma/client"

import type {
  BulkUpdateWithdrawalsSchema,
  GetPendingDeliveryFeeMismatchesSchema,
  ProcessPaymentSchema,
  ReviewWithdrawalSchema,
  SyncDeliveryFeeMismatchSchema,
  UpdateWithdrawalBenefitDeliveryFeeSchema,
} from "./schemas"

import { requirePermission } from "@/lib/authorize"
import { getErrorMessage } from "@/lib/handle-error"
import {
  detachLiabilitiesFromWithdrawal,
  markWithdrawalLiabilitiesApplied,
} from "@/lib/liability/service"
import { db } from "@/lib/prisma"

import {
  bulkUpdateWithdrawalsSchema,
  getPendingDeliveryFeeMismatchesSchema,
  processPaymentSchema,
  reviewWithdrawalSchema,
  syncDeliveryFeeMismatchSchema,
  updateWithdrawalBenefitDeliveryFeeSchema,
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

          await detachLiabilitiesFromWithdrawal(withdrawal.id, tx)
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
 * Update a delivery fee for an order benefit inside a withdrawal
 */
export async function updateWithdrawalBenefitDeliveryFee(
  input: UpdateWithdrawalBenefitDeliveryFeeSchema
) {
  await requirePermission("withdrawals:manage")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    const validatedInput = updateWithdrawalBenefitDeliveryFeeSchema.parse(input)

    const withdrawal = await db.sellerWithdrawal.findUnique({
      where: { id: validatedInput.withdrawalId },
      select: {
        id: true,
        status: true,
      },
    })

    if (!withdrawal) {
      return { success: false, error: "Withdrawal not found" }
    }

    if (!["PENDING", "REVIEWING", "APPROVED"].includes(withdrawal.status)) {
      return {
        success: false,
        error:
          "Delivery fee can only be edited while withdrawal is pending, reviewing, or approved",
      }
    }

    const benefit = await db.orderBenefit.findFirst({
      where: {
        id: validatedInput.benefitId,
        withdrawalId: validatedInput.withdrawalId,
        isVoided: false,
      },
      select: {
        id: true,
        orderId: true,
        totalRevenue: true,
        totalCostPrice: true,
        deliveryFee: true,
        benefitAmount: true,
      },
    })

    if (!benefit) {
      return {
        success: false,
        error: "Order benefit not found in this withdrawal",
      }
    }

    const newBenefitAmount =
      benefit.totalRevenue - benefit.totalCostPrice - validatedInput.deliveryFee
    const delta = newBenefitAmount - benefit.benefitAmount

    await db.$transaction(async (tx) => {
      await tx.orderBenefit.update({
        where: { id: benefit.id },
        data: {
          deliveryFee: validatedInput.deliveryFee,
          benefitAmount: newBenefitAmount,
        },
      })

      await tx.order.update({
        where: { id: benefit.orderId },
        data: {
          deliveryFeeAmount: validatedInput.deliveryFee,
          updatedAt: new Date(),
        },
      })

      const shouldUpdateApprovedAmount = withdrawal.status === "APPROVED"

      await tx.sellerWithdrawal.update({
        where: { id: validatedInput.withdrawalId },
        data: {
          requestedAmount: { increment: delta },
          ...(shouldUpdateApprovedAmount
            ? { approvedAmount: { increment: delta } }
            : {}),
          reviewedById: session.user.id,
          reviewedAt: new Date(),
        },
      })
    })

    revalidateTag("withdrawals")
    revalidateTag("seller-benefits")
    revalidatePath("/[lang]/dashboards/admin/withdrawals", "layout")
    revalidatePath("/[lang]/dashboards/seller/withdrawals", "layout")

    return {
      success: true,
      data: {
        benefitId: benefit.id,
        orderId: benefit.orderId,
        deliveryFee: validatedInput.deliveryFee,
        benefitAmount: newBenefitAmount,
      },
    }
  } catch (error) {
    console.error(
      "[Admin Withdrawals] Error updating withdrawal benefit delivery fee:",
      error
    )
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

      await markWithdrawalLiabilitiesApplied(withdrawal.id, tx)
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
        liabilityCharges: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            amount: true,
            reason: true,
            status: true,
            createdAt: true,
            order: {
              select: {
                id: true,
                orderNumber: true,
              },
            },
          },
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

            await detachLiabilitiesFromWithdrawal(withdrawal.id, tx)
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

            await markWithdrawalLiabilitiesApplied(withdrawal.id, tx)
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
 * Get actionable delivery-fee mismatches for benefits that are not withdrawn yet
 */
export async function getPendingDeliveryFeeMismatches(
  input?: GetPendingDeliveryFeeMismatchesSchema
) {
  await requirePermission("withdrawals:view")

  try {
    const validatedInput = getPendingDeliveryFeeMismatchesSchema.parse(
      input ?? {}
    )
    const page = validatedInput.page
    const limit = validatedInput.limit
    const search = validatedInput.search

    const searchPattern = search ? `%${search}%` : null
    const searchClause = searchPattern
      ? Prisma.sql`
          AND (
            o."orderNumber" ILIKE ${searchPattern}
            OR COALESCE(u."firstName", '') ILIKE ${searchPattern}
            OR COALESCE(u."lastName", '') ILIKE ${searchPattern}
            OR COALESCE(u."storeName", '') ILIKE ${searchPattern}
            OR COALESCE(u."phone", '') ILIKE ${searchPattern}
          )
        `
      : Prisma.empty

    const offset = (page - 1) * limit

    type MismatchRow = {
      benefitId: string
      benefitAmount: number
      benefitDeliveryFee: number
      withdrawalStatus: "AVAILABLE" | "REQUESTED" | "APPROVED"
      withdrawalId: string | null
      orderId: number
      orderNumber: string
      orderDeliveryFeeAmount: number
      orderCreatedAt: Date
      sellerId: string
      sellerFirstName: string | null
      sellerLastName: string | null
      sellerStoreName: string | null
      sellerPhone: string | null
      linkedWithdrawalId: string | null
      linkedWithdrawalNumber: string | null
      linkedWithdrawalStatus: string | null
    }

    type CountRow = {
      count: number
    }

    type StatusCountRow = {
      withdrawalStatus: "AVAILABLE" | "REQUESTED" | "APPROVED"
      count: number
    }

    const [mismatchRows, totalRows, statusCountRows] = await Promise.all([
      db.$queryRaw<MismatchRow[]>(Prisma.sql`
        SELECT
          ob."id" AS "benefitId",
          ob."benefitAmount" AS "benefitAmount",
          ob."deliveryFee" AS "benefitDeliveryFee",
          ob."withdrawalStatus" AS "withdrawalStatus",
          ob."withdrawalId" AS "withdrawalId",
          o."id" AS "orderId",
          o."orderNumber" AS "orderNumber",
          o."deliveryFeeAmount" AS "orderDeliveryFeeAmount",
          o."createdAt" AS "orderCreatedAt",
          u."id" AS "sellerId",
          u."firstName" AS "sellerFirstName",
          u."lastName" AS "sellerLastName",
          u."storeName" AS "sellerStoreName",
          u."phone" AS "sellerPhone",
          sw."id" AS "linkedWithdrawalId",
          sw."withdrawalNumber" AS "linkedWithdrawalNumber",
          sw."status" AS "linkedWithdrawalStatus"
        FROM "OrderBenefit" ob
        INNER JOIN "Order" o ON o."id" = ob."orderId"
        INNER JOIN "User" u ON u."id" = ob."sellerId"
        LEFT JOIN "SellerWithdrawal" sw ON sw."id" = ob."withdrawalId"
        WHERE ob."isVoided" = false
          AND ob."withdrawalStatus" IN ('AVAILABLE', 'REQUESTED', 'APPROVED')
          AND o."deliveryFeeAmount" <> ob."deliveryFee"
          ${searchClause}
        ORDER BY ob."completedAt" DESC
        LIMIT ${limit}
        OFFSET ${offset}
      `),
      db.$queryRaw<CountRow[]>(Prisma.sql`
        SELECT COUNT(*)::int AS "count"
        FROM "OrderBenefit" ob
        INNER JOIN "Order" o ON o."id" = ob."orderId"
        INNER JOIN "User" u ON u."id" = ob."sellerId"
        WHERE ob."isVoided" = false
          AND ob."withdrawalStatus" IN ('AVAILABLE', 'REQUESTED', 'APPROVED')
          AND o."deliveryFeeAmount" <> ob."deliveryFee"
          ${searchClause}
      `),
      db.$queryRaw<StatusCountRow[]>(Prisma.sql`
        SELECT
          ob."withdrawalStatus" AS "withdrawalStatus",
          COUNT(*)::int AS "count"
        FROM "OrderBenefit" ob
        INNER JOIN "Order" o ON o."id" = ob."orderId"
        INNER JOIN "User" u ON u."id" = ob."sellerId"
        WHERE ob."isVoided" = false
          AND ob."withdrawalStatus" IN ('AVAILABLE', 'REQUESTED', 'APPROVED')
          AND o."deliveryFeeAmount" <> ob."deliveryFee"
          ${searchClause}
        GROUP BY ob."withdrawalStatus"
      `),
    ])

    const total = totalRows[0]?.count ?? 0
    const statusCounts = statusCountRows.reduce(
      (acc, row) => {
        acc[row.withdrawalStatus] = row.count
        return acc
      },
      {
        AVAILABLE: 0,
        REQUESTED: 0,
        APPROVED: 0,
      } as Record<string, number>
    )

    const mismatches = mismatchRows.map((row) => ({
      id: row.benefitId,
      benefitAmount: row.benefitAmount,
      deliveryFee: row.benefitDeliveryFee,
      withdrawalStatus: row.withdrawalStatus,
      withdrawalId: row.withdrawalId,
      order: {
        id: row.orderId,
        orderNumber: row.orderNumber,
        deliveryFeeAmount: row.orderDeliveryFeeAmount,
        createdAt: row.orderCreatedAt,
      },
      seller: {
        id: row.sellerId,
        firstName: row.sellerFirstName,
        lastName: row.sellerLastName,
        storeName: row.sellerStoreName,
        phone: row.sellerPhone,
      },
      withdrawal: row.linkedWithdrawalId
        ? {
            id: row.linkedWithdrawalId,
            withdrawalNumber: row.linkedWithdrawalNumber,
            status: row.linkedWithdrawalStatus,
          }
        : null,
    }))

    return {
      success: true,
      data: {
        mismatches,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
        statusCounts,
      },
    }
  } catch (error) {
    console.error(
      "[Admin Withdrawals] Error fetching pending delivery fee mismatches:",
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
 * Sync a mismatch by enforcing order snapshot as source of truth
 */
export async function syncDeliveryFeeMismatch(
  input: SyncDeliveryFeeMismatchSchema
) {
  await requirePermission("withdrawals:manage")

  try {
    const validatedInput = syncDeliveryFeeMismatchSchema.parse(input)
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    const benefit = await db.orderBenefit.findUnique({
      where: { id: validatedInput.benefitId },
      select: {
        id: true,
        orderId: true,
        totalRevenue: true,
        totalCostPrice: true,
        deliveryFee: true,
        benefitAmount: true,
        withdrawalStatus: true,
        withdrawalId: true,
        isVoided: true,
        order: {
          select: {
            deliveryFeeAmount: true,
          },
        },
      },
    })

    if (!benefit || benefit.isVoided) {
      return { success: false, error: "Benefit not found" }
    }

    if (
      !["AVAILABLE", "REQUESTED", "APPROVED"].includes(benefit.withdrawalStatus)
    ) {
      return {
        success: false,
        error: "Only non-withdrawn benefits can be synced",
      }
    }

    const targetDeliveryFee = benefit.order.deliveryFeeAmount
    if (Math.abs(targetDeliveryFee - benefit.deliveryFee) < 0.0001) {
      return { success: true, data: { updated: false } }
    }

    const newBenefitAmount =
      benefit.totalRevenue - benefit.totalCostPrice - targetDeliveryFee
    const delta = newBenefitAmount - benefit.benefitAmount

    await db.$transaction(async (tx) => {
      await tx.orderBenefit.update({
        where: { id: benefit.id },
        data: {
          deliveryFee: targetDeliveryFee,
          benefitAmount: newBenefitAmount,
        },
      })

      if (benefit.withdrawalId) {
        const withdrawal = await tx.sellerWithdrawal.findUnique({
          where: { id: benefit.withdrawalId },
          select: { status: true },
        })

        const shouldAdjustApprovedAmount =
          benefit.withdrawalStatus === "APPROVED" &&
          withdrawal?.status === "APPROVED"

        await tx.sellerWithdrawal.update({
          where: { id: benefit.withdrawalId },
          data: {
            requestedAmount: { increment: delta },
            ...(shouldAdjustApprovedAmount
              ? { approvedAmount: { increment: delta } }
              : {}),
            reviewedById: session.user.id,
            reviewedAt: new Date(),
          },
        })
      }
    })

    revalidateTag("withdrawals")
    revalidateTag("seller-benefits")
    revalidateTag(`order-${benefit.orderId}`)
    revalidateTag("orders")
    revalidatePath("/[lang]/dashboards/admin/withdrawals", "layout")
    revalidatePath("/[lang]/dashboards/seller/withdrawals", "layout")
    revalidatePath("/[lang]/dashboards/seller/orders", "layout")

    return {
      success: true,
      data: {
        updated: true,
        benefitId: benefit.id,
        orderId: benefit.orderId,
        deliveryFee: targetDeliveryFee,
        benefitAmount: newBenefitAmount,
      },
    }
  } catch (error) {
    console.error(
      "[Admin Withdrawals] Error syncing delivery fee mismatch:",
      error
    )
    return {
      success: false,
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
