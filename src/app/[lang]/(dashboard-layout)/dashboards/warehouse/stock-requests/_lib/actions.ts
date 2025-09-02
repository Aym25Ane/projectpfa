"use server"

import { revalidateTag } from "next/cache"
import { db } from "@/lib/prisma"
import type { 
  DeleteStockRequestsSchema, 
  UpdateStockRequestStatusSchema 
} from "./validations"

export async function updateStockRequestStatus(
  input: UpdateStockRequestStatusSchema
) {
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
  try {
    // First delete related stock request items
    await db.stockRequestItem.deleteMany({
      where: {
        requestId: {
          in: input.ids,
        },
      },
    })

    // Then delete the stock requests
    await db.stockRequest.deleteMany({
      where: {
        id: {
          in: input.ids,
        },
      },
    })

    revalidateTag("stock-requests")
    revalidateTag("stock-request-status-counts")
    revalidateTag("stock-request-priority-counts")
    revalidateTag("stock-request-source-type-counts")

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
