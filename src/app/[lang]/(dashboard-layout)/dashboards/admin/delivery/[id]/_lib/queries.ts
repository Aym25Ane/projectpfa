import "server-only"

import { notFound } from "next/navigation"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

export async function getDeliveryOrderDetails(id: string) {
  await requirePermission("delivery:view")

  const deliveryOrder = await db.deliveryOrder.findUnique({
    where: { id },
    include: {
      order: {
        include: {
          seller: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              storeName: true,
              phone: true,
              email: true,
            },
          },
          customer: true,
          orderItems: {
            include: {
              productVariantAssignment: {
                include: {
                  product: {
                    select: { id: true, name: true, images: true },
                  },
                  productVariant: {
                    select: { id: true, sku: true },
                  },
                },
              },
            },
          },
          deliveryFee: true,
        },
      },
      company: {
        select: {
          id: true,
          name: true,
          code: true,
          logo: true,
          website: true,
        },
      },
      warehouse: {
        select: {
          id: true,
          name: true,
          city: true,
          address: true,
        },
      },
      currentExternalStatus: {
        select: {
          id: true,
          code: true,
          name: true,
          color: true,
          description: true,
        },
      },
      statusHistory: {
        orderBy: { createdAt: "desc" },
        include: {
          changedBy: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
          externalStatus: {
            select: { code: true, name: true },
          },
        },
      },
    },
  })

  if (!deliveryOrder) {
    notFound()
  }

  return deliveryOrder
}

export type DeliveryOrderDetails = Awaited<
  ReturnType<typeof getDeliveryOrderDetails>
>
