"use server"

import { revalidatePath, revalidateTag } from "next/cache"
import { auth } from "@/auth"

import { getErrorMessage } from "@/lib/handle-error"
import { db } from "@/lib/prisma"

// Type for transaction client
type TxClient = Omit<
  typeof db,
  "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends"
>

async function getDeliveryContext() {
  const session = await auth()
  if (!session?.user?.id) {
    return { session: null, personnel: null, warehouseIds: [], error: "Unauthorized" }
  }

  const personnel = await db.deliveryPersonnel.findUnique({
    where: { userId: session.user.id },
    include: {
      warehouse: true,
      warehouseAssignments: {
        include: {
          warehouse: true,
        },
        orderBy: {
          warehouseId: "asc",
        },
      },
      user: {
        select: {
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          image: true,
        },
      },
    },
  })

  if (!personnel) {
    return {
      session,
      personnel: null,
      warehouseIds: [],
      error: "Delivery personnel profile not found",
    }
  }

  const warehouseIds = Array.from(
    new Set([
      personnel.warehouseId,
      ...personnel.warehouseAssignments.map((assignment) => assignment.warehouseId),
    ])
  )

  return { session, personnel, warehouseIds, error: null }
}

async function getActiveLocalLinkKeySet(input: {
  cityIds: number[]
  warehouseIds: number[]
}) {
  if (input.cityIds.length === 0 || input.warehouseIds.length === 0) {
    return new Set<string>()
  }

  const links = await db.cityWarehousePricingOverride.findMany({
    where: {
      isActive: true,
      cityId: { in: input.cityIds },
      warehouseId: { in: input.warehouseIds },
    },
    select: {
      cityId: true,
      warehouseId: true,
    },
  })

  return new Set(links.map((link) => `${link.cityId}:${link.warehouseId}`))
}

// ============================================================================
// GET DELIVERY PERSONNEL PROFILE
// ============================================================================

export async function getDeliveryPersonnel() {
  try {
    const context = await getDeliveryContext()
    if (context.error || !context.personnel) {
      return { personnel: null, error: context.error }
    }
    const { personnel } = context

    // Transform for client
    return {
      personnel: {
        id: personnel.id,
        phone: personnel.phoneNumber,
        vehicleType: personnel.vehicleType,
        vehiclePlate: personnel.vehiclePlate,
        status: personnel.isActive ? "ACTIVE" : "INACTIVE",
        isAvailable: personnel.isAvailable,
        isOnDuty: personnel.isOnDuty,
        onShift: personnel.isOnDuty, // alias for backwards compat
        createdAt: personnel.createdAt.toISOString(),
        warehouse: personnel.warehouse
          ? {
              id: personnel.warehouse.id,
              name: personnel.warehouse.name,
              city: personnel.warehouse.city,
            }
          : null,
        warehouses: personnel.warehouseAssignments.map((assignment) => ({
          id: assignment.warehouse.id,
          name: assignment.warehouse.name,
          city: assignment.warehouse.city,
          isPrimary: assignment.warehouseId === personnel.warehouseId,
        })),
        user: personnel.user
          ? {
              firstName: personnel.user.firstName,
              lastName: personnel.user.lastName,
              name:
                `${personnel.user.firstName ?? ""} ${personnel.user.lastName ?? ""}`.trim() ||
                "Unknown",
              email: personnel.user.email,
              phone: personnel.user.phone,
              image: personnel.user.image,
            }
          : null,
      },
      error: null,
    }
  } catch (err) {
    return { personnel: null, error: getErrorMessage(err) }
  }
}

// ============================================================================
// GET AVAILABLE ORDERS (SAME CITY, NOT ASSIGNED)
// ============================================================================

export async function getAvailableOrders() {
  try {
    const context = await getDeliveryContext()
    if (context.error || !context.personnel) {
      return { data: null, error: context.error }
    }
    const { personnel, warehouseIds } = context

    // Query 1: Get orders without InternalDelivery
    // Orders that:
    // 1. Are in CONFIRMED or PROCESSING status
    // 2. Have no external delivery order
    // 3. Belong to one of this personnel's warehouses
    // 4. Either:
    //    a. Have no internal delivery at all, OR
    //    b. Have internal delivery but no personnel assigned yet
    // 5. This personnel doesn't already have a PENDING request for this order
    const ordersPromise = db.order.findMany({
      where: {
        status: { in: ["CONFIRMED", "PROCESSING"] },
        deliveryOrder: null,
        fulfillmentWarehouseId: { in: warehouseIds },
        OR: [
          // No internal delivery exists
          { internalDelivery: null },
          // Internal delivery exists but no personnel assigned
          {
            internalDelivery: {
              deliveryPersonnelId: null,
              // Exclude if this personnel already has a pending request
              requests: {
                none: {
                  deliveryPersonnelId: personnel.id,
                  status: "PENDING",
                },
              },
            },
          },
        ],
      },
      include: {
        customer: {
          select: {
            name: true,
            phone: true,
          },
        },
        internalDelivery: {
          select: {
            id: true,
            deliveryNumber: true,
            status: true,
            requests: {
              where: { deliveryPersonnelId: personnel.id },
              select: { status: true },
            },
          },
        },
        orderItems: {
          include: {
            productVariantAssignment: {
              include: {
                product: {
                  select: { name: true },
                },
                productVariant: {
                  select: { name: true },
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: "asc" },
    })

    // Query 2: Get unassigned InternalDeliveries (NEW_PARCEL status) directly
    // This catches deliveries that were created but not assigned
    const deliveriesPromise = db.internalDelivery.findMany({
      where: {
        warehouseId: { in: warehouseIds },
        deliveryPersonnelId: null,
        status: { in: ["NEW_PARCEL", "WAITING_PICKUP"] },
        // Exclude if this personnel already has a pending request
        requests: {
          none: {
            deliveryPersonnelId: personnel.id,
            status: "PENDING",
          },
        },
      },
      include: {
        order: {
          include: {
            customer: {
              select: {
                name: true,
                phone: true,
              },
            },
            orderItems: {
              include: {
                productVariantAssignment: {
                  include: {
                    product: {
                      select: { name: true },
                    },
                    productVariant: {
                      select: { name: true },
                    },
                  },
                },
              },
            },
          },
        },
        requests: {
          where: { deliveryPersonnelId: personnel.id },
          select: { status: true },
        },
      },
      orderBy: { createdAt: "asc" },
    })

    const [orders, deliveries] = await Promise.all([
      ordersPromise,
      deliveriesPromise,
    ])

    const localLinkKeys = await getActiveLocalLinkKeySet({
      cityIds: Array.from(
        new Set(
          orders
            .map((order) => order.destinationCityId)
            .filter((cityId): cityId is number => typeof cityId === "number")
        )
      ),
      warehouseIds,
    })

    // Combine results - prioritize orders that already have InternalDelivery
    // Create a map of order IDs that have InternalDelivery
    const orderIdsWithDelivery = new Set(deliveries.map((d) => d.orderId))

    // Filter orders to exclude those that have InternalDelivery (avoid duplicates)
    // and keep only current city/warehouse local-link matches.
    const filteredOrders = orders.filter((order) => {
      if (orderIdsWithDelivery.has(order.id)) {
        return false
      }
      if (typeof order.destinationCityId !== "number") {
        return false
      }

      return localLinkKeys.has(
        `${order.destinationCityId}:${order.fulfillmentWarehouseId}`
      )
    })

    // Transform deliveries to match order format for unified display
    const deliveriesAsOrders = deliveries.map((d) => ({
      ...d.order,
      internalDelivery: {
        id: d.id,
        deliveryNumber: d.deliveryNumber,
        status: d.status,
        requests: d.requests,
      },
    }))

    // Combine and sort by creation date
    const allAvailable = [...filteredOrders, ...deliveriesAsOrders].sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    )

    return { data: allAvailable, error: null }
  } catch (err) {
    return { data: null, error: getErrorMessage(err) }
  }
}

// ============================================================================
// GET MY ASSIGNED DELIVERIES
// ============================================================================

export async function getMyDeliveries() {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { data: null, error: "Unauthorized" }
    }

    const personnel = await db.deliveryPersonnel.findUnique({
      where: { userId: session.user.id },
    })

    if (!personnel) {
      return { data: null, error: "Delivery personnel profile not found" }
    }

    const deliveries = await db.internalDelivery.findMany({
      where: {
        deliveryPersonnelId: personnel.id,
        status: {
          notIn: ["DELIVERED", "RETURNED", "CANCELLED", "REFUSED"],
        },
      },
      include: {
        order: {
          include: {
            customer: {
              select: {
                name: true,
                phone: true,
              },
            },
            orderItems: {
              include: {
                productVariantAssignment: {
                  include: {
                    product: { select: { name: true } },
                    productVariant: { select: { name: true } },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: [{ status: "asc" }, { createdAt: "asc" }],
    })

    return { data: deliveries, error: null }
  } catch (err) {
    return { data: null, error: getErrorMessage(err) }
  }
}

// ============================================================================
// GET TODAY'S STATS
// ============================================================================

export async function getTodayStats() {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { data: null, error: "Unauthorized" }
    }

    const personnel = await db.deliveryPersonnel.findUnique({
      where: { userId: session.user.id },
    })

    if (!personnel) {
      return { data: null, error: "Delivery personnel profile not found" }
    }

    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const [assigned, completed, inProgress] = await Promise.all([
      db.internalDelivery.count({
        where: {
          deliveryPersonnelId: personnel.id,
          assignedAt: { gte: today },
        },
      }),
      db.internalDelivery.count({
        where: {
          deliveryPersonnelId: personnel.id,
          completedAt: { gte: today },
          status: "DELIVERED",
        },
      }),
      db.internalDelivery.count({
        where: {
          deliveryPersonnelId: personnel.id,
          status: {
            in: ["PICKED_UP", "IN_PROGRESS", "DISTRIBUTION"],
          },
        },
      }),
    ])

    return {
      data: {
        assigned,
        completed,
        inProgress,
      },
      error: null,
    }
  } catch (err) {
    return { data: null, error: getErrorMessage(err) }
  }
}

// ============================================================================
// GET MY PENDING REQUESTS
// ============================================================================

export async function getMyPendingRequests() {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { data: null, error: "Unauthorized" }
    }

    const personnel = await db.deliveryPersonnel.findUnique({
      where: { userId: session.user.id },
    })

    if (!personnel) {
      return { data: null, error: "Delivery personnel profile not found" }
    }

    const requests = await db.deliveryRequest.findMany({
      where: {
        deliveryPersonnelId: personnel.id,
        status: "PENDING",
      },
      include: {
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
                orderItems: {
                  include: {
                    productVariantAssignment: {
                      include: {
                        product: { select: { name: true } },
                        productVariant: { select: { name: true } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { requestedAt: "asc" },
    })

    return { data: requests, error: null }
  } catch (err) {
    return { data: null, error: getErrorMessage(err) }
  }
}

// ============================================================================
// CANCEL MY DELIVERY REQUEST
// ============================================================================

export async function cancelDeliveryRequest(requestId: string) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { data: null, error: "Unauthorized" }
    }

    const personnel = await db.deliveryPersonnel.findUnique({
      where: { userId: session.user.id },
    })

    if (!personnel) {
      return { data: null, error: "Delivery personnel profile not found" }
    }

    // Find the request and verify ownership
    const request = await db.deliveryRequest.findUnique({
      where: { id: requestId },
    })

    if (!request) {
      return { data: null, error: "Request not found" }
    }

    if (request.deliveryPersonnelId !== personnel.id) {
      return { data: null, error: "You can only cancel your own requests" }
    }

    if (request.status !== "PENDING") {
      return { data: null, error: "Can only cancel pending requests" }
    }

    // Update request status to CANCELLED
    const updated = await db.deliveryRequest.update({
      where: { id: requestId },
      data: { status: "CANCELLED" },
    })

    revalidateTag("delivery-requests")
    revalidatePath("/[lang]/delivery", "layout")

    return { data: updated, error: null }
  } catch (err) {
    return { data: null, error: getErrorMessage(err) }
  }
}

// ============================================================================
// REQUEST TO DELIVER AN ORDER
// ============================================================================

export async function requestDelivery(orderId: number, note?: string) {
  try {
    const context = await getDeliveryContext()
    if (context.error || !context.personnel || !context.session?.user?.id) {
      return { data: null, error: context.error }
    }
    const { personnel, warehouseIds, session } = context

    // Check if order exists and is available
    const order = await db.order.findUnique({
      where: { id: orderId },
      include: {
        customer: true,
      },
    })

    if (!order) {
      return { data: null, error: "Order not found" }
    }

    if (!warehouseIds.includes(order.fulfillmentWarehouseId)) {
      return { data: null, error: "Order is not in your delivery area" }
    }

    const targetWarehouseId = order.fulfillmentWarehouseId

    // Check if internal delivery already exists with a personnel assigned
    const existingDelivery = await db.internalDelivery.findUnique({
      where: { orderId },
      include: { requests: true },
    })

    // Order status validation depends on whether InternalDelivery exists:
    // - If no InternalDelivery: order must be CONFIRMED or PROCESSING
    // - If InternalDelivery exists without personnel: order is IN_DELIVERY and can be requested
    if (existingDelivery) {
      // Has internal delivery - check if it's assignable (no personnel yet)
      if (existingDelivery.deliveryPersonnelId) {
        return {
          data: null,
          error: "This order already has a delivery personnel assigned",
        }
      }
      // InternalDelivery exists without personnel - this is a NEW_PARCEL waiting for assignment
      // Order status should be IN_DELIVERY which is correct
    } else {
      if (typeof order.destinationCityId !== "number") {
        return {
          data: null,
          error: "Order is not linked to a delivery city",
        }
      }

      const localLinkKeys = await getActiveLocalLinkKeySet({
        cityIds: [order.destinationCityId],
        warehouseIds: [targetWarehouseId],
      })
      if (
        !localLinkKeys.has(`${order.destinationCityId}:${targetWarehouseId}`)
      ) {
        return {
          data: null,
          error: "Order is not eligible for internal delivery",
        }
      }

      // No internal delivery yet - order must be in CONFIRMED or PROCESSING
      if (order.status !== "CONFIRMED" && order.status !== "PROCESSING") {
        return {
          data: null,
          error: "Order is not available for delivery request",
        }
      }
    }

    // Check if this personnel already has a pending request for this order
    let existingRequest: any = null
    if (existingDelivery) {
      existingRequest = existingDelivery.requests.find(
        (r) => r.deliveryPersonnelId === personnel.id
      )
      if (existingRequest?.status === "PENDING") {
        return {
          data: null,
          error: "You already have a pending request for this order",
        }
      }
    }

    // Create internal delivery (if not exists) and delivery request
    const result = await db.$transaction(async (tx: TxClient) => {
      let internalDelivery = existingDelivery

      // If no internal delivery exists, create one WITHOUT personnel assigned
      if (!internalDelivery) {
        // Generate delivery number
        const today = new Date()
        const dateStr = today.toISOString().slice(0, 10).replace(/-/g, "")
        const count = await tx.internalDelivery.count({
          where: {
            warehouseId: targetWarehouseId,
            createdAt: {
              gte: new Date(today.setHours(0, 0, 0, 0)),
            },
          },
        })
        const seq = String(count + 1).padStart(3, "0")
        const deliveryNumber = `INT-${targetWarehouseId}-${dateStr}-${seq}`

        // Create internal delivery WITHOUT personnel assigned (pending assignment)
        internalDelivery = await tx.internalDelivery.create({
          data: {
            deliveryNumber,
            orderId,
            warehouseId: targetWarehouseId,
            // deliveryPersonnelId is NOT set - awaiting approval
            status: "WAITING_PICKUP", // Waiting for personnel assignment
            deliveryFeeAmount: order.deliveryFeeAmount,
            recipientPhone: order.customer.phone ?? "",
            recipientAddress: order.address,
            recipientCity: order.destinationCityName ?? "Unknown city",
            codAmount:
              order.paymentMethod === "CASH_ON_DELIVERY"
                ? order.totalPrice + order.deliveryFeeAmount
                : null,
          },
          include: { requests: true },
        })

        // Create status history
        await tx.internalDeliveryStatusHistory.create({
          data: {
            internalDeliveryId: internalDelivery.id,
            newStatus: "WAITING_PICKUP",
            changedById: session.user!.id,
            changedByType: "SYSTEM",
            notes: "Internal delivery created - awaiting personnel assignment",
          },
        })
      }

      // Create or reactivate the delivery request
      let deliveryRequest
      if (existingRequest && existingRequest.status === "CANCELLED") {
        // Reactivate the cancelled request
        deliveryRequest = await tx.deliveryRequest.update({
          where: { id: existingRequest.id },
          data: {
            status: "PENDING",
            personnelNote: note,
            requestedAt: new Date(),
            respondedAt: null,
            respondedById: null,
            responseNote: null,
          },
        })
      } else {
        // Create new delivery request
        deliveryRequest = await tx.deliveryRequest.create({
          data: {
            deliveryPersonnelId: personnel.id,
            internalDeliveryId: internalDelivery.id,
            status: "PENDING",
            personnelNote: note,
          },
        })
      }

      return { internalDelivery, deliveryRequest }
    })

    revalidateTag("orders")
    revalidateTag("delivery-requests")
    revalidatePath("/[lang]/delivery", "layout")

    return { data: result, error: null }
  } catch (err) {
    return { data: null, error: getErrorMessage(err) }
  }
}

// ============================================================================
// UPDATE DELIVERY STATUS
// ============================================================================

export async function updateDeliveryStatus(
  deliveryId: string,
  newStatus: string,
  notes?: string
) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { data: null, error: "Unauthorized" }
    }

    const personnel = await db.deliveryPersonnel.findUnique({
      where: { userId: session.user.id },
    })

    if (!personnel) {
      return { data: null, error: "Delivery personnel profile not found" }
    }

    const delivery = await db.internalDelivery.findUnique({
      where: { id: deliveryId },
    })

    if (!delivery) {
      return { data: null, error: "Delivery not found" }
    }

    if (delivery.deliveryPersonnelId !== personnel.id) {
      return { data: null, error: "This delivery is not assigned to you" }
    }

    const previousStatus = delivery.status

    // Update delivery with appropriate timestamps
    const updateData: any = {
      status: newStatus,
      updatedAt: new Date(),
    }

    // Set timestamps based on status
    switch (newStatus) {
      case "PICKED_UP":
        updateData.pickedUpAt = new Date()
        break
      case "IN_PROGRESS":
      case "DISTRIBUTION":
        updateData.startedDeliveryAt = new Date()
        break
      case "DELIVERED":
        updateData.completedAt = new Date()
        break
      case "RETURNED":
      case "CANCELLED":
      case "REFUSED":
        updateData.completedAt = new Date()
        break
    }

    if (notes) {
      updateData.personnelNotes = notes
    }

    const result = await db.$transaction(async (tx: TxClient) => {
      // Update delivery
      const updated = await tx.internalDelivery.update({
        where: { id: deliveryId },
        data: updateData,
      })

      // Create status history
      await tx.internalDeliveryStatusHistory.create({
        data: {
          internalDeliveryId: deliveryId,
          previousStatus,
          newStatus: newStatus as any,
          changedById: session.user!.id,
          changedByType: "PERSONNEL",
          notes,
        },
      })

      // Update order status if terminal
      if (
        ["DELIVERED", "RETURNED", "CANCELLED", "REFUSED"].includes(newStatus)
      ) {
        const orderStatus =
          newStatus === "DELIVERED"
            ? "COMPLETED"
            : newStatus === "RETURNED"
              ? "RETURNED"
              : "CANCELLED"

        await tx.order.update({
          where: { id: delivery.orderId },
          data: {
            status: orderStatus,
            updatedAt: new Date(),
          },
        })
      }

      return updated
    })

    revalidateTag("orders")
    revalidatePath("/[lang]/delivery", "layout")

    return { data: result, error: null }
  } catch (err) {
    return { data: null, error: getErrorMessage(err) }
  }
}

// ============================================================================
// COMPLETE DELIVERY WITH PROOF
// ============================================================================

export async function completeDelivery(
  deliveryId: string,
  data: {
    recipientName?: string
    deliveryPhoto?: string
    signatureData?: string
    codCollected?: boolean
    notes?: string
  }
) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { data: null, error: "Unauthorized" }
    }

    const personnel = await db.deliveryPersonnel.findUnique({
      where: { userId: session.user.id },
    })

    if (!personnel) {
      return { data: null, error: "Delivery personnel profile not found" }
    }

    const delivery = await db.internalDelivery.findUnique({
      where: { id: deliveryId },
    })

    if (!delivery) {
      return { data: null, error: "Delivery not found" }
    }

    if (delivery.deliveryPersonnelId !== personnel.id) {
      return { data: null, error: "This delivery is not assigned to you" }
    }

    // If COD, must confirm collection
    if (delivery.codAmount && !data.codCollected) {
      return {
        data: null,
        error: "Please confirm COD collection before completing",
      }
    }

    const previousStatus = delivery.status

    const result = await db.$transaction(async (tx: TxClient) => {
      // Update delivery
      const updated = await tx.internalDelivery.update({
        where: { id: deliveryId },
        data: {
          status: "DELIVERED",
          completedAt: new Date(),
          recipientName: data.recipientName,
          deliveryPhoto: data.deliveryPhoto,
          signatureData: data.signatureData,
          codCollected: data.codCollected ?? false,
          codCollectedAt: data.codCollected ? new Date() : null,
          personnelNotes: data.notes,
          updatedAt: new Date(),
        },
      })

      // Create status history
      await tx.internalDeliveryStatusHistory.create({
        data: {
          internalDeliveryId: deliveryId,
          previousStatus,
          newStatus: "DELIVERED",
          changedById: session.user!.id,
          changedByType: "PERSONNEL",
          notes: data.notes ?? "Delivery completed",
        },
      })

      // Update order status
      await tx.order.update({
        where: { id: delivery.orderId },
        data: {
          status: "COMPLETED",
          paymentStatus: data.codCollected ? "PAID" : undefined,
          updatedAt: new Date(),
        },
      })

      // Update personnel stats
      await tx.deliveryPersonnel.update({
        where: { id: personnel.id },
        data: {
          totalDeliveries: { increment: 1 },
        },
      })

      return updated
    })

    revalidateTag("orders")
    revalidatePath("/[lang]/delivery", "layout")

    return { data: result, error: null }
  } catch (err) {
    return { data: null, error: getErrorMessage(err) }
  }
}

// ============================================================================
// REPORT DELIVERY ISSUE
// ============================================================================

export async function reportDeliveryIssue(
  deliveryId: string,
  data: {
    status:
      | "NO_ANSWER"
      | "UNREACHABLE"
      | "PHONE_NUMBER_ERROR"
      | "NO_ADDRESS"
      | "REFUSED"
      | "POSTPONED"
    failureReason: string
    notes?: string
    nextAttemptAt?: Date
  }
) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { data: null, error: "Unauthorized" }
    }

    const personnel = await db.deliveryPersonnel.findUnique({
      where: { userId: session.user.id },
    })

    if (!personnel) {
      return { data: null, error: "Delivery personnel profile not found" }
    }

    const delivery = await db.internalDelivery.findUnique({
      where: { id: deliveryId },
    })

    if (!delivery) {
      return { data: null, error: "Delivery not found" }
    }

    if (delivery.deliveryPersonnelId !== personnel.id) {
      return { data: null, error: "This delivery is not assigned to you" }
    }

    const previousStatus = delivery.status

    const result = await db.$transaction(async (tx: TxClient) => {
      // Update delivery
      const updated = await tx.internalDelivery.update({
        where: { id: deliveryId },
        data: {
          status: data.status,
          failureReason: data.failureReason,
          failureNotes: data.notes,
          attemptCount: { increment: 1 },
          lastAttemptAt: new Date(),
          nextAttemptAt: data.nextAttemptAt,
          updatedAt: new Date(),
        },
      })

      // Create status history
      await tx.internalDeliveryStatusHistory.create({
        data: {
          internalDeliveryId: deliveryId,
          previousStatus,
          newStatus: data.status,
          changedById: session.user!.id,
          changedByType: "PERSONNEL",
          notes: `${data.failureReason}${data.notes ? `: ${data.notes}` : ""}`,
        },
      })

      return updated
    })

    revalidateTag("orders")
    revalidatePath("/[lang]/delivery", "layout")

    return { data: result, error: null }
  } catch (err) {
    return { data: null, error: getErrorMessage(err) }
  }
}

// ============================================================================
// TOGGLE SHIFT
// ============================================================================

export async function toggleShift() {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { data: null, error: "Unauthorized" }
    }

    const personnel = await db.deliveryPersonnel.findUnique({
      where: { userId: session.user.id },
    })

    if (!personnel) {
      return { data: null, error: "Delivery personnel profile not found" }
    }

    if (personnel.isOnDuty) {
      // End shift
      const activeShift = await db.deliveryShift.findFirst({
        where: {
          deliveryPersonnelId: personnel.id,
          endedAt: null,
        },
        orderBy: { startedAt: "desc" },
      })

      if (activeShift) {
        // Count deliveries during shift
        const deliveriesCount = await db.internalDelivery.count({
          where: {
            deliveryPersonnelId: personnel.id,
            completedAt: {
              gte: activeShift.startedAt,
            },
            status: "DELIVERED",
          },
        })

        await db.deliveryShift.update({
          where: { id: activeShift.id },
          data: {
            endedAt: new Date(),
            deliveriesCompleted: deliveriesCount,
          },
        })
      }

      await db.deliveryPersonnel.update({
        where: { id: personnel.id },
        data: { isOnDuty: false },
      })

      return { data: { isOnDuty: false }, error: null }
    } else {
      // Start shift
      await db.deliveryShift.create({
        data: {
          deliveryPersonnelId: personnel.id,
        },
      })

      await db.deliveryPersonnel.update({
        where: { id: personnel.id },
        data: { isOnDuty: true },
      })

      return { data: { isOnDuty: true }, error: null }
    }
  } catch (err) {
    return { data: null, error: getErrorMessage(err) }
  }
}

// ============================================================================
// TOGGLE AVAILABILITY
// ============================================================================

export async function toggleAvailability() {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { data: null, error: "Unauthorized" }
    }

    const personnel = await db.deliveryPersonnel.findUnique({
      where: { userId: session.user.id },
    })

    if (!personnel) {
      return { data: null, error: "Delivery personnel profile not found" }
    }

    const updated = await db.deliveryPersonnel.update({
      where: { id: personnel.id },
      data: { isAvailable: !personnel.isAvailable },
    })

    return { data: { isAvailable: updated.isAvailable }, error: null }
  } catch (err) {
    return { data: null, error: getErrorMessage(err) }
  }
}

// ============================================================================
// LOOKUP ORDER BY BARCODE
// ============================================================================

export async function lookupByBarcode(barcodeValue: string) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { data: null, error: "Unauthorized" }
    }

    const personnel = await db.deliveryPersonnel.findUnique({
      where: { userId: session.user.id },
    })

    if (!personnel) {
      return { data: null, error: "Delivery personnel profile not found" }
    }

    // Look up barcode
    const barcode = await db.barcode.findFirst({
      where: { barcodeValue },
      include: {
        productVariantAssignment: {
          include: {
            orderItems: {
              include: {
                order: {
                  include: {
                    customer: true,
                    internalDelivery: true,
                  },
                },
              },
            },
          },
        },
      },
    })

    if (!barcode) {
      return { data: null, error: "Barcode not found" }
    }

    // Find orders with this product variant that have internal delivery
    const orderItems = barcode.productVariantAssignment.orderItems
    const relevantOrder = orderItems.find(
      (item: (typeof orderItems)[number]) =>
        item.order.internalDelivery &&
        item.order.internalDelivery.deliveryPersonnelId === personnel.id
    )

    if (!relevantOrder) {
      return { data: null, error: "No delivery found for this barcode" }
    }

    return {
      data: {
        order: relevantOrder.order,
        delivery: relevantOrder.order.internalDelivery,
      },
      error: null,
    }
  } catch (err) {
    return { data: null, error: getErrorMessage(err) }
  }
}

// ============================================================================
// GET DELIVERY HISTORY
// ============================================================================

export async function getDeliveryHistory(options?: {
  startDate?: Date
  endDate?: Date
  statusFilter?: "all" | "delivered" | "issues"
  limit?: number
}) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { deliveries: null, error: "Unauthorized" }
    }

    const personnel = await db.deliveryPersonnel.findUnique({
      where: { userId: session.user.id },
    })

    if (!personnel) {
      return { deliveries: null, error: "Delivery personnel profile not found" }
    }

    // Build status filter
    let statusFilter: string[] | undefined
    if (options?.statusFilter === "delivered") {
      statusFilter = ["DELIVERED"]
    } else if (options?.statusFilter === "issues") {
      statusFilter = [
        "RETURNED",
        "REFUSED",
        "CANCELLED",
        "NO_ANSWER",
        "UNREACHABLE",
        "PHONE_NUMBER_ERROR",
        "NO_ADDRESS",
      ]
    }

    const deliveries = await db.internalDelivery.findMany({
      where: {
        deliveryPersonnelId: personnel.id,
        status: {
          in: [
            "DELIVERED",
            "RETURNED",
            "REFUSED",
            "CANCELLED",
            "NO_ANSWER",
            "UNREACHABLE",
            "PHONE_NUMBER_ERROR",
            "NO_ADDRESS",
            "POSTPONED",
          ],
        },
        ...(statusFilter && { status: { in: statusFilter as any } }),
        ...(options?.startDate && {
          updatedAt: { gte: options.startDate },
        }),
        ...(options?.endDate && {
          updatedAt: { lte: options.endDate },
        }),
      },
      orderBy: { updatedAt: "desc" },
      take: options?.limit ?? 100,
      include: {
        order: {
          select: {
            orderNumber: true,
          },
        },
      },
    })

    return {
      deliveries: deliveries.map((d: (typeof deliveries)[number]) => ({
        id: d.id,
        deliveryNumber: d.deliveryNumber,
        status: d.status,
        recipientName: d.recipientName,
        recipientCity: d.recipientCity,
        codAmount: d.codAmount ? Number(d.codAmount) : null,
        codCollected: d.codCollected,
        deliveredAt: d.completedAt?.toISOString(),
        updatedAt: d.updatedAt?.toISOString(),
        order: d.order,
      })),
      error: null,
    }
  } catch (err) {
    return { deliveries: null, error: getErrorMessage(err) }
  }
}

// ============================================================================
// GET PERSONNEL STATS
// ============================================================================

export async function getPersonnelStats() {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { stats: null, error: "Unauthorized" }
    }

    const personnel = await db.deliveryPersonnel.findUnique({
      where: { userId: session.user.id },
    })

    if (!personnel) {
      return { stats: null, error: "Delivery personnel profile not found" }
    }

    const now = new Date()
    const startOfWeek = new Date(now)
    startOfWeek.setDate(now.getDate() - now.getDay())
    startOfWeek.setHours(0, 0, 0, 0)

    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)

    // Get all deliveries
    const allDeliveries = await db.internalDelivery.findMany({
      where: {
        deliveryPersonnelId: personnel.id,
      },
      select: {
        status: true,
        completedAt: true,
        createdAt: true,
      },
    })

    type DeliveryItem = (typeof allDeliveries)[number]

    const delivered = allDeliveries.filter(
      (d: DeliveryItem) => d.status === "DELIVERED"
    ).length
    const returned = allDeliveries.filter(
      (d: DeliveryItem) => d.status === "RETURNED"
    ).length
    const issues = allDeliveries.filter((d: DeliveryItem) =>
      [
        "REFUSED",
        "CANCELLED",
        "NO_ANSWER",
        "UNREACHABLE",
        "PHONE_NUMBER_ERROR",
        "NO_ADDRESS",
      ].includes(d.status)
    ).length

    const thisWeek = allDeliveries.filter(
      (d: DeliveryItem) =>
        d.status === "DELIVERED" &&
        d.completedAt &&
        d.completedAt >= startOfWeek
    ).length

    const thisMonth = allDeliveries.filter(
      (d: DeliveryItem) =>
        d.status === "DELIVERED" &&
        d.completedAt &&
        d.completedAt >= startOfMonth
    ).length

    const totalDeliveries = allDeliveries.length
    const successRate =
      totalDeliveries > 0 ? Math.round((delivered / totalDeliveries) * 100) : 0

    return {
      stats: {
        totalDeliveries,
        delivered,
        returned,
        issues,
        thisWeek,
        thisMonth,
        successRate,
      },
      error: null,
    }
  } catch (err) {
    return { stats: null, error: getErrorMessage(err) }
  }
}

// ============================================================================
// ADMIN: GET ALL PENDING DELIVERY REQUESTS (For warehouse/admin)
// ============================================================================

export async function getPendingDeliveryRequests(warehouseId?: number) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { data: null, error: "Unauthorized" }
    }

    // TODO: Add permission check for admin/warehouse manager

    const requests = await db.deliveryRequest.findMany({
      where: {
        status: "PENDING",
        ...(warehouseId && {
          internalDelivery: {
            warehouseId,
          },
        }),
      },
      include: {
        deliveryPersonnel: {
          include: {
            user: {
              select: {
                firstName: true,
                lastName: true,
                phone: true,
                image: true,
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
                orderItems: {
                  include: {
                    productVariantAssignment: {
                      include: {
                        product: { select: { name: true } },
                        productVariant: { select: { name: true } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { requestedAt: "asc" },
    })

    return { data: requests, error: null }
  } catch (err) {
    return { data: null, error: getErrorMessage(err) }
  }
}

// ============================================================================
// ADMIN: APPROVE DELIVERY REQUEST
// ============================================================================

export async function approveDeliveryRequest(
  requestId: string,
  responseNote?: string
) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { data: null, error: "Unauthorized" }
    }

    // TODO: Add permission check for admin/warehouse manager

    // Find the request
    const request = await db.deliveryRequest.findUnique({
      where: { id: requestId },
      include: {
        internalDelivery: {
          include: { order: true },
        },
        deliveryPersonnel: true,
      },
    })

    if (!request) {
      return { data: null, error: "Request not found" }
    }

    if (request.status !== "PENDING") {
      return { data: null, error: "Request is no longer pending" }
    }

    // Check if delivery already has personnel assigned
    if (request.internalDelivery.deliveryPersonnelId) {
      return {
        data: null,
        error: "This delivery already has a personnel assigned",
      }
    }

    // Approve the request in a transaction
    const result = await db.$transaction(async (tx: TxClient) => {
      // Update request status
      const updatedRequest = await tx.deliveryRequest.update({
        where: { id: requestId },
        data: {
          status: "APPROVED",
          respondedAt: new Date(),
          respondedById: session.user!.id,
          responseNote,
        },
      })

      // Assign personnel to the internal delivery
      const updatedDelivery = await tx.internalDelivery.update({
        where: { id: request.internalDeliveryId },
        data: {
          deliveryPersonnelId: request.deliveryPersonnelId,
          assignedAt: new Date(),
          status: "NEW_PARCEL", // Move from WAITING_PICKUP to NEW_PARCEL
        },
      })

      // Create status history
      await tx.internalDeliveryStatusHistory.create({
        data: {
          internalDeliveryId: request.internalDeliveryId,
          previousStatus: request.internalDelivery.status,
          newStatus: "NEW_PARCEL",
          changedById: session.user!.id,
          changedByType: "ADMIN",
          notes: `Assigned to ${request.deliveryPersonnel.phoneNumber}`,
        },
      })

      // Update order status to IN_DELIVERY
      await tx.order.update({
        where: { id: request.internalDelivery.orderId },
        data: {
          status: "IN_DELIVERY",
          updatedAt: new Date(),
        },
      })

      // Reject all other pending requests for this delivery
      await tx.deliveryRequest.updateMany({
        where: {
          internalDeliveryId: request.internalDeliveryId,
          id: { not: requestId },
          status: "PENDING",
        },
        data: {
          status: "REJECTED",
          respondedAt: new Date(),
          respondedById: session.user!.id,
          responseNote: "Another personnel was assigned to this delivery",
        },
      })

      return { request: updatedRequest, delivery: updatedDelivery }
    })

    revalidateTag("orders")
    revalidateTag("delivery-requests")
    revalidatePath("/[lang]/delivery", "layout")

    return { data: result, error: null }
  } catch (err) {
    return { data: null, error: getErrorMessage(err) }
  }
}

// ============================================================================
// ADMIN: REJECT DELIVERY REQUEST
// ============================================================================

export async function rejectDeliveryRequest(
  requestId: string,
  responseNote?: string
) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { data: null, error: "Unauthorized" }
    }

    // TODO: Add permission check for admin/warehouse manager

    // Find the request
    const request = await db.deliveryRequest.findUnique({
      where: { id: requestId },
    })

    if (!request) {
      return { data: null, error: "Request not found" }
    }

    if (request.status !== "PENDING") {
      return { data: null, error: "Request is no longer pending" }
    }

    // Reject the request
    const updatedRequest = await db.deliveryRequest.update({
      where: { id: requestId },
      data: {
        status: "REJECTED",
        respondedAt: new Date(),
        respondedById: session.user.id,
        responseNote,
      },
    })

    revalidateTag("delivery-requests")
    revalidatePath("/[lang]/delivery", "layout")

    return { data: updatedRequest, error: null }
  } catch (err) {
    return { data: null, error: getErrorMessage(err) }
  }
}
