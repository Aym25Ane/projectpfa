"use server"

import { revalidatePath, revalidateTag } from "next/cache"
import { cache } from "react"
import { auth } from "@/auth"

import { getErrorMessage } from "@/lib/handle-error"
import { db } from "@/lib/prisma"

// Type for transaction client
type TxClient = Omit<
  typeof db,
  "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends"
>

const deliveryOrderItemSelect = {
  id: true,
  quantity: true,
  productVariantAssignment: {
    select: {
      product: {
        select: {
          name: true,
        },
      },
      productVariant: {
        select: {
          name: true,
        },
      },
    },
  },
} as const

const deliveryOrderSelect = {
  id: true,
  orderNumber: true,
  totalPrice: true,
  paymentMethod: true,
  customer: {
    select: {
      name: true,
      phone: true,
    },
  },
  orderItems: {
    select: deliveryOrderItemSelect,
  },
} as const

const availableDeliverySelect = {
  id: true,
  deliveryNumber: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  deliveryNoteRef: true,
  codAmount: true,
  deliveryFeeAmount: true,
  recipientPhone: true,
  recipientAddress: true,
  recipientCity: true,
  order: {
    select: deliveryOrderSelect,
  },
  warehouse: {
    select: {
      id: true,
      name: true,
      city: true,
    },
  },
} as const

const assignedDeliverySelect = {
  ...availableDeliverySelect,
  assignedAt: true,
  pickedUpAt: true,
  startedDeliveryAt: true,
  completedAt: true,
  codCollected: true,
  attemptCount: true,
  maxAttempts: true,
  failureReason: true,
  personnelNotes: true,
} as const

const getDeliveryContext = cache(async () => {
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
})

async function getAssignedDeliveriesForPersonnel(personnelId: string) {
  return db.internalDelivery.findMany({
    where: {
      deliveryPersonnelId: personnelId,
      status: {
        notIn: ["DELIVERED", "RETURNED", "CANCELLED", "REFUSED"],
      },
    },
    select: assignedDeliverySelect,
    orderBy: [{ status: "asc" }, { createdAt: "asc" }],
  })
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
// GET AVAILABLE INTERNAL PARCELS (WAITING PICKUP, NOT ASSIGNED)
// ============================================================================

export async function getAvailableOrders() {
  try {
    const context = await getDeliveryContext()
    if (context.error || !context.personnel) {
      return { data: null, error: context.error }
    }
    const { warehouseIds } = context

    const deliveries = await db.internalDelivery.findMany({
      where: {
        warehouseId: { in: warehouseIds },
        deliveryPersonnelId: null,
        status: "WAITING_PICKUP",
      },
      select: availableDeliverySelect,
      orderBy: { createdAt: "asc" },
    })

    return { data: deliveries, error: null }
  } catch (err) {
    return { data: null, error: getErrorMessage(err) }
  }
}

// ============================================================================
// GET MY ASSIGNED DELIVERIES
// ============================================================================

export async function getMyDeliveries() {
  try {
    const context = await getDeliveryContext()
    if (context.error || !context.personnel) {
      return { data: null, error: context.error }
    }

    const deliveries = await getAssignedDeliveriesForPersonnel(
      context.personnel.id
    )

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
    const context = await getDeliveryContext()
    if (context.error || !context.personnel) {
      return { data: null, error: context.error }
    }

    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const [assigned, completed, inProgress] = await Promise.all([
      db.internalDelivery.count({
        where: {
          deliveryPersonnelId: context.personnel.id,
          assignedAt: { gte: today },
        },
      }),
      db.internalDelivery.count({
        where: {
          deliveryPersonnelId: context.personnel.id,
          completedAt: { gte: today },
          status: "DELIVERED",
        },
      }),
      db.internalDelivery.count({
        where: {
          deliveryPersonnelId: context.personnel.id,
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
// GET DELIVERY HOME DATA
// ============================================================================

export async function getDeliveryHomeData() {
  try {
    const context = await getDeliveryContext()
    if (context.error || !context.personnel) {
      return {
        personnel: null,
        stats: null,
        deliveries: [],
        error: context.error,
      }
    }

    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const [deliveries, assigned, completed, inProgress] = await Promise.all([
      getAssignedDeliveriesForPersonnel(context.personnel.id),
      db.internalDelivery.count({
        where: {
          deliveryPersonnelId: context.personnel.id,
          assignedAt: { gte: today },
        },
      }),
      db.internalDelivery.count({
        where: {
          deliveryPersonnelId: context.personnel.id,
          completedAt: { gte: today },
          status: "DELIVERED",
        },
      }),
      db.internalDelivery.count({
        where: {
          deliveryPersonnelId: context.personnel.id,
          status: {
            in: ["PICKED_UP", "IN_PROGRESS", "DISTRIBUTION"],
          },
        },
      }),
    ])

    const { personnel } = await getDeliveryPersonnel()

    return {
      personnel,
      stats: {
        assigned,
        completed,
        inProgress,
      },
      deliveries,
      error: null,
    }
  } catch (err) {
    return {
      personnel: null,
      stats: null,
      deliveries: [],
      error: getErrorMessage(err),
    }
  }
}

// ============================================================================
// GET MY PENDING REQUESTS
// ============================================================================

export async function getMyPendingRequests() {
  return { data: [], error: null }
}

// ============================================================================
// CANCEL MY DELIVERY REQUEST
// ============================================================================

export async function cancelDeliveryRequest(requestId: string) {
  void requestId
  return {
    data: null,
    error: "Delivery requests are no longer used",
  }
}

// ============================================================================
// REQUEST TO DELIVER AN ORDER
// ============================================================================

export async function requestDelivery(orderId: number, note?: string) {
  void orderId
  void note
  return {
    data: null,
    error: "Delivery requests are no longer used",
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
// PICK UP DELIVERY BY BARCODE
// ============================================================================

export async function lookupByBarcode(barcodeValue: string) {
  try {
    const context = await getDeliveryContext()
    if (context.error || !context.personnel || !context.session?.user?.id) {
      return { data: null, error: context.error }
    }

    const normalizedCode = barcodeValue.trim()

    const directDelivery = await db.internalDelivery.findFirst({
      where: {
        OR: [
          { id: normalizedCode },
          { deliveryNumber: normalizedCode },
          {
            order: {
              orderNumber: normalizedCode,
            },
          },
        ],
      },
      select: {
        id: true,
        deliveryNumber: true,
        status: true,
        deliveryPersonnelId: true,
        orderId: true,
        warehouseId: true,
        order: {
          select: {
            orderNumber: true,
          },
        },
      },
    })

    const barcodeDelivery = directDelivery
      ? null
      : await db.orderItem.findFirst({
          where: {
            productVariantAssignment: {
              barcodes: {
                some: {
                  barcodeValue: normalizedCode,
                  isActive: true,
                },
              },
            },
          },
          select: {
            order: {
              select: {
                orderNumber: true,
                internalDelivery: {
                  select: {
                    id: true,
                    deliveryNumber: true,
                    status: true,
                    deliveryPersonnelId: true,
                    orderId: true,
                    warehouseId: true,
                  },
                },
              },
            },
          },
        })

    const resolvedDelivery = directDelivery
      ? {
          orderNumber: directDelivery.order.orderNumber,
          delivery: directDelivery,
        }
      : barcodeDelivery?.order.internalDelivery
        ? {
            orderNumber: barcodeDelivery.order.orderNumber,
            delivery: barcodeDelivery.order.internalDelivery,
          }
        : null

    const delivery = resolvedDelivery?.delivery

    if (!resolvedDelivery || !delivery) {
      return { data: null, error: "No delivery found for this barcode" }
    }

    if (!context.warehouseIds.includes(delivery.warehouseId)) {
      return { data: null, error: "No delivery found for this barcode" }
    }

    if (
      delivery.deliveryPersonnelId &&
      delivery.deliveryPersonnelId !== context.personnel.id
    ) {
      return { data: null, error: "This parcel has already been picked up" }
    }

    if (delivery.deliveryPersonnelId === context.personnel.id) {
      return {
        data: {
          order: {
            orderNumber: resolvedDelivery.orderNumber,
          },
          delivery: {
            id: delivery.id,
            deliveryNumber: delivery.deliveryNumber,
            status: delivery.status,
          },
          pickupAction: "already-picked",
        },
        error: null,
      }
    }

    if (!["NEW_PARCEL", "WAITING_PICKUP"].includes(delivery.status)) {
      return {
        data: null,
        error: "This parcel is no longer waiting for pickup",
      }
    }

    const now = new Date()
    const result = await db.$transaction(async (tx: TxClient) => {
      const pickup = await tx.internalDelivery.updateMany({
        where: {
          id: delivery.id,
          deliveryPersonnelId: null,
          status: { in: ["NEW_PARCEL", "WAITING_PICKUP"] },
        },
        data: {
          deliveryPersonnelId: context.personnel!.id,
          status: "PICKED_UP",
          assignedAt: now,
          pickedUpAt: now,
          updatedAt: now,
        },
      })

      if (pickup.count === 0) {
        const currentDelivery = await tx.internalDelivery.findUnique({
          where: { id: delivery.id },
          select: {
            deliveryPersonnelId: true,
            status: true,
          },
        })

        if (
          currentDelivery?.deliveryPersonnelId &&
          currentDelivery.deliveryPersonnelId !== context.personnel!.id
        ) {
          throw new Error("This parcel has already been picked up")
        }

        throw new Error("This parcel is no longer waiting for pickup")
      }

      await tx.internalDeliveryStatusHistory.create({
        data: {
          internalDeliveryId: delivery.id,
          previousStatus: delivery.status,
          newStatus: "PICKED_UP",
          changedById: context.session!.user!.id,
          changedByType: "PERSONNEL",
          notes: "Parcel picked up by barcode scan",
        },
      })

      await tx.order.update({
        where: { id: delivery.orderId },
        data: {
          status: "IN_DELIVERY",
          updatedAt: now,
        },
      })

      return tx.internalDelivery.findUnique({
        where: { id: delivery.id },
        select: {
          id: true,
          deliveryNumber: true,
          status: true,
        },
      })
    })

    if (!result) {
      return { data: null, error: "No delivery found for this barcode" }
    }

    revalidateTag("orders")
    revalidateTag("internal-deliveries")
    revalidatePath("/[lang]/delivery", "layout")

    return {
      data: {
        order: {
          orderNumber: resolvedDelivery.orderNumber,
        },
        delivery: result,
        pickupAction: "picked-up",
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
