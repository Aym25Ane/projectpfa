"use server"

import { db } from "@/lib/prisma"
import type { DeliveryType } from "@prisma/client"

/**
 * Determines the delivery type based on warehouse city and delivery city
 */
export function determineDeliveryType(
  warehouseCity: string | null, 
  deliveryCity: string
): DeliveryType {
  if (!warehouseCity) {
    return "INTER_CITY" // No warehouse specified = inter-city default
  }
  
  return warehouseCity.toLowerCase() === deliveryCity.toLowerCase() 
    ? "LOCAL" 
    : "INTER_CITY"
}

/**
 * Gets the appropriate delivery fee for an order
 * This function implements the business logic you described:
 * - If order is fulfilled from a warehouse in the same city as delivery = LOCAL fee
 * - If order is fulfilled from a warehouse in different city = INTER_CITY fee
 */
export async function getDeliveryFeeForOrder(
  deliveryCity: string,
  warehouseId?: number
) {
  try {
    // First, try to find a specific delivery fee for the warehouse-city combination
    if (warehouseId) {
      const warehouse = await db.warehouse.findUnique({
        where: { id: warehouseId },
        select: { city: true }
      })

      if (warehouse) {
        const deliveryType = determineDeliveryType(warehouse.city, deliveryCity)
        
        // Try to find specific delivery fee for this warehouse and city
        const specificFee = await db.deliveryFee.findFirst({
          where: {
            city: deliveryCity,
            warehouseId: warehouseId,
            deliveryType: deliveryType
          }
        })

        if (specificFee) {
          return {
            deliveryFee: specificFee,
            type: deliveryType,
            source: 'warehouse-specific' as const
          }
        }

        // If no specific fee, try to find a general fee for this delivery type and city
        const generalFee = await db.deliveryFee.findFirst({
          where: {
            city: deliveryCity,
            warehouseId: null,
            deliveryType: deliveryType
          }
        })

        if (generalFee) {
          return {
            deliveryFee: generalFee,
            type: deliveryType,
            source: 'general' as const
          }
        }
      }
    }

    // Fallback: Find any inter-city fee for the delivery city
    const fallbackFee = await db.deliveryFee.findFirst({
      where: {
        city: deliveryCity,
        deliveryType: "INTER_CITY",
        isDefault: true
      }
    })

    if (fallbackFee) {
      return {
        deliveryFee: fallbackFee,
        type: "INTER_CITY" as const,
        source: 'fallback' as const
      }
    }

    // No delivery fee found
    return null
  } catch (error) {
    console.error("Error getting delivery fee for order:", error)
    return null
  }
}

/**
 * Creates delivery fees for a warehouse in all cities where they don't exist
 * This helps set up local delivery fees when a new warehouse is created
 */
export async function createLocalDeliveryFeesForWarehouse(
  warehouseId: number,
  localFee: number,
  localReturnFee: number
) {
  try {
    const warehouse = await db.warehouse.findUnique({
      where: { id: warehouseId },
      select: { city: true, name: true }
    })

    if (!warehouse) {
      throw new Error("Warehouse not found")
    }

    // Check if local delivery fee already exists for this warehouse's city
    const existingLocalFee = await db.deliveryFee.findFirst({
      where: {
        city: warehouse.city,
        warehouseId: warehouseId,
        deliveryType: "LOCAL"
      }
    })

    if (!existingLocalFee) {
      // Create local delivery fee for the warehouse's own city
      await db.deliveryFee.create({
        data: {
          reference: `LOCAL-${warehouse.name.replace(/\s+/g, '-').toUpperCase()}-${warehouse.city.replace(/\s+/g, '-').toUpperCase()}`,
          city: warehouse.city,
          warehouseId: warehouseId,
          fee: localFee,
          returnFee: localReturnFee,
          deliveryType: "LOCAL",
          isDefault: false
        }
      })
    }

    return { success: true }
  } catch (error) {
    console.error("Error creating local delivery fees:", error)
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" }
  }
}

/**
 * Validates delivery fee business rules
 */
export async function validateDeliveryFeeRules(
  city: string,
  warehouseId: number | null,
  deliveryType: DeliveryType
) {
  // If warehouse is specified, validate that delivery type matches the business logic
  if (warehouseId && deliveryType) {
    const warehouse = await db.warehouse.findUnique({
      where: { id: warehouseId },
      select: { city: true }
    })

    if (warehouse) {
      const expectedType = determineDeliveryType(warehouse.city, city)
      if (expectedType !== deliveryType) {
        return {
          isValid: false,
          message: `Delivery type should be ${expectedType} for ${warehouse.city} → ${city}`
        }
      }
    }
  }

  return { isValid: true }
}
