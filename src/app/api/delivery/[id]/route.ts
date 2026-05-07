import { NextResponse } from "next/server"
import { auth } from "@/auth"

import { db } from "@/lib/prisma"
import { hasPermission } from "@/lib/rbac"

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth()

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const allowed = await hasPermission(
      session.user.id,
      "dashboard:delivery:access"
    )
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { id: deliveryId } = await params

    // Get the delivery personnel profile
    const personnel = await db.deliveryPersonnel.findUnique({
      where: { userId: session.user.id },
    })

    if (!personnel) {
      return NextResponse.json(
        { error: "Delivery personnel profile not found" },
        { status: 403 }
      )
    }

    // Fetch the delivery with related order data
    const delivery = await db.internalDelivery.findUnique({
      where: {
        id: deliveryId,
        deliveryPersonnelId: personnel.id, // Ensure they can only see their own deliveries
      },
      include: {
        order: {
          include: {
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
            fulfillmentWarehouse: { select: { name: true, address: true } },
          },
        },
        warehouse: { select: { name: true, address: true } },
      },
    })

    if (!delivery) {
      return NextResponse.json({ error: "Delivery not found" }, { status: 404 })
    }

    // Transform for client with proper types
    const orderItems = delivery.order.orderItems.map((item) => ({
      id: item.id,
      quantity: item.quantity,
      productVariantAssignment: item.productVariantAssignment
        ? {
            product: item.productVariantAssignment.product,
            productVariant: item.productVariantAssignment.productVariant,
          }
        : null,
    }))

    return NextResponse.json({
      id: delivery.id,
      deliveryNumber: delivery.deliveryNumber,
      status: delivery.status,
      recipientName: delivery.recipientName,
      recipientPhone: delivery.recipientPhone,
      recipientAddress: delivery.recipientAddress,
      recipientCity: delivery.recipientCity,
      codAmount: delivery.codAmount,
      codCollected: delivery.codCollected,
      deliveryFeeAmount: delivery.deliveryFeeAmount,
      personnelNotes: delivery.personnelNotes,
      failureReason: delivery.failureReason,
      assignedAt: delivery.assignedAt?.toISOString(),
      pickedUpAt: delivery.pickedUpAt?.toISOString(),
      completedAt: delivery.completedAt?.toISOString(),
      updatedAt: delivery.updatedAt.toISOString(),
      order: {
        id: delivery.order.id,
        orderNumber: delivery.order.orderNumber,
        totalAmount: Number(delivery.order.totalPrice),
        orderItems,
        warehouse: delivery.order.fulfillmentWarehouse,
      },
      warehouse: delivery.warehouse,
    })
  } catch (error) {
    console.error("Error fetching delivery:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
