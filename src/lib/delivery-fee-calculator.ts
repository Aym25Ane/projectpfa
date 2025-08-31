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

    const isLocalDelivery = warehouse.city.toLowerCase() === destinationCity.toLowerCase()

    if (isLocalDelivery) {
      // Try to find a specific local delivery fee for this warehouse and city
      const localDeliveryFee = await db.deliveryFee.findFirst({
        where: {
          city: destinationCity,
          warehouseId: warehouseId,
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

      // Fallback to regular fee if no local fee is set
      if (localDeliveryFee) {
        return {
          deliveryFeeId: localDeliveryFee.id,
          amount: localDeliveryFee.fee,
          type: "LOCAL",
          description: `Local delivery in ${destinationCity} from ${warehouse.name} (using standard rate)`,
        }
      }
    }

    // Look for inter-city delivery fee (either specific to this warehouse or general)
    const interCityDeliveryFee = await db.deliveryFee.findFirst({
      where: {
        city: destinationCity,
        OR: [
          { warehouseId: warehouseId },
          { warehouseId: null, isDefault: true },
        ],
      },
      orderBy: [
        { warehouseId: "desc" }, // Prefer warehouse-specific fees
        { isDefault: "desc" },   // Then default fees
      ],
    })

    if (interCityDeliveryFee) {
      return {
        deliveryFeeId: interCityDeliveryFee.id,
        amount: interCityDeliveryFee.fee,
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

    // Get all delivery fees that apply to this warehouse or are general
    const deliveryFees = await db.deliveryFee.findMany({
      where: {
        OR: [
          { warehouseId: warehouseId },
          { warehouseId: null },
        ],
      },
      orderBy: [
        { city: "asc" },
        { warehouseId: "desc" }, // Warehouse-specific first
      ],
    })

    // Group by city and determine best pricing
    const cityOptions = new Map<string, {
      city: string
      localFee: number | null
      interCityFee: number
      isWarehouseCity: boolean
    }>()

    for (const fee of deliveryFees) {
      const isWarehouseCity = warehouse.city.toLowerCase() === fee.city.toLowerCase()
      const key = fee.city.toLowerCase()

      if (!cityOptions.has(key)) {
        cityOptions.set(key, {
          city: fee.city,
          localFee: null,
          interCityFee: fee.fee,
          isWarehouseCity,
        })
      }

      const existing = cityOptions.get(key)!

      // Update local fee if this is a warehouse-specific fee and has localFee set
      if (fee.warehouseId === warehouseId && fee.localFee !== null && isWarehouseCity) {
        existing.localFee = fee.localFee
      }

      // Update inter-city fee if this is warehouse-specific (preferred) or better general fee
      if (fee.warehouseId === warehouseId || existing.interCityFee > fee.fee) {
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
