import "server-only"

import { auth } from "@/auth"

import { db } from "@/lib/prisma"

/**
 * Get the warehouse ID for the currently authenticated user
 * Returns null if user is not a warehouse manager
 */
export async function getCurrentUserWarehouseId(): Promise<number | null> {
  const session = await auth()
  const userId = session?.user?.id

  if (!userId) {
    return null
  }

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { managedWarehouseId: true },
  })

  return user?.managedWarehouseId ?? null
}

/**
 * Get the warehouse details for the currently authenticated user
 */
export async function getCurrentUserWarehouse() {
  const session = await auth()
  const userId = session?.user?.id

  if (!userId) {
    return null
  }

  const warehouse = await db.warehouse.findFirst({
    where: {
      managers: {
        some: { id: userId },
      },
      isActive: true,
    },
    select: {
      id: true,
      name: true,
      city: true,
      address: true,
    },
  })

  return warehouse
}
