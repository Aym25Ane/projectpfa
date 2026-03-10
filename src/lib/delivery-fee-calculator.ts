"use server"

import { db } from "@/lib/prisma"

interface DeliveryFeeCalculation {
  deliveryFeeId: number
  amount: number
  type: "LOCAL" | "INTER_CITY"
  description: string
}

/**
 * Calculate the appropriate delivery fee for an order
 * LOCAL delivery is only applied if the warehouse is explicitly linked
 * to the city's LOCAL delivery fee via isLocalFeeLink=true.
 * @param warehouseId - The warehouse fulfilling the order
 * @param destinationCity - The city where the order will be delivered
 * @returns Promise<DeliveryFeeCalculation | null>
 */
export async function calculateDeliveryFee(
  warehouseId: number,
  destinationCity: string
): Promise<DeliveryFeeCalculation | null> {
  try {
    // Get the warehouse details
    const warehouse = await db.warehouse.findUnique({
      where: { id: warehouseId },
      select: { id: true, name: true, city: true },
    })

    if (!warehouse) {
      throw new Error("Warehouse not found")
    }

    // Step 1: Check if this warehouse has an explicit LOCAL fee link (isLocalFeeLink=true)
    const localDeliveryFee = await db.deliveryFee.findFirst({
      where: {
        city: destinationCity,
        warehouses: {
          some: {
            warehouseId: warehouseId,
            isLocalFeeLink: true,
          },
        },
        deliveryType: "LOCAL",
      },
    })

    if (localDeliveryFee && localDeliveryFee.localFee !== null) {
      return {
        deliveryFeeId: localDeliveryFee.id,
        amount: localDeliveryFee.localFee,
        type: "LOCAL",
        description: `Local delivery in ${destinationCity} from ${warehouse.name}`,
      }
    }

    // Fallback to regular fee if local fee record exists but localFee is not set
    if (localDeliveryFee) {
      return {
        deliveryFeeId: localDeliveryFee.id,
        amount: localDeliveryFee.fee,
        type: "LOCAL",
        description: `Local delivery in ${destinationCity} from ${warehouse.name} (using standard rate)`,
      }
    }

    // Step 2: No local fee link → find ANY delivery fee for this city and use its `fee` field
    const cityDeliveryFee = await db.deliveryFee.findFirst({
      where: {
        city: destinationCity,
      },
    })

    if (cityDeliveryFee) {
      return {
        deliveryFeeId: cityDeliveryFee.id,
        amount: cityDeliveryFee.fee,
        type: "INTER_CITY",
        description: `Inter-city delivery from ${warehouse.name} to ${destinationCity}`,
      }
    }

    // No delivery fee found
    return null
  } catch (error) {
    console.error("Error calculating delivery fee:", error)
    return null
  }
}

/**
 * Get available delivery options for a warehouse to help sellers see pricing
 * @param warehouseId - The warehouse ID
 * @returns Promise<Array<{city: string, localFee: number | null, interCityFee: number}>>
 */
export async function getDeliveryOptionsForWarehouse(warehouseId: number) {
  try {
    const warehouse = await db.warehouse.findUnique({
      where: { id: warehouseId },
      select: { id: true, name: true, city: true },
    })

    if (!warehouse) {
      throw new Error("Warehouse not found")
    }

    // Get all delivery fees that are linked to this warehouse or are general (no warehouse links)
    const deliveryFees = await db.deliveryFee.findMany({
      where: {
        OR: [
          {
            warehouses: {
              some: {
                warehouseId: warehouseId,
              },
            },
          },
          {
            warehouses: {
              none: {},
            },
          },
        ],
      },
      include: {
        warehouses: true,
      },
      orderBy: [{ city: "asc" }],
    })

    // Group by city and determine best pricing
    const cityOptions = new Map<
      string,
      {
        city: string
        localFee: number | null
        interCityFee: number
        isWarehouseCity: boolean
      }
    >()

    for (const fee of deliveryFees) {
      const isWarehouseCity =
        warehouse.city.toLowerCase() === fee.city.toLowerCase()
      const key = fee.city.toLowerCase()
      const isWarehouseSpecific = fee.warehouses.some(
        (w) => w.warehouseId === warehouseId
      )

      if (!cityOptions.has(key)) {
        cityOptions.set(key, {
          city: fee.city,
          localFee: null,
          interCityFee: fee.fee,
          isWarehouseCity,
        })
      }

      const existing = cityOptions.get(key)!

      // Update local fee if this fee is linked to this warehouse and has localFee set
      if (isWarehouseSpecific && fee.localFee !== null && isWarehouseCity) {
        existing.localFee = fee.localFee
      }

      // Update inter-city fee if this is warehouse-specific (preferred) or better general fee
      if (isWarehouseSpecific || existing.interCityFee > fee.fee) {
        existing.interCityFee = fee.fee
      }
    }

    return Array.from(cityOptions.values()).sort((a, b) => {
      // Sort warehouse city first, then alphabetically
      if (a.isWarehouseCity && !b.isWarehouseCity) return -1
      if (!a.isWarehouseCity && b.isWarehouseCity) return 1
      return a.city.localeCompare(b.city)
    })
  } catch (error) {
    console.error("Error getting delivery options:", error)
    return []
  }
}
