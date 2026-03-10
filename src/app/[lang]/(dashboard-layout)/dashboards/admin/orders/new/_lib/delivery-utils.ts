"use server"

import { db } from "@/lib/prisma"

export interface DeliveryFeeResult {
  fee: number
  deliveryFeeId: number
  isLocal: boolean
  deliveryType: "LOCAL" | "INTER_CITY"
}

/**
 * Calculate delivery fee based on warehouse and destination city
 * LOCAL delivery is only applied if the warehouse is explicitly linked
 * to the city's LOCAL delivery fee via isLocalFeeLink=true.
 * Otherwise, INTER_CITY fee is used.
 * Also filters by the warehouse's delivery company.
 */
export async function calculateDeliveryFee(
  warehouseId: number,
  destinationCity: string
): Promise<DeliveryFeeResult | null> {
  try {
    // Get warehouse information including delivery company
    const warehouse = await db.warehouse.findUnique({
      where: { id: warehouseId },
      select: { city: true, deliveryCompanyId: true },
    })

    if (!warehouse) {
      throw new Error("Warehouse not found")
    }

    // Build base conditions - filter by delivery company if warehouse has one
    const baseConditions: any = {
      city: {
        equals: destinationCity,
        mode: "insensitive",
      },
    }

    if (warehouse.deliveryCompanyId) {
      baseConditions.companyId = warehouse.deliveryCompanyId
    }

    // Step 1: Check if this warehouse has an explicit LOCAL fee link (isLocalFeeLink=true) for this city
    const localFeeLink = await db.deliveryFee.findFirst({
      where: {
        ...baseConditions,
        deliveryType: "LOCAL",
        warehouses: {
          some: {
            warehouseId: warehouseId,
            isLocalFeeLink: true,
          },
        },
      },
      include: {
        warehouses: {
          include: { warehouse: true },
        },
      },
    })

    if (localFeeLink) {
      // This warehouse IS explicitly linked to a local fee for this city
      const actualFee =
        localFeeLink.localFee !== null && localFeeLink.localFee !== undefined
          ? localFeeLink.localFee
          : localFeeLink.fee

      console.log(
        `Local delivery detected (warehouse linked via isLocalFeeLink): Using ${localFeeLink.localFee !== null ? `localFee ${localFeeLink.localFee}` : `fee ${localFeeLink.fee}`} DH`
      )

      return {
        fee: actualFee,
        deliveryFeeId: localFeeLink.id,
        isLocal: true,
        deliveryType: "LOCAL",
      }
    }

    // Step 2: No local fee link → find the delivery fee for this city
    // Look for ANY delivery fee for this city+company (regardless of deliveryType)
    // and use its `fee` field for inter-city pricing
    let deliveryFee = await db.deliveryFee.findFirst({
      where: baseConditions,
      include: {
        warehouses: {
          include: { warehouse: true },
        },
      },
    })

    // Fallback to default fee
    if (!deliveryFee) {
      deliveryFee = await db.deliveryFee.findFirst({
        where: {
          isDefault: true,
        },
        include: {
          warehouses: {
            include: { warehouse: true },
          },
        },
      })
    }

    if (!deliveryFee) {
      return null
    }

    console.log(
      `Inter-city delivery: Using regular fee ${deliveryFee.fee} DH`
    )

    return {
      fee: deliveryFee.fee,
      deliveryFeeId: deliveryFee.id,
      isLocal: false,
      deliveryType: "INTER_CITY",
    }
  } catch (error) {
    console.error("Error calculating delivery fee:", error)
    return null
  }
}

/**
 * Get available delivery fees for a destination city
 * Returns both local and inter-city options when applicable
 * LOCAL option is only included if the warehouse has isLocalFeeLink=true
 */
export async function getDeliveryFeesForCity(
  warehouseId: number,
  destinationCity: string
) {
  try {
    const warehouse = await db.warehouse.findUnique({
      where: { id: warehouseId },
      select: { city: true },
    })

    if (!warehouse) {
      return []
    }

    // Check if this warehouse has an explicit local fee link for this city
    const hasLocalFeeLink = await db.deliveryFeeWarehouse.findFirst({
      where: {
        warehouseId: warehouseId,
        isLocalFeeLink: true,
        deliveryFee: {
          city: {
            equals: destinationCity,
            mode: "insensitive",
          },
          deliveryType: "LOCAL",
        },
      },
    })

    const isLocal = !!hasLocalFeeLink

    // Get all delivery fees for this city
    const deliveryFees = await db.deliveryFee.findMany({
      where: {
        OR: [
          {
            city: {
              equals: destinationCity,
              mode: "insensitive" as const,
            },
          },
          {
            isDefault: true,
          },
        ],
      },
      include: {
        warehouses: {
          include: { warehouse: true },
        },
      },
    })

    return deliveryFees.map((fee) => {
      // Only show as LOCAL if warehouse has isLocalFeeLink for this fee
      const feeIsLocal =
        fee.deliveryType === "LOCAL" && isLocal
      const actualFee =
        feeIsLocal && fee.localFee !== null ? fee.localFee : fee.fee

      return {
        id: fee.id,
        fee: fee.fee,
        localFee: fee.localFee,
        deliveryType: fee.deliveryType,
        isLocal: feeIsLocal,
        actualFee,
        description: feeIsLocal && fee.localFee !== null
          ? `Local delivery (${fee.localFee} DH)`
          : `Inter-city delivery (${fee.fee} DH)`,
      }
    })
  } catch (error) {
    console.error("Error getting delivery fees for city:", error)
    return []
  }
}
