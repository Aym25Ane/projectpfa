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
 * If warehouse city === destination city, use localFee if available, otherwise use fee
 * If warehouse city !== destination city, use inter-city fee
 * Now also filters by the warehouse's delivery company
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

    const isLocal =
      warehouse.city.toLowerCase() === destinationCity.toLowerCase()

    // Build where conditions - filter by delivery company if warehouse has one
    const baseConditions: any = {
      city: {
        equals: destinationCity,
        mode: "insensitive",
      },
    }

    // Add company filter if warehouse has a delivery company
    if (warehouse.deliveryCompanyId) {
      baseConditions.companyId = warehouse.deliveryCompanyId
    }

    // Search for delivery fees with multiple fallback options
    let deliveryFee = await db.deliveryFee.findFirst({
      where: {
        ...baseConditions,
        OR: [
          { warehouses: { some: { warehouseId: warehouseId } } }, // Specific to this warehouse
          { warehouses: { none: {} } }, // General delivery fee (no warehouses linked)
        ],
      },
      orderBy: [
        { deliveryType: isLocal ? "asc" : "desc" }, // Prefer LOCAL for local deliveries
      ],
      include: {
        warehouses: {
          include: { warehouse: true },
        },
      },
    })

    // If still no fee found, try default fee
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

    // Determine which fee to use - CRITICAL: Use localFee for local deliveries
    let actualFee: number

    if (
      isLocal &&
      deliveryFee.localFee !== null &&
      deliveryFee.localFee !== undefined
    ) {
      // Use local fee if available and it's a local delivery
      actualFee = deliveryFee.localFee
      console.log(
        `Local delivery detected: Using localFee ${deliveryFee.localFee} DH instead of regular fee ${deliveryFee.fee} DH`
      )
    } else {
      // Use regular fee for inter-city or when local fee is not set
      actualFee = deliveryFee.fee
      console.log(
        `${isLocal ? "Local delivery but no localFee set" : "Inter-city delivery"}: Using regular fee ${deliveryFee.fee} DH`
      )
    }

    return {
      fee: actualFee,
      deliveryFeeId: deliveryFee.id,
      isLocal,
      deliveryType: isLocal ? "LOCAL" : "INTER_CITY",
    }
  } catch (error) {
    console.error("Error calculating delivery fee:", error)
    return null
  }
}

/**
 * Get available delivery fees for a destination city
 * Returns both local and inter-city options when applicable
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

    const isLocal =
      warehouse.city.toLowerCase() === destinationCity.toLowerCase()

    const deliveryFees = await db.deliveryFee.findMany({
      where: {
        OR: [
          {
            city: {
              equals: destinationCity,
              mode: "insensitive",
            },
            warehouses: { some: { warehouseId: warehouseId } },
          },
          {
            city: {
              equals: destinationCity,
              mode: "insensitive",
            },
            warehouses: { none: {} },
          },
          {
            isDefault: true,
            deliveryType: "INTER_CITY",
          },
        ],
      },
      include: {
        warehouses: {
          include: { warehouse: true },
        },
      },
    })

    return deliveryFees.map((fee) => ({
      id: fee.id,
      fee: fee.fee,
      localFee: fee.localFee,
      deliveryType: fee.deliveryType,
      isLocal,
      actualFee: isLocal && fee.localFee !== null ? fee.localFee : fee.fee,
      description:
        isLocal && fee.localFee !== null
          ? `Local delivery (${fee.localFee} DH)`
          : `Inter-city delivery (${fee.fee} DH)`,
    }))
  } catch (error) {
    console.error("Error getting delivery fees for city:", error)
    return []
  }
}
