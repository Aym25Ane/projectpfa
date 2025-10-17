"use server"

import { db } from "@/lib/prisma"

/**
 * Validates that a warehouse exists and is active
 * @param warehouseId - The warehouse ID to validate
 * @returns The warehouse if valid, null otherwise
 */
export async function validateWarehouse(warehouseId: number) {
  try {
    const warehouse = await db.warehouse.findUnique({
      where: { id: warehouseId },
      select: {
        id: true,
        name: true,
        isActive: true,
      },
    })

    // Return warehouse only if it exists and is active
    if (warehouse && warehouse.isActive) {
      return warehouse
    }

    return null
  } catch (error) {
    console.error(`Error validating warehouse ${warehouseId}:`, error)
    return null
  }
}
