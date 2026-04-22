"use server"

import { revalidateTag } from "next/cache"
import { auth } from "@/auth"

import type {
  CancelStockRequestSchema,
  DeleteStockRequestsSchema,
  UpdateStockRequestStatusSchema,
} from "./validations"

import { requirePermission } from "@/lib/authorize"
import { getMainWarehouseId } from "@/lib/main-warehouse"
import { db } from "@/lib/prisma"
import { hasPermission } from "@/lib/rbac"

const STOCK_REQUEST_TX_OPTIONS = {
  maxWait: 10000,
  timeout: 60000,
} as const

export async function updateStockRequestStatus(
  input: UpdateStockRequestStatusSchema
) {
  await requirePermission("stock-requests:approve")

  try {
    await db.stockRequest.updateMany({
      where: {
        id: {
          in: input.ids,
        },
      },
      data: {
        status: input.status,
        updatedAt: new Date(),
      },
    })

    // Revalidate cache tags
    revalidateTag("stock-requests")
    revalidateTag("stock-request-status-counts")

    return {
      success: `Successfully updated ${input.ids.length} stock request${
        input.ids.length > 1 ? "s" : ""
      }`,
    }
  } catch (error) {
    console.error("Error updating stock request status:", error)
    return {
      error: "Failed to update stock request status",
    }
  }
}

export async function deleteStockRequests(input: DeleteStockRequestsSchema) {
  await requirePermission("stock-requests:create")

  const session = await auth()
  if (!session?.user?.id) {
    return {
      error: "Unauthorized. Please log in.",
    }
  }

  const isWarehouse = await hasPermission(
    session.user.id,
    "dashboard:warehouse:access"
  )
  if (!isWarehouse) {
    return {
      error: "Unauthorized. Only warehouse staff can delete stock requests.",
    }
  }

  try {
    // Get user's managed warehouse for cache invalidation
    const userWithWarehouse = await db.user.findUnique({
      where: { id: session.user.id },
      include: { managedWarehouse: true },
    })

    // First check if all requests are in CANCELLED status
    const stockRequests = await db.stockRequest.findMany({
      where: {
        id: {
          in: input.ids,
        },
      },
      select: {
        id: true,
        status: true,
      },
    })

    const nonCancelledRequests = stockRequests.filter(
      (request) => request.status !== "CANCELLED"
    )

    if (nonCancelledRequests.length > 0) {
      return {
        error: "Only cancelled stock requests can be deleted.",
      }
    }

    await db.stockRequest.deleteMany({
      where: {
        id: {
          in: input.ids,
        },
      },
    })

    // Revalidate cache tags
    revalidateTag("stock-requests")
    revalidateTag("stock-request-status-counts")
    revalidateTag("stock-request-priority-counts")
    revalidateTag("stock-request-source-type-counts")

    // Add warehouse-specific cache invalidation if user manages a warehouse
    if (userWithWarehouse?.managedWarehouse) {
      revalidateTag(
        `warehouse-${userWithWarehouse.managedWarehouse.id}-incoming-requests`
      )
      revalidateTag(
        `warehouse-${userWithWarehouse.managedWarehouse.id}-outgoing-requests`
      )
    }

    return {
      success: `Successfully deleted ${input.ids.length} stock request${
        input.ids.length > 1 ? "s" : ""
      }`,
    }
  } catch (error) {
    console.error("Error deleting stock requests:", error)
    return {
      error: "Failed to delete stock requests",
    }
  }
}

export async function cancelStockRequest(input: CancelStockRequestSchema) {
  await requirePermission("stock-requests:create")

  const session = await auth()
  if (!session?.user?.id) {
    return {
      error: "Unauthorized. Please log in.",
    }
  }

  const isWarehouse = await hasPermission(
    session.user.id,
    "dashboard:warehouse:access"
  )
  if (!isWarehouse) {
    return {
      error: "Unauthorized. Only warehouse staff can cancel stock requests.",
    }
  }

  try {
    // Get user's managed warehouse for cache invalidation
    const userWithWarehouse = await db.user.findUnique({
      where: { id: session.user.id },
      include: { managedWarehouse: true },
    })

    // Check if request can be cancelled (only PENDING or REVIEWING)
    const stockRequest = await db.stockRequest.findUnique({
      where: {
        id: input.id,
      },
      select: {
        id: true,
        status: true,
      },
    })

    if (!stockRequest) {
      return {
        error: "Stock request not found.",
      }
    }

    if (
      stockRequest.status !== "PENDING" &&
      stockRequest.status !== "REVIEWING"
    ) {
      return {
        error: "Only pending or reviewing stock requests can be cancelled.",
      }
    }

    await db.stockRequest.update({
      where: {
        id: input.id,
      },
      data: {
        status: "CANCELLED",
        updatedAt: new Date(),
      },
    })

    // Revalidate cache tags
    revalidateTag("stock-requests")
    revalidateTag("stock-request-status-counts")
    revalidateTag("stock-request-priority-counts")
    revalidateTag("stock-request-source-type-counts")

    // Add warehouse-specific cache invalidation if user manages a warehouse
    if (userWithWarehouse?.managedWarehouse) {
      revalidateTag(
        `warehouse-${userWithWarehouse.managedWarehouse.id}-incoming-requests`
      )
      revalidateTag(
        `warehouse-${userWithWarehouse.managedWarehouse.id}-outgoing-requests`
      )
    }

    return {
      success: "Successfully cancelled stock request",
    }
  } catch (error) {
    console.error("Error cancelling stock request:", error)
    return {
      error: "Failed to cancel stock request",
    }
  }
}

// =============================================================================
// WAREHOUSE INCOMING STOCK REQUEST ACTIONS
// =============================================================================

export async function reviewStockRequest(requestId: string) {
  await requirePermission("stock-requests:approve")

  try {
    const session = await auth()

    if (!session?.user?.id) {
      return {
        success: false,
        message: "Not authenticated",
      }
    }

    // Check if user is admin or warehouse manager
    const isAdmin = await hasPermission(
      session.user.id,
      "dashboard:admin:access"
    )
    const isManager = await hasPermission(
      session.user.id,
      "dashboard:warehouse:access"
    )

    if (!isAdmin && !isManager) {
      return {
        success: false,
        message: "Insufficient permissions",
      }
    }

    // Get the request to verify details
    const request = await db.stockRequest.findUnique({
      where: { id: requestId },
      include: {
        requestingWarehouse: true,
        sourceWarehouse: true,
        requester: true,
      },
    })

    if (!request) {
      return {
        success: false,
        message: "Request not found",
      }
    }

    let userWarehouse = null

    // For warehouse managers, verify warehouse assignment and request routing
    if (!isAdmin) {
      // Get user's managed warehouse
      const userWithWarehouse = await db.user.findUnique({
        where: { id: session.user.id },
        include: { managedWarehouse: true },
      })

      if (!userWithWarehouse?.managedWarehouse) {
        return {
          success: false,
          message: "You are not assigned to manage any warehouse",
        }
      }

      userWarehouse = userWithWarehouse.managedWarehouse

      // Verify this request is FROM another warehouse TO this user's warehouse (incoming)
      if (request.sourceWarehouseId !== userWarehouse.id) {
        return {
          success: false,
          message: "You can only review requests sent to your warehouse",
        }
      }
    }

    // Verify request is in PENDING status
    if (request.status !== "PENDING") {
      return {
        success: false,
        message: "Can only review pending requests",
      }
    }

    await db.stockRequest.update({
      where: { id: requestId },
      data: {
        status: "REVIEWING",
        reviewedBy: session.user.id,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      },
    })

    // Invalidate cache
    revalidateTag("stock-requests")
    if (userWarehouse) {
      revalidateTag(`warehouse-${userWarehouse.id}-incoming-requests`)
    }
    revalidateTag("stock-request-status-counts")
    revalidateTag("stock-request-priority-counts")
    revalidateTag("stock-request-source-type-counts")

    return {
      success: true,
      message: "Request is now under review",
    }
  } catch (error) {
    console.error("Error reviewing stock request:", error)
    return {
      success: false,
      message: "Failed to review request",
    }
  }
}

export async function approveStockRequest(requestId: string) {
  await requirePermission("stock-requests:approve")

  try {
    const session = await auth()

    if (!session?.user?.id) {
      return {
        success: false,
        message: "Not authenticated",
      }
    }

    // Check if user is admin or warehouse manager
    const isAdmin = await hasPermission(
      session.user.id,
      "dashboard:admin:access"
    )
    const isManager = await hasPermission(
      session.user.id,
      "dashboard:warehouse:access"
    )

    if (!isAdmin && !isManager) {
      return {
        success: false,
        message: "Insufficient permissions",
      }
    }

    // Get the request to verify details
    const request = await db.stockRequest.findUnique({
      where: { id: requestId },
      include: {
        requestingWarehouse: true,
        sourceWarehouse: true,
        requester: true,
      },
    })

    if (!request) {
      return {
        success: false,
        message: "Request not found",
      }
    }

    let userWarehouse = null

    // For warehouse managers, verify warehouse assignment and request routing
    if (!isAdmin) {
      // Get user's managed warehouse
      const userWithWarehouse = await db.user.findUnique({
        where: { id: session.user.id },
        include: { managedWarehouse: true },
      })

      if (!userWithWarehouse?.managedWarehouse) {
        return {
          success: false,
          message: "You are not assigned to manage any warehouse",
        }
      }

      userWarehouse = userWithWarehouse.managedWarehouse

      // Verify this request is FROM another warehouse TO this user's warehouse (incoming)
      if (request.sourceWarehouseId !== userWarehouse.id) {
        return {
          success: false,
          message: "You can only approve requests sent to your warehouse",
        }
      }
    }

    // Verify request is in REVIEWING status
    if (request.status !== "REVIEWING") {
      return {
        success: false,
        message: "Request must be under review before approval",
      }
    }

    await db.stockRequest.update({
      where: { id: requestId },
      data: {
        status: "APPROVED",
        approvedBy: session.user.id,
        approvedAt: new Date(),
        updatedAt: new Date(),
      },
    })

    // Invalidate cache
    revalidateTag("stock-requests")
    if (userWarehouse) {
      revalidateTag(`warehouse-${userWarehouse.id}-incoming-requests`)
    }
    revalidateTag("stock-request-status-counts")
    revalidateTag("stock-request-priority-counts")
    revalidateTag("stock-request-source-type-counts")

    return {
      success: true,
      message: "Request approved successfully",
    }
  } catch (error) {
    console.error("Error approving stock request:", error)
    return {
      success: false,
      message: "Failed to approve request",
    }
  }
}

export async function rejectStockRequest(
  requestId: string,
  rejectionReason: string
) {
  await requirePermission("stock-requests:approve")

  try {
    const session = await auth()

    if (!session?.user?.id) {
      return {
        success: false,
        message: "Not authenticated",
      }
    }

    // Check if user is admin or warehouse manager
    const isAdmin = await hasPermission(
      session.user.id,
      "dashboard:admin:access"
    )
    const isManager = await hasPermission(
      session.user.id,
      "dashboard:warehouse:access"
    )

    if (!isAdmin && !isManager) {
      return {
        success: false,
        message: "Insufficient permissions",
      }
    }

    // Get the request to verify it's sent to this user's warehouse
    const request = await db.stockRequest.findUnique({
      where: { id: requestId },
      include: {
        requestingWarehouse: true,
        sourceWarehouse: true,
        requester: true,
      },
    })

    if (!request) {
      return {
        success: false,
        message: "Request not found",
      }
    }

    let userWarehouse = null

    // For warehouse managers, verify warehouse assignment and request routing
    if (!isAdmin) {
      // Get user's managed warehouse
      const userWithWarehouse = await db.user.findUnique({
        where: { id: session.user.id },
        include: { managedWarehouse: true },
      })

      if (!userWithWarehouse?.managedWarehouse) {
        return {
          success: false,
          message: "You are not assigned to manage any warehouse",
        }
      }

      userWarehouse = userWithWarehouse.managedWarehouse

      // Verify this request is FROM another warehouse TO this user's warehouse (incoming)
      if (request.sourceWarehouseId !== userWarehouse.id) {
        return {
          success: false,
          message: "You can only reject requests sent to your warehouse",
        }
      }
    }

    // Verify request is in valid status for rejection
    const validStatuses = ["PENDING", "REVIEWING"]
    if (!validStatuses.includes(request.status)) {
      return {
        success: false,
        message: "Can only reject pending or reviewing requests",
      }
    }

    await db.stockRequest.update({
      where: { id: requestId },
      data: {
        status: "REJECTED",
        rejectionReason,
        reviewedBy: session.user.id,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      },
    })

    // Invalidate cache
    revalidateTag("stock-requests")
    if (userWarehouse) {
      revalidateTag(`warehouse-${userWarehouse.id}-incoming-requests`)
    }
    revalidateTag("stock-request-status-counts")
    revalidateTag("stock-request-priority-counts")
    revalidateTag("stock-request-source-type-counts")

    return {
      success: true,
      message: "Request rejected successfully",
    }
  } catch (error) {
    console.error("Error rejecting stock request:", error)
    return {
      success: false,
      message: "Failed to reject request",
    }
  }
}

export async function fulfillStockRequest(requestId: string) {
  await requirePermission("stock-requests:approve")

  try {
    const session = await auth()

    if (!session?.user?.id) {
      return {
        success: false,
        message: "Not authenticated",
      }
    }

    // Check if user is admin or warehouse manager
    const isAdmin = await hasPermission(
      session.user.id,
      "dashboard:admin:access"
    )
    const isManager = await hasPermission(
      session.user.id,
      "dashboard:warehouse:access"
    )

    if (!isAdmin && !isManager) {
      return {
        success: false,
        message: "Insufficient permissions",
      }
    }

    // Get the request to verify it's sent to this user's warehouse
    const request = await db.stockRequest.findUnique({
      where: { id: requestId },
      include: {
        requestingWarehouse: true,
        sourceWarehouse: true,
        requester: true,
      },
    })

    if (!request) {
      return {
        success: false,
        message: "Request not found",
      }
    }

    let userWarehouse = null

    // For warehouse managers, verify warehouse assignment and request routing
    if (!isAdmin) {
      // Get user's managed warehouse
      const userWithWarehouse = await db.user.findUnique({
        where: { id: session.user.id },
        include: { managedWarehouse: true },
      })

      if (!userWithWarehouse?.managedWarehouse) {
        return {
          success: false,
          message: "You are not assigned to manage any warehouse",
        }
      }

      userWarehouse = userWithWarehouse.managedWarehouse

      // Verify this request is FROM another warehouse TO this user's warehouse (incoming)
      if (request.sourceWarehouseId !== userWarehouse.id) {
        return {
          success: false,
          message: "You can only fulfill requests sent to your warehouse",
        }
      }
    }

    // Verify request is in APPROVED or PARTIALLY_APPROVED status
    if (
      request.status !== "APPROVED" &&
      request.status !== "PARTIALLY_APPROVED"
    ) {
      return {
        success: false,
        message: "Can only fulfill approved or partially approved requests",
      }
    }

    await db.stockRequest.update({
      where: { id: requestId },
      data: {
        status: "FULFILLING",
        fulfilledBy: session.user.id,
        fulfilledAt: new Date(),
        updatedAt: new Date(),
      },
    })

    // Invalidate cache
    revalidateTag("stock-requests")
    if (userWarehouse) {
      revalidateTag(`warehouse-${userWarehouse.id}-incoming-requests`)
    }
    revalidateTag("stock-request-status-counts")
    revalidateTag("stock-request-priority-counts")
    revalidateTag("stock-request-source-type-counts")

    return {
      success: true,
      message: "Request fulfillment started",
    }
  } catch (error) {
    console.error("Error fulfilling stock request:", error)
    return {
      success: false,
      message: "Failed to fulfill request",
    }
  }
}

export async function partialApproveStockRequest(
  requestId: string,
  itemApprovals: Array<{ itemId: number; approvedQuantity: number }>
) {
  await requirePermission("stock-requests:approve")

  try {
    const session = await auth()

    if (!session?.user?.id) {
      return {
        success: false,
        message: "Not authenticated",
      }
    }

    // Check if user is admin or warehouse manager
    const isAdmin = await hasPermission(
      session.user.id,
      "dashboard:admin:access"
    )
    const isManager = await hasPermission(
      session.user.id,
      "dashboard:warehouse:access"
    )

    if (!isAdmin && !isManager) {
      return {
        success: false,
        message: "Insufficient permissions",
      }
    }

    // Get the request to verify details
    const request = await db.stockRequest.findUnique({
      where: { id: requestId },
      include: {
        requestingWarehouse: true,
        sourceWarehouse: true,
        requester: true,
        items: true,
      },
    })

    if (!request) {
      return {
        success: false,
        message: "Request not found",
      }
    }

    let userWarehouse = null

    // For warehouse managers, verify warehouse assignment and request routing
    if (!isAdmin) {
      // Get user's managed warehouse
      const userWithWarehouse = await db.user.findUnique({
        where: { id: session.user.id },
        include: { managedWarehouse: true },
      })

      if (!userWithWarehouse?.managedWarehouse) {
        return {
          success: false,
          message: "You are not assigned to manage any warehouse",
        }
      }

      userWarehouse = userWithWarehouse.managedWarehouse

      // Verify this request is FROM another warehouse TO this user's warehouse (incoming)
      if (request.sourceWarehouseId !== userWarehouse.id) {
        return {
          success: false,
          message: "You can only approve requests sent to your warehouse",
        }
      }
    }

    // Verify request is in REVIEWING status
    if (request.status !== "REVIEWING") {
      return {
        success: false,
        message: "Request must be under review before approval",
      }
    }

    // Process transaction for partial approval
    await db.$transaction(async (tx) => {
      // Update each item with approved quantities
      for (const approval of itemApprovals) {
        await tx.stockRequestItem.update({
          where: { id: approval.itemId },
          data: { approvedQuantity: approval.approvedQuantity },
        })
      }

      // Determine if it's fully approved or partially approved
      const totalRequested = request.items.reduce(
        (sum, item) => sum + item.requestedQuantity,
        0
      )
      const totalApproved = itemApprovals.reduce(
        (sum, approval) => sum + approval.approvedQuantity,
        0
      )

      const newStatus =
        totalApproved === totalRequested ? "APPROVED" : "PARTIALLY_APPROVED"

      // Update the main request
      await tx.stockRequest.update({
        where: { id: requestId },
        data: {
          status: newStatus,
          approvedBy: session.user.id,
          approvedAt: new Date(),
          updatedAt: new Date(),
        },
      })
    }, STOCK_REQUEST_TX_OPTIONS)

    // Invalidate cache
    revalidateTag("stock-requests")
    if (userWarehouse) {
      revalidateTag(`warehouse-${userWarehouse.id}-incoming-requests`)
    }
    revalidateTag("stock-request-status-counts")
    revalidateTag("stock-request-priority-counts")
    revalidateTag("stock-request-source-type-counts")

    return {
      success: true,
      message: "Request partially approved successfully",
    }
  } catch (error) {
    console.error("Error partially approving stock request:", error)
    return {
      success: false,
      message: "Failed to approve request",
    }
  }
}

export async function completeStockRequest(requestId: string) {
  await requirePermission("stock-requests:approve")

  try {
    const session = await auth()

    if (!session?.user?.id) {
      return {
        success: false,
        message: "Not authenticated",
      }
    }

    // Check if user is admin or warehouse manager
    const isAdmin = await hasPermission(
      session.user.id,
      "dashboard:admin:access"
    )
    const isManager = await hasPermission(
      session.user.id,
      "dashboard:warehouse:access"
    )

    if (!isAdmin && !isManager) {
      return {
        success: false,
        message: "Insufficient permissions",
      }
    }

    // Get the request with all items for stock movement
    const request = await db.stockRequest.findUnique({
      where: { id: requestId },
      include: {
        requestingWarehouse: true,
        sourceWarehouse: true,
        requester: true,
        items: {
          include: {
            productVariantAssignment: true,
          },
        },
      },
    })

    if (!request) {
      return {
        success: false,
        message: "Request not found",
      }
    }

    let userWarehouse = null

    // For warehouse managers, verify warehouse assignment and request routing
    if (!isAdmin) {
      // Get user's managed warehouse
      const userWithWarehouse = await db.user.findUnique({
        where: { id: session.user.id },
        include: { managedWarehouse: true },
      })

      if (!userWithWarehouse?.managedWarehouse) {
        return {
          success: false,
          message: "You are not assigned to manage any warehouse",
        }
      }

      userWarehouse = userWithWarehouse.managedWarehouse

      // Verify this request is FROM another warehouse TO this user's warehouse (incoming)
      if (request.sourceWarehouseId !== userWarehouse.id) {
        return {
          success: false,
          message: "You can only complete requests sent to your warehouse",
        }
      }
    }

    // Verify request is in FULFILLING status
    if (request.status !== "FULFILLING") {
      return {
        success: false,
        message: "Can only complete requests that are being fulfilled",
      }
    }

    // Start transaction for stock movements
    const mainWarehouseId = await getMainWarehouseId()

    await db.$transaction(async (tx) => {
      // 1. Update request status
      await tx.stockRequest.update({
        where: { id: requestId },
        data: {
          status: "COMPLETED",
          updatedAt: new Date(),
        },
      })

      // 2. Process stock movements for each item
      for (const item of request.items) {
        const approvedQty = item.approvedQuantity || item.requestedQuantity

        if (approvedQty > 0) {
          // Check if source is main stock or warehouse
          if (request.sourceType === "MAIN_STOCK") {
            // Transfer from main stock to requesting warehouse

            // CRITICAL: Check main stock availability before decrementing
            const currentMainStock = await tx.warehouseStock.findUnique({
              where: {
                warehouseId_productVariantAssignmentId: {
                  warehouseId: mainWarehouseId,
                  productVariantAssignmentId: item.productVariantAssignmentId,
                },
              },
            })

            if (currentMainStock) {
              const availableMainStock =
                currentMainStock.quantity - currentMainStock.reservedQuantity
              if (availableMainStock < approvedQty) {
                throw new Error(
                  `Insufficient main stock for ${item.productVariantAssignment.id}. Available: ${availableMainStock}, Requested: ${approvedQty}`
                )
              }
            }

            // 1. Reduce main stock
            await tx.warehouseStock.upsert({
              where: {
                warehouseId_productVariantAssignmentId: {
                  warehouseId: mainWarehouseId,
                  productVariantAssignmentId: item.productVariantAssignmentId,
                },
              },
              update: {
                quantity: {
                  decrement: approvedQty,
                },
              },
              create: {
                warehouseId: mainWarehouseId,
                productVariantAssignmentId: item.productVariantAssignmentId,
                quantity: -approvedQty, // This will be negative, indicating shortage
              },
            })

            // 2. Increase requesting warehouse stock
            await tx.warehouseStock.upsert({
              where: {
                warehouseId_productVariantAssignmentId: {
                  warehouseId: request.requestingWarehouseId,
                  productVariantAssignmentId: item.productVariantAssignmentId,
                },
              },
              update: {
                quantity: {
                  increment: approvedQty,
                },
              },
              create: {
                warehouseId: request.requestingWarehouseId,
                productVariantAssignmentId: item.productVariantAssignmentId,
                quantity: approvedQty,
              },
            })

            // 3. Create stock movement record
            await tx.stockMovement.create({
              data: {
                type: "TRANSFER",
                productVariantAssignmentId: item.productVariantAssignmentId,
                quantity: approvedQty,
                fromLocation: "WAREHOUSE",
                fromWarehouseId: mainWarehouseId,
                toLocation: "WAREHOUSE",
                toWarehouseId: request.requestingWarehouseId,
                userId: session.user.id,
                notes: `Stock request fulfillment: ${request.requestNumber}`,
              },
            })
          } else if (
            request.sourceType === "WAREHOUSE" &&
            request.sourceWarehouseId
          ) {
            // Transfer from source warehouse to requesting warehouse

            // CRITICAL: Check source warehouse stock availability before decrementing
            const sourceStock = await tx.warehouseStock.findUnique({
              where: {
                warehouseId_productVariantAssignmentId: {
                  warehouseId: request.sourceWarehouseId,
                  productVariantAssignmentId: item.productVariantAssignmentId,
                },
              },
            })

            const availableSourceStock =
              (sourceStock?.quantity ?? 0) -
              (sourceStock?.reservedQuantity ?? 0)
            if (availableSourceStock < approvedQty) {
              throw new Error(
                `Insufficient stock in source warehouse. Available: ${availableSourceStock}, Requested: ${approvedQty}`
              )
            }

            // 1. Reduce source warehouse stock
            await tx.warehouseStock.update({
              where: {
                warehouseId_productVariantAssignmentId: {
                  warehouseId: request.sourceWarehouseId,
                  productVariantAssignmentId: item.productVariantAssignmentId,
                },
              },
              data: {
                quantity: {
                  decrement: approvedQty,
                },
              },
            })

            // 2. Increase requesting warehouse stock
            await tx.warehouseStock.upsert({
              where: {
                warehouseId_productVariantAssignmentId: {
                  warehouseId: request.requestingWarehouseId,
                  productVariantAssignmentId: item.productVariantAssignmentId,
                },
              },
              update: {
                quantity: {
                  increment: approvedQty,
                },
              },
              create: {
                warehouseId: request.requestingWarehouseId,
                productVariantAssignmentId: item.productVariantAssignmentId,
                quantity: approvedQty,
              },
            })

            // 3. Create stock movement record
            await tx.stockMovement.create({
              data: {
                type: "TRANSFER",
                productVariantAssignmentId: item.productVariantAssignmentId,
                quantity: approvedQty,
                fromLocation: "WAREHOUSE",
                fromWarehouseId: request.sourceWarehouseId,
                toLocation: "WAREHOUSE",
                toWarehouseId: request.requestingWarehouseId,
                userId: session.user.id,
                notes: `Stock request fulfillment: ${request.requestNumber}`,
              },
            })
          }
        }
      }
    }, STOCK_REQUEST_TX_OPTIONS)

    // Invalidate cache - comprehensive revalidation
    revalidateTag("stock-requests")
    revalidateTag("stock-request-by-id")
    revalidateTag("stock-request-timeline")
    if (userWarehouse) {
      revalidateTag(`warehouse-${userWarehouse.id}-incoming-requests`)
      revalidateTag(`warehouse-${userWarehouse.id}-stock`)
    }
    revalidateTag(
      `warehouse-${request.requestingWarehouseId}-outgoing-requests`
    )
    revalidateTag(`warehouse-${request.requestingWarehouseId}-stock`)
    revalidateTag("stock-request-status-counts")
    revalidateTag("stock-request-priority-counts")
    revalidateTag("stock-request-source-type-counts")
    revalidateTag("warehouse-stock")
    revalidateTag("main-stock")

    return {
      success: true,
      message: "Request completed successfully and stock transferred",
    }
  } catch (error) {
    console.error("Error completing stock request:", error)
    return {
      success: false,
      message: "Failed to complete request",
    }
  }
}
