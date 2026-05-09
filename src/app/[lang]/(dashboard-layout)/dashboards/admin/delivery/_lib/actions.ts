"use server"

import { revalidatePath, revalidateTag } from "next/cache"
import { auth } from "@/auth"

import type { InternalDeliveryStatus } from "@prisma/client"

import { requirePermission } from "@/lib/authorize"
import { getErrorMessage } from "@/lib/handle-error"
import { createInternalDeliveryBL } from "@/lib/internal-delivery-bl"
import { db } from "@/lib/prisma"

// ============================================================================
// DELIVERY REQUEST MANAGEMENT (Admin)
// ============================================================================

export type DeliveryRequestWithRelations = {
  id: string
  status: "PENDING" | "APPROVED" | "REJECTED" | "EXPIRED" | "CANCELLED"
  requestedAt: Date
  respondedAt: Date | null
  personnelNote: string | null
  responseNote: string | null
  deliveryPersonnel: {
    id: string
    phoneNumber: string
    vehicleType: string
    user: {
      firstName: string
      lastName: string
      image: string | null
    }
    warehouse: {
      name: string
      city: string
    }
  }
  internalDelivery: {
    id: string
    deliveryNumber: string
    status: InternalDeliveryStatus
    recipientCity: string
    recipientAddress: string
    codAmount: number | null
    order: {
      id: number
      orderNumber: string
      totalPrice: number
      customer: {
        name: string
        phone: string
      }
    }
  }
}

/**
 * Get all pending delivery requests for admin approval
 */
export async function getAdminPendingRequests(input?: {
  warehouseId?: number
  page?: number
  pageSize?: number
}) {
  await requirePermission("delivery:view")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { data: null, error: "Unauthorized" }
    }

    const { warehouseId, page = 1, pageSize = 20 } = input ?? {}

    const where = {
      status: "PENDING" as const,
      ...(warehouseId && {
        internalDelivery: {
          warehouseId,
        },
      }),
    }

    const [requests, total] = await Promise.all([
      db.deliveryRequest.findMany({
        where,
        include: {
          deliveryPersonnel: {
            include: {
              user: {
                select: {
                  firstName: true,
                  lastName: true,
                  image: true,
                },
              },
              warehouse: {
                select: {
                  name: true,
                  city: true,
                },
              },
            },
          },
          internalDelivery: {
            include: {
              order: {
                include: {
                  customer: {
                    select: {
                      name: true,
                      phone: true,
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: { requestedAt: "asc" }, // Oldest first
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      db.deliveryRequest.count({ where }),
    ])

    return {
      data: {
        requests: requests as unknown as DeliveryRequestWithRelations[],
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
      error: null,
    }
  } catch (err) {
    return { data: null, error: getErrorMessage(err) }
  }
}

/**
 * Get count of pending delivery requests (for badge)
 */
export async function getPendingRequestsCount(warehouseId?: number) {
  await requirePermission("delivery:view")

  try {
    const count = await db.deliveryRequest.count({
      where: {
        status: "PENDING",
        ...(warehouseId && {
          internalDelivery: {
            warehouseId,
          },
        }),
      },
    })

    return { count, error: null }
  } catch (err) {
    return { count: 0, error: getErrorMessage(err) }
  }
}

/**
 * Approve a delivery request and assign personnel
 */
export async function approveDeliveryRequest(input: {
  requestId: string
  responseNote?: string
}) {
  await requirePermission("delivery:manage")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    const { requestId, responseNote } = input

    // Get the request with delivery info including order
    const request = await db.deliveryRequest.findUnique({
      where: { id: requestId },
      include: {
        internalDelivery: {
          include: {
            order: true,
          },
        },
        deliveryPersonnel: true,
      },
    })

    if (!request) {
      return { success: false, error: "Request not found" }
    }

    if (request.status !== "PENDING") {
      return { success: false, error: "Request is no longer pending" }
    }

    // Check if delivery is still available
    if (request.internalDelivery.deliveryPersonnelId) {
      return {
        success: false,
        error: "This delivery has already been assigned to another personnel",
      }
    }

    // Transaction: Update request + assign personnel
    await db.$transaction(async (tx) => {
      // Update request status
      await tx.deliveryRequest.update({
        where: { id: requestId },
        data: {
          status: "APPROVED",
          respondedAt: new Date(),
          respondedById: session.user.id,
          responseNote,
        },
      })

      // Assign personnel to delivery
      await tx.internalDelivery.update({
        where: { id: request.internalDeliveryId },
        data: {
          deliveryPersonnelId: request.deliveryPersonnelId,
          status: "WAITING_PICKUP",
          assignedAt: new Date(),
        },
      })

      // Create status history
      await tx.internalDeliveryStatusHistory.create({
        data: {
          internalDeliveryId: request.internalDeliveryId,
          previousStatus: request.internalDelivery.status,
          newStatus: "WAITING_PICKUP",
          changedById: session.user.id,
          changedByType: "ADMIN",
          notes: `Approved request from ${request.deliveryPersonnel.phoneNumber}`,
        },
      })

      // Reject other pending requests for the same delivery
      await tx.deliveryRequest.updateMany({
        where: {
          internalDeliveryId: request.internalDeliveryId,
          id: { not: requestId },
          status: "PENDING",
        },
        data: {
          status: "REJECTED",
          respondedAt: new Date(),
          respondedById: session.user.id,
          responseNote: "Another request was approved",
        },
      })

      // Update Order status to IN_DELIVERY
      await tx.order.update({
        where: { id: request.internalDelivery.orderId },
        data: { status: "IN_DELIVERY" },
      })
    })

    revalidatePath("/[lang]/dashboards/admin/delivery/requests")
    revalidatePath("/[lang]/dashboards/admin/orders/processing")
    revalidateTag("delivery-requests")
    revalidateTag("orders")

    return { success: true, error: null }
  } catch (err) {
    return { success: false, error: getErrorMessage(err) }
  }
}

/**
 * Reject a delivery request
 */
export async function rejectDeliveryRequest(input: {
  requestId: string
  responseNote?: string
}) {
  await requirePermission("delivery:manage")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    const { requestId, responseNote } = input

    const request = await db.deliveryRequest.findUnique({
      where: { id: requestId },
    })

    if (!request) {
      return { success: false, error: "Request not found" }
    }

    if (request.status !== "PENDING") {
      return { success: false, error: "Request is no longer pending" }
    }

    await db.deliveryRequest.update({
      where: { id: requestId },
      data: {
        status: "REJECTED",
        respondedAt: new Date(),
        respondedById: session.user.id,
        responseNote: responseNote || "Request rejected",
      },
    })

    revalidatePath("/[lang]/dashboards/admin/delivery/requests")
    revalidateTag("delivery-requests")

    return { success: true, error: null }
  } catch (err) {
    return { success: false, error: getErrorMessage(err) }
  }
}

// ============================================================================
// INTERNAL DELIVERY MANAGEMENT (Admin - Create from Processing)
// ============================================================================

/**
 * Generate a unique delivery number for internal deliveries
 */
async function generateDeliveryNumber(
  warehouseId: number,
  tx: Parameters<Parameters<typeof db.$transaction>[0]>[0]
): Promise<string> {
  const today = new Date()
  const dateStr = today.toISOString().slice(0, 10).replace(/-/g, "") // YYYYMMDD

  // Count today's deliveries for this warehouse
  const todayStart = new Date(today.setHours(0, 0, 0, 0))
  const todayEnd = new Date(today.setHours(23, 59, 59, 999))

  const count = await tx.internalDelivery.count({
    where: {
      warehouseId,
      createdAt: {
        gte: todayStart,
        lte: todayEnd,
      },
    },
  })

  const seq = (count + 1).toString().padStart(4, "0")
  return `INT-${warehouseId}-${dateStr}-${seq}`
}

/**
 * Create internal delivery records for local orders
 * Called from processing page when routing to internal delivery
 */
export async function sendToInternalDelivery(input: {
  orderIds: number[]
  userId?: string
}): Promise<{
  success: boolean
  data?: { created: number; errors: string[] }
  error?: string
}> {
  await requirePermission("delivery:manage")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    const { orderIds } = input
    const userId = input.userId || session.user.id
    const errors: string[] = []
    const createdDeliveryIdsByWarehouse = new Map<number, string[]>()

    // Fetch orders with required data
    const orders = await db.order.findMany({
      where: { id: { in: orderIds } },
      include: {
        customer: true,
        internalDelivery: true,
        deliveryOrder: true,
        fulfillmentWarehouse: true,
      },
    })

    // Validate and create internal deliveries
    for (const order of orders) {
      try {
        // Validation checks
        if (order.status !== "PROCESSING") {
          errors.push(
            `Order ${order.orderNumber}: Must be in PROCESSING status (current: ${order.status})`
          )
          continue
        }

        if (order.internalDelivery) {
          if (order.internalDelivery.deliveryPersonnelId) {
            errors.push(
              `Order ${order.orderNumber}: Already assigned to delivery personnel`
            )
          } else {
            errors.push(
              `Order ${order.orderNumber}: Already has internal delivery record`
            )
          }
          continue
        }

        if (order.deliveryOrder) {
          errors.push(
            `Order ${order.orderNumber}: Already sent to external delivery`
          )
          continue
        }

        if (!order.fulfillmentWarehouse) {
          errors.push(
            `Order ${order.orderNumber}: No fulfillment warehouse assigned`
          )
          continue
        }

        // Create internal delivery record
        const internalDelivery = await db.$transaction(async (tx) => {
          const deliveryNumber = await generateDeliveryNumber(
            order.fulfillmentWarehouseId,
            tx
          )

          const createdDelivery = await tx.internalDelivery.create({
            data: {
              deliveryNumber,
              orderId: order.id,
              warehouseId: order.fulfillmentWarehouseId,
              status: "NEW_PARCEL",
              codAmount: order.totalPrice,
              deliveryFeeAmount: order.deliveryFeeAmount,
              recipientPhone: order.customer?.phone || "",
              recipientAddress: order.address,
              recipientCity: order.destinationCityName ?? "Unknown city",
            },
          })

          // Create status history
          await tx.internalDeliveryStatusHistory.create({
            data: {
              internalDeliveryId: createdDelivery.id,
              newStatus: "NEW_PARCEL",
              changedById: userId,
              changedByType: "ADMIN",
              notes: "Created for internal delivery",
            },
          })

          // Update order status
          await tx.order.update({
            where: { id: order.id },
            data: { status: "IN_DELIVERY" },
          })

          return createdDelivery
        })

        const warehouseDeliveries =
          createdDeliveryIdsByWarehouse.get(order.fulfillmentWarehouseId) ?? []
        warehouseDeliveries.push(internalDelivery.id)
        createdDeliveryIdsByWarehouse.set(
          order.fulfillmentWarehouseId,
          warehouseDeliveries
        )
      } catch (orderError) {
        errors.push(
          `Order ${order.orderNumber}: ${getErrorMessage(orderError)}`
        )
      }
    }

    for (const deliveryIds of createdDeliveryIdsByWarehouse.values()) {
      try {
        await createInternalDeliveryBL({
          internalDeliveryIds: deliveryIds,
          changedById: userId,
          changedByType: "ADMIN",
          historyNotes: "Created for internal delivery",
        })
      } catch (blError) {
        errors.push(`BL generation: ${getErrorMessage(blError)}`)
      }
    }

    const created = Array.from(createdDeliveryIdsByWarehouse.values()).reduce(
      (sum, deliveryIds) => sum + deliveryIds.length,
      0
    )

    revalidatePath("/[lang]/dashboards/admin/orders/processing")
    revalidatePath("/[lang]/dashboards/admin/delivery")
    revalidatePath("/[lang]/dashboards/admin/bl")
    revalidatePath("/[lang]/dashboards/warehouse/bl")
    revalidateTag("orders")
    revalidateTag("internal-deliveries")

    return {
      success: true,
      data: { created, errors },
    }
  } catch (err) {
    return { success: false, error: getErrorMessage(err) }
  }
}

// ============================================================================
// INTERNAL DELIVERY QUERIES (Admin)
// ============================================================================

export type InternalDeliveryWithRelations = Awaited<
  ReturnType<typeof getInternalDeliveries>
>["data"][number]

interface GetInternalDeliveriesInput {
  warehouseId?: number
  status?: InternalDeliveryStatus[]
  personnelId?: string
  search?: string
  page?: number
  pageSize?: number
  sortBy?: string
  sortOrder?: "asc" | "desc"
}

/**
 * Get internal deliveries for admin view
 */
export async function getInternalDeliveries(
  input: GetInternalDeliveriesInput = {}
) {
  await requirePermission("delivery:view")

  const {
    warehouseId,
    status,
    personnelId,
    search,
    page = 1,
    pageSize = 20,
    sortBy = "createdAt",
    sortOrder = "desc",
  } = input

  const where = {
    warehouseId: warehouseId ?? undefined,
    status: status?.length ? { in: status } : undefined,
    deliveryPersonnelId: personnelId ?? undefined,
    OR: search
      ? [
          {
            deliveryNumber: { contains: search, mode: "insensitive" as const },
          },
          { recipientCity: { contains: search, mode: "insensitive" as const } },
          {
            order: {
              orderNumber: { contains: search, mode: "insensitive" as const },
            },
          },
          {
            order: {
              customer: {
                name: { contains: search, mode: "insensitive" as const },
              },
            },
          },
        ]
      : undefined,
  }

  const [data, total] = await Promise.all([
    db.internalDelivery.findMany({
      where,
      include: {
        order: {
          include: {
            customer: {
              select: { id: true, name: true, phone: true },
            },
            seller: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                storeName: true,
              },
            },
            orderItems: {
              include: {
                productVariantAssignment: {
                  include: {
                    product: { select: { id: true, name: true } },
                    productVariant: { select: { id: true, sku: true } },
                  },
                },
              },
            },
          },
        },
        warehouse: {
          select: { id: true, name: true, city: true },
        },
        deliveryPersonnel: {
          include: {
            user: {
              select: { firstName: true, lastName: true, image: true },
            },
          },
        },
        _count: {
          select: { statusHistory: true, requests: true },
        },
      },
      orderBy: { [sortBy]: sortOrder },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.internalDelivery.count({ where }),
  ])

  return {
    data,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  }
}

/**
 * Get internal delivery stats
 */
export async function getInternalDeliveryStats(warehouseId?: number) {
  await requirePermission("delivery:view")

  const counts = await db.internalDelivery.groupBy({
    by: ["status"],
    where: warehouseId ? { warehouseId } : undefined,
    _count: true,
  })

  return Object.fromEntries(counts.map((c) => [c.status, c._count]))
}

/**
 * Get all delivery personnel for assignment dropdown
 */
export async function getDeliveryPersonnelForAssignment(warehouseId?: number) {
  await requirePermission("delivery:view")

  return db.deliveryPersonnel.findMany({
    where: {
      isActive: true,
      ...(warehouseId && {
        OR: [
          { warehouseId },
          {
            warehouseAssignments: {
              some: { warehouseId },
            },
          },
        ],
      }),
    },
    include: {
      user: {
        select: { firstName: true, lastName: true, image: true },
      },
      warehouse: {
        select: { name: true, city: true },
      },
      warehouseAssignments: {
        include: {
          warehouse: {
            select: { id: true, name: true, city: true },
          },
        },
      },
    },
    orderBy: [{ isOnDuty: "desc" }, { isAvailable: "desc" }],
  })
}

/**
 * Directly assign personnel to an internal delivery (admin override)
 */
export async function assignPersonnelToDelivery(input: {
  internalDeliveryId: string
  personnelId: string
  notes?: string
}) {
  await requirePermission("delivery:manage")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    const { internalDeliveryId, personnelId, notes } = input

    const delivery = await db.internalDelivery.findUnique({
      where: { id: internalDeliveryId },
    })

    if (!delivery) {
      return { success: false, error: "Delivery not found" }
    }

    const personnel = await db.deliveryPersonnel.findUnique({
      where: { id: personnelId },
    })

    if (!personnel) {
      return { success: false, error: "Personnel not found" }
    }

    if (!personnel.isActive) {
      return { success: false, error: "Personnel is not active" }
    }

    await db.$transaction(async (tx) => {
      await tx.internalDelivery.update({
        where: { id: internalDeliveryId },
        data: {
          deliveryPersonnelId: personnelId,
          status: "WAITING_PICKUP",
          assignedAt: new Date(),
        },
      })

      await tx.internalDeliveryStatusHistory.create({
        data: {
          internalDeliveryId,
          previousStatus: delivery.status,
          newStatus: "WAITING_PICKUP",
          changedById: session.user.id,
          changedByType: "ADMIN",
          notes: notes || "Direct assignment by admin",
        },
      })

      // Cancel any pending requests for this delivery
      await tx.deliveryRequest.updateMany({
        where: {
          internalDeliveryId,
          status: "PENDING",
        },
        data: {
          status: "CANCELLED",
          respondedAt: new Date(),
          respondedById: session.user.id,
          responseNote: "Admin assigned another personnel",
        },
      })

      // Update Order status to IN_DELIVERY
      await tx.order.update({
        where: { id: delivery.orderId },
        data: { status: "IN_DELIVERY" },
      })
    })

    revalidatePath("/[lang]/dashboards/admin/delivery")
    revalidateTag("internal-deliveries")

    return { success: true, error: null }
  } catch (err) {
    return { success: false, error: getErrorMessage(err) }
  }
}
