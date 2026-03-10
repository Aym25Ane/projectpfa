"use server"

import type { DeliveryType } from "@prisma/client"

import { db } from "@/lib/prisma"

/**
 * Determines the delivery type based on warehouse-city link
 * A delivery is LOCAL only if the warehouse has isLocalFeeLink=true to a LOCAL fee for that city
 * Falls back to geographic comparison if no explicit link exists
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
 * LOCAL delivery is only applied if the warehouse is explicitly linked
 * to the city's LOCAL delivery fee via isLocalFeeLink=true.
 * Otherwise, INTER_CITY fee is used.
 */
export async function getDeliveryFeeForOrder(
  deliveryCity: string,
  warehouseId?: number
) {
  try {
    if (warehouseId) {
      // Step 1: Check if this warehouse has an explicit LOCAL fee link (isLocalFeeLink=true)
      const localFeeLink = await db.deliveryFee.findFirst({
        where: {
          city: deliveryCity,
          deliveryType: "LOCAL",
          warehouses: {
            some: {
              warehouseId: warehouseId,
              isLocalFeeLink: true,
            },
          },
        },
      })

      if (localFeeLink) {
        return {
          deliveryFee: localFeeLink,
          type: "LOCAL" as const,
          source: "warehouse-specific" as const,
        }
      }

      // Step 2: No local fee link → find ANY delivery fee for this city
      // and use its `fee` field for inter-city pricing
      const cityFee = await db.deliveryFee.findFirst({
        where: {
          city: deliveryCity,
        },
      })

      if (cityFee) {
        return {
          deliveryFee: cityFee,
          type: "INTER_CITY" as const,
          source: "general" as const,
        }
      }
    }

    // Fallback: Find any default fee
    const fallbackFee = await db.deliveryFee.findFirst({
      where: {
        isDefault: true,
      },
    })

    if (fallbackFee) {
      return {
        deliveryFee: fallbackFee,
        type: "INTER_CITY" as const,
        source: "fallback" as const,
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
      select: { city: true, name: true },
    })

    if (!warehouse) {
      throw new Error("Warehouse not found")
    }

    // Check if local delivery fee already exists for this warehouse's city
    const existingLocalFee = await db.deliveryFee.findFirst({
      where: {
        city: warehouse.city,
        warehouses: {
          some: {
            warehouseId: warehouseId,
          },
        },
        deliveryType: "LOCAL",
      },
    })

    if (!existingLocalFee) {
      // Create local delivery fee for the warehouse's own city and link it to this warehouse
      await db.deliveryFee.create({
        data: {
          reference: `LOCAL-${warehouse.name.replace(/\s+/g, "-").toUpperCase()}-${warehouse.city.replace(/\s+/g, "-").toUpperCase()}`,
          city: warehouse.city,
          fee: localFee,
          returnFee: localReturnFee,
          deliveryType: "LOCAL",
          isDefault: false,
          warehouses: {
            create: {
              warehouseId: warehouseId,
            },
          },
        },
      })
    }

    return { success: true }
  } catch (error) {
    console.error("Error creating local delivery fees:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    }
  }
}

/**
 * Validates delivery fee business rules
 */
export async function validateDeliveryFeeRules(
  city: string,
  warehouseIds: number[],
  deliveryType: DeliveryType
) {
  // If warehouses are specified, validate that delivery type matches the business logic
  if (warehouseIds && warehouseIds.length > 0 && deliveryType) {
    // Get all warehouses
    const warehouses = await db.warehouse.findMany({
      where: { id: { in: warehouseIds } },
      select: { id: true, city: true },
    })

    // Check if any warehouse has a mismatched delivery type
    for (const warehouse of warehouses) {
      const expectedType = determineDeliveryType(warehouse.city, city)
      if (expectedType !== deliveryType) {
        return {
          isValid: false,
          message: `Delivery type should be ${expectedType} for warehouse city ${warehouse.city} → ${city}`,
        }
      }
    }
  }

  return { isValid: true }
}
