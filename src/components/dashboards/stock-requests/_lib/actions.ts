"use server"

import { revalidateTag } from "next/cache"
import { auth } from "@/auth"

import type {
  DeleteStockRequestsSchema,
  FulfillStockRequestSchema,
  ReviewStockRequestSchema,
  UpdateStockRequestItemsSchema,
  UpdateStockRequestStatusSchema,
} from "./validations"

import { requirePermission } from "@/lib/authorize"
import { getMainWarehouseId } from "@/lib/main-warehouse"
import { db } from "@/lib/prisma"

const STOCK_REQUEST_TX_OPTIONS = {
  maxWait: 10000,
  timeout: 60000,
} as const

// Helper function to verify admin access
async function verifyAdminAccess() {
  await requirePermission("stock-requests:approve")

  const session = await auth()
  if (!session?.user?.id) {
    throw new Error("Not authenticated")
  }

  // TODO: Add proper admin role check
  // const user = await getUserById(session.user.id)
  // if (!user || user.role !== "ADMIN") {
  //   throw new Error("Unauthorized - Admin access required")
  // }

  return session.user.id
}

export async function updateStockRequestStatus(
  input: UpdateStockRequestStatusSchema
) {
  try {
    const adminId = await verifyAdminAccess()

    // Prevent direct status change to COMPLETED - must use fulfillStockRequests for proper stock transfer
    if (input.status === "COMPLETED") {
      return {
        error:
          "Cannot set status to COMPLETED directly. Use the 'Mark Complete' or 'Fulfill' action to ensure proper stock transfer.",
      }
    }

    await db.stockRequest.updateMany({
      where: {
        id: {
          in: input.ids,
        },
      },
      data: {
        status: input.status,
        reviewedBy: adminId,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      },
    })

    revalidateTag("admin-stock-requests")
    revalidateTag("admin-stock-request-status-counts")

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

export async function reviewStockRequests(input: ReviewStockRequestSchema) {
  try {
    const adminId = await verifyAdminAccess()

    await db.stockRequest.updateMany({
      where: {
        id: {
          in: input.ids,
        },
      },
      data: {
        status: input.status,
        reviewedBy: adminId,
        reviewedAt: new Date(),
        adminNotes: input.adminNotes,
        updatedAt: new Date(),
      },
    })

    revalidateTag("admin-stock-requests")
    revalidateTag("admin-stock-request-status-counts")

    return {
      success: `Successfully ${input.status.toLowerCase()} ${input.ids.length} stock request${
        input.ids.length > 1 ? "s" : ""
      }`,
    }
  } catch (error) {
    console.error("Error reviewing stock requests:", error)
    return {
      error: "Failed to review stock requests",
    }
  }
}

export async function fulfillStockRequests(input: FulfillStockRequestSchema) {
  try {
    const adminId = await verifyAdminAccess()

    // Get all the requests with their items for stock movement
    const stockRequests = await db.stockRequest.findMany({
      where: {
        id: {
          in: input.ids,
        },
        status: {
          in: ["APPROVED", "PARTIALLY_APPROVED", "FULFILLING"], // Can fulfill approved or fulfilling requests
        },
      },
      include: {
        requestingWarehouse: true,
        sourceWarehouse: true,
        items: {
          include: {
            productVariantAssignment: true,
          },
        },
      },
    })

    if (stockRequests.length === 0) {
      return {
        error:
          "No valid requests found. Requests must be in APPROVED, PARTIALLY_APPROVED, or FULFILLING status.",
      }
    }

    let successCount = 0
    let errorCount = 0
    const mainWarehouseId = await getMainWarehouseId()

    // Process each request individually to handle stock transfers
    for (const request of stockRequests) {
      try {
        await db.$transaction(async (tx) => {
          // 1. Update request status
          await tx.stockRequest.update({
            where: { id: request.id },
            data: {
              status: "COMPLETED",
              fulfilledBy: adminId,
              fulfilledAt: new Date(),
              adminNotes: input.adminNotes,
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

                // 1. Reduce main stock
                await tx.warehouseStock.upsert({
                  where: {
                    warehouseId_productVariantAssignmentId: {
                      warehouseId: mainWarehouseId,
                      productVariantAssignmentId:
                        item.productVariantAssignmentId,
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
                      productVariantAssignmentId:
                        item.productVariantAssignmentId,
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
                    userId: adminId,
                    notes: `Stock request fulfillment: ${request.requestNumber}`,
                  },
                })
              } else if (
                request.sourceType === "WAREHOUSE" &&
                request.sourceWarehouseId
              ) {
                // Transfer from source warehouse to requesting warehouse

                // 1. Reduce source warehouse stock
                await tx.warehouseStock.update({
                  where: {
                    warehouseId_productVariantAssignmentId: {
                      warehouseId: request.sourceWarehouseId,
                      productVariantAssignmentId:
                        item.productVariantAssignmentId,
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
                      productVariantAssignmentId:
                        item.productVariantAssignmentId,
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
                    userId: adminId,
                    notes: `Stock request fulfillment: ${request.requestNumber}`,
                  },
                })
              }
            }
          }
        }, STOCK_REQUEST_TX_OPTIONS)

        successCount++

        // Invalidate warehouse-specific caches
        revalidateTag(
          `warehouse-${request.requestingWarehouseId}-outgoing-requests`
        )
        revalidateTag(`warehouse-${request.requestingWarehouseId}-stock`)
        if (request.sourceWarehouseId) {
          revalidateTag(
            `warehouse-${request.sourceWarehouseId}-incoming-requests`
          )
          revalidateTag(`warehouse-${request.sourceWarehouseId}-stock`)
        }
      } catch (requestError) {
        console.error(`Error fulfilling request ${request.id}:`, requestError)
        errorCount++
      }
    }

    // Invalidate cache tags - comprehensive revalidation
    revalidateTag("admin-stock-requests")
    revalidateTag("admin-stock-request-status-counts")
    revalidateTag("stock-requests")
    revalidateTag("stock-request-by-id")
    revalidateTag("stock-request-timeline")
    revalidateTag("stock-request-status-counts")
    revalidateTag("warehouse-stock")
    revalidateTag("main-stock")

    if (errorCount > 0 && successCount > 0) {
      return {
        success: `Fulfilled ${successCount} request(s), ${errorCount} failed`,
      }
    } else if (errorCount > 0 && successCount === 0) {
      return {
        error: `Failed to fulfill ${errorCount} request(s)`,
      }
    }

    return {
      success: `Successfully fulfilled ${successCount} stock request${
        successCount > 1 ? "s" : ""
      } and transferred stock`,
    }
  } catch (error) {
    console.error("Error fulfilling stock requests:", error)
    return {
      error: "Failed to fulfill stock requests",
    }
  }
}

export async function updateStockRequestItems(
  input: UpdateStockRequestItemsSchema
) {
  try {
    const adminId = await verifyAdminAccess()

    // Update the individual items
    for (const item of input.items) {
      await db.stockRequestItem.update({
        where: {
          id: parseInt(item.id),
        },
        data: {
          approvedQuantity: item.approvedQuantity,
        },
      })
    }

    // Update the main request
    await db.stockRequest.update({
      where: {
        id: input.requestId,
      },
      data: {
        reviewedBy: adminId,
        reviewedAt: new Date(),
        adminNotes: input.adminNotes,
        updatedAt: new Date(),
      },
    })

    revalidateTag("admin-stock-requests")

    return {
      success: `Successfully updated quantities for ${input.items.length} item${
        input.items.length > 1 ? "s" : ""
      }`,
    }
  } catch (error) {
    console.error("Error updating stock request items:", error)
    return {
      error: "Failed to update item quantities",
    }
  }
}

export async function deleteStockRequests(input: DeleteStockRequestsSchema) {
  try {
    await verifyAdminAccess()

    // Get the stock requests to be deleted to find affected warehouses
    const stockRequestsToDelete = await db.stockRequest.findMany({
      where: {
        id: {
          in: input.ids,
        },
      },
      select: {
        id: true,
        requestingWarehouseId: true,
        sourceWarehouseId: true,
      },
    })

    // Collect unique warehouse IDs that will be affected
    const affectedWarehouses = new Set<number>()
    stockRequestsToDelete.forEach((request) => {
      if (request.requestingWarehouseId) {
        affectedWarehouses.add(request.requestingWarehouseId)
      }
      if (request.sourceWarehouseId) {
        affectedWarehouses.add(request.sourceWarehouseId)
      }
    })

    // First delete related stock request items
    await db.stockRequestItem.deleteMany({
      where: {
        requestId: {
          in: input.ids,
        },
      },
    })

    // Finally delete the stock requests
    await db.stockRequest.deleteMany({
      where: {
        id: {
          in: input.ids,
        },
      },
    })

    // Invalidate admin cache tags
    revalidateTag("admin-stock-requests")
    revalidateTag("admin-stock-request-status-counts")
    revalidateTag("admin-stock-request-priority-counts")
    revalidateTag("admin-stock-request-source-type-counts")

    // Invalidate general cache tags
    revalidateTag("stock-requests")
    revalidateTag("stock-request-status-counts")
    revalidateTag("stock-request-priority-counts")
    revalidateTag("stock-request-source-type-counts")

    // Invalidate warehouse-specific cache tags for all affected warehouses
    affectedWarehouses.forEach((warehouseId) => {
      // Outgoing requests cache (requests the warehouse made)
      revalidateTag(`warehouse-${warehouseId}-outgoing-requests`)
      // Incoming requests cache (requests TO the warehouse)
      revalidateTag(`warehouse-${warehouseId}-incoming-requests`)
    })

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
