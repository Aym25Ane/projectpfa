import { cache } from "react"
import { unstable_cache } from "next/cache"
import { db } from "@/lib/prisma"

// Get stock request by ID with all related data
export const getStockRequestById = cache(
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
                createdAt: 'asc',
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

// Get stock request timeline/history
export const getStockRequestTimeline = cache(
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
          timeline.push({
            event: "REQUEST_APPROVED",
            title: "Request Approved",
            description: `Request approved by ${stockRequest.approver.firstName} ${stockRequest.approver.lastName}`,
            timestamp: stockRequest.approvedAt,
            user: `${stockRequest.approver.firstName} ${stockRequest.approver.lastName}`,
            status: "APPROVED",
          })
        }

        // Request fulfilled
        if (stockRequest.fulfilledAt && stockRequest.fulfiller) {
          timeline.push({
            event: "REQUEST_FULFILLED",
            title: "Request Fulfilled",
            description: `Request fulfilled by ${stockRequest.fulfiller.firstName} ${stockRequest.fulfiller.lastName}`,
            timestamp: stockRequest.fulfilledAt,
            user: `${stockRequest.fulfiller.firstName} ${stockRequest.fulfiller.lastName}`,
            status: "COMPLETED",
          })
        }

        // Add current status if different from last event
        const lastEvent = timeline[timeline.length - 1]
        if (lastEvent && lastEvent.status !== stockRequest.status) {
          timeline.push({
            event: "STATUS_CHANGED",
            title: `Status Changed to ${stockRequest.status}`,
            description: `Request status updated to ${stockRequest.status.toLowerCase()}`,
            timestamp: stockRequest.updatedAt,
            user: "System",
            status: stockRequest.status,
          })
        }

        return timeline.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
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

// Get related stock requests (for suggestions/context)
export const getRelatedStockRequests = cache(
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
            createdAt: 'desc',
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
