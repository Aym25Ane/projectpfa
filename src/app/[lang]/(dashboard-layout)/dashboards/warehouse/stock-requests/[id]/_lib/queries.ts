import { cache } from "react"
import { unstable_cache } from "next/cache"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

// Get stock request by ID with all related data
const getStockRequestByIdCached = cache(
  unstable_cache(
    async (requestId: string) => {
      try {
        const stockRequest = await db.stockRequest.findUnique({
          where: {
            id: requestId,
          },
          include: {
            requester: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
            requestingWarehouse: {
              select: {
                id: true,
                name: true,
                address: true,
                city: true,
              },
            },
            sourceWarehouse: {
              select: {
                id: true,
                name: true,
                address: true,
                city: true,
              },
            },
            reviewer: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
            approver: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
            fulfiller: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
            items: {
              include: {
                productVariantAssignment: {
                  include: {
                    product: {
                      select: {
                        id: true,
                        name: true,
                        code: true,
                        images: true,
                      },
                    },
                    productVariant: {
                      include: {
                        color: {
                          select: {
                            id: true,
                            name: true,
                            hexCode: true,
                          },
                        },
                        size: {
                          select: {
                            id: true,
                            name: true,
                          },
                        },
                      },
                    },
                  },
                },
              },
              orderBy: {
                createdAt: "asc",
              },
            },
          },
        })

        return stockRequest
      } catch (error) {
        console.error("Error fetching stock request:", error)
        return null
      }
    },
    ["stock-request-by-id"],
    {
      tags: ["stock-requests"],
      revalidate: 30,
    }
  )
)

export async function getStockRequestById(requestId: string) {
  await requirePermission("stock-requests:view")
  return getStockRequestByIdCached(requestId)
}

// Get stock request timeline/history
const getStockRequestTimelineCached = cache(
  unstable_cache(
    async (requestId: string) => {
      try {
        const stockRequest = await db.stockRequest.findUnique({
          where: {
            id: requestId,
          },
          include: {
            requester: {
              select: {
                firstName: true,
                lastName: true,
              },
            },
            reviewer: {
              select: {
                firstName: true,
                lastName: true,
              },
            },
            approver: {
              select: {
                firstName: true,
                lastName: true,
              },
            },
            fulfiller: {
              select: {
                firstName: true,
                lastName: true,
              },
            },
          },
        })

        if (!stockRequest) return []

        // Build timeline events
        const timeline = []

        // Request created
        timeline.push({
          event: "REQUEST_CREATED",
          title: "Request Created",
          description: `Stock request created by ${stockRequest.requester.firstName} ${stockRequest.requester.lastName}`,
          timestamp: stockRequest.createdAt,
          user: `${stockRequest.requester.firstName} ${stockRequest.requester.lastName}`,
          status: "PENDING",
        })

        // Request reviewed
        if (stockRequest.reviewedAt && stockRequest.reviewer) {
          timeline.push({
            event: "REQUEST_REVIEWED",
            title: "Request Reviewed",
            description: `Request reviewed by ${stockRequest.reviewer.firstName} ${stockRequest.reviewer.lastName}`,
            timestamp: stockRequest.reviewedAt,
            user: `${stockRequest.reviewer.firstName} ${stockRequest.reviewer.lastName}`,
            status: "REVIEWING",
          })
        }

        // Request approved
        if (stockRequest.approvedAt && stockRequest.approver) {
          const approvalStatus =
            stockRequest.status === "PARTIALLY_APPROVED"
              ? "PARTIALLY_APPROVED"
              : "APPROVED"
          const approvalTitle =
            stockRequest.status === "PARTIALLY_APPROVED"
              ? "Request Partially Approved"
              : "Request Approved"
          timeline.push({
            event: "REQUEST_APPROVED",
            title: approvalTitle,
            description: `Request ${approvalStatus === "PARTIALLY_APPROVED" ? "partially approved" : "approved"} by ${stockRequest.approver.firstName} ${stockRequest.approver.lastName}`,
            timestamp: stockRequest.approvedAt,
            user: `${stockRequest.approver.firstName} ${stockRequest.approver.lastName}`,
            status: approvalStatus,
          })
        }

        // Request fulfillment started (when status is FULFILLING or was FULFILLING)
        if (
          stockRequest.status === "FULFILLING" ||
          (stockRequest.fulfilledAt && stockRequest.fulfiller)
        ) {
          // If currently fulfilling or completed, show fulfillment started
          if (stockRequest.status === "FULFILLING") {
            timeline.push({
              event: "FULFILLMENT_STARTED",
              title: "Fulfillment Started",
              description: `Stock transfer in progress`,
              timestamp: stockRequest.updatedAt,
              user: "System",
              status: "FULFILLING",
            })
          }
        }

        // Request completed (fulfilled)
        if (
          stockRequest.fulfilledAt &&
          stockRequest.fulfiller &&
          stockRequest.status === "COMPLETED"
        ) {
          timeline.push({
            event: "REQUEST_COMPLETED",
            title: "Request Completed",
            description: `Stock transferred successfully by ${stockRequest.fulfiller.firstName} ${stockRequest.fulfiller.lastName}`,
            timestamp: stockRequest.fulfilledAt,
            user: `${stockRequest.fulfiller.firstName} ${stockRequest.fulfiller.lastName}`,
            status: "COMPLETED",
          })
        }

        // Handle rejected status
        if (stockRequest.status === "REJECTED") {
          timeline.push({
            event: "REQUEST_REJECTED",
            title: "Request Rejected",
            description: stockRequest.rejectionReason || "Request was rejected",
            timestamp: stockRequest.reviewedAt || stockRequest.updatedAt,
            user: stockRequest.reviewer
              ? `${stockRequest.reviewer.firstName} ${stockRequest.reviewer.lastName}`
              : "System",
            status: "REJECTED",
          })
        }

        // Handle cancelled status
        if (stockRequest.status === "CANCELLED") {
          timeline.push({
            event: "REQUEST_CANCELLED",
            title: "Request Cancelled",
            description: "Request was cancelled",
            timestamp: stockRequest.updatedAt,
            user: "System",
            status: "CANCELLED",
          })
        }

        return timeline.sort(
          (a, b) =>
            new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
        )
      } catch (error) {
        console.error("Error fetching stock request timeline:", error)
        return []
      }
    },
    ["stock-request-timeline"],
    {
      tags: ["stock-requests"],
      revalidate: 30,
    }
  )
)

export async function getStockRequestTimeline(requestId: string) {
  await requirePermission("stock-requests:view")
  return getStockRequestTimelineCached(requestId)
}

// Get related stock requests (for suggestions/context)
const getRelatedStockRequestsCached = cache(
  unstable_cache(
    async (requestId: string, limit: number = 5) => {
      try {
        const currentRequest = await db.stockRequest.findUnique({
          where: { id: requestId },
          select: {
            requestingWarehouseId: true,
            sourceType: true,
            sourceWarehouseId: true,
          },
        })

        if (!currentRequest) return []

        const relatedRequests = await db.stockRequest.findMany({
          where: {
            id: { not: requestId },
            OR: [
              { requestingWarehouseId: currentRequest.requestingWarehouseId },
              {
                sourceType: currentRequest.sourceType,
                sourceWarehouseId: currentRequest.sourceWarehouseId,
              },
            ],
          },
          select: {
            id: true,
            requestNumber: true,
            status: true,
            totalItems: true,
            createdAt: true,
            requestingWarehouse: {
              select: {
                name: true,
              },
            },
          },
          orderBy: {
            createdAt: "desc",
          },
          take: limit,
        })

        return relatedRequests
      } catch (error) {
        console.error("Error fetching related stock requests:", error)
        return []
      }
    },
    ["related-stock-requests"],
    {
      tags: ["stock-requests"],
      revalidate: 300, // 5 minutes
    }
  )
)

export async function getRelatedStockRequests(
  requestId: string,
  limit: number = 5
) {
  await requirePermission("stock-requests:view")
  return getRelatedStockRequestsCached(requestId, limit)
}
