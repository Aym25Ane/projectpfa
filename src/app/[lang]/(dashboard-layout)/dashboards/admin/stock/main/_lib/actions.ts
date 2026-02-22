"use server"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

// Get stock movement history for a product
export async function getStockMovementHistory(
  productId: number,
  limit: number = 50
) {
  await requirePermission("stock:view")

  try {
    const movements = await db.stockMovement.findMany({
      where: {
        productVariantAssignment: {
          productId,
        },
      },
      include: {
        user: {
          select: {
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        productVariantAssignment: {
          include: {
            productVariant: {
              include: {
                color: true,
                size: true,
                customType: true,
              },
            },
          },
        },
        fromWarehouse: {
          select: {
            name: true,
            city: true,
          },
        },
        toWarehouse: {
          select: {
            name: true,
            city: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      take: limit,
    })

    return {
      success: true,
      data: movements,
    }
  } catch (error) {
    console.error("Error fetching stock movement history:", error)
    return {
      success: false,
      error: "Failed to fetch stock movement history",
    }
  }
}
