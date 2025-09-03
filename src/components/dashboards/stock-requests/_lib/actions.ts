"use server"

import { revalidateTag } from "next/cache"
import { auth } from "@/auth"
import { db } from "@/lib/prisma"
import type { 
  DeleteStockRequestsSchema, 
  UpdateStockRequestStatusSchema,
  ReviewStockRequestSchema,
  FulfillStockRequestSchema,
  UpdateStockRequestItemsSchema
} from "./validations"

// Helper function to verify admin access
async function verifyAdminAccess() {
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

    await db.stockRequest.updateMany({
      where: {
        id: {
          in: input.ids,
        },
        status: "APPROVED", // Can only fulfill approved requests
      },
      data: {
        status: "COMPLETED",
        reviewedBy: adminId,
        fulfilledAt: new Date(),
        adminNotes: input.adminNotes,
        updatedAt: new Date(),
      },
    })

    revalidateTag("admin-stock-requests")
    revalidateTag("admin-stock-request-status-counts")

    return {
      success: `Successfully fulfilled ${input.ids.length} stock request${
        input.ids.length > 1 ? "s" : ""
      }`,
    }
  } catch (error) {
    console.error("Error fulfilling stock requests:", error)
    return {
      error: "Failed to fulfill stock requests",
    }
  }
}

export async function updateStockRequestItems(input: UpdateStockRequestItemsSchema) {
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
    stockRequestsToDelete.forEach(request => {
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

    // Then delete related notifications
    await db.stockRequestNotification.deleteMany({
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
    affectedWarehouses.forEach(warehouseId => {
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
