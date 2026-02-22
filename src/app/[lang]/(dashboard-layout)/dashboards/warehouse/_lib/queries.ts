"use server"

import { unstable_cache } from "next/cache"
import { auth } from "@/auth"

import type { StockMovementHistory, WarehouseStats } from "../types"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

// Get warehouse managed by current user
export async function getCurrentManagedWarehouse() {
  await requirePermission("dashboard:warehouse:access")

  const session = await auth()
  if (!session?.user?.id) {
    throw new Error("Unauthorized")
  }

  return await unstable_cache(
    async () => {
      const warehouse = await db.warehouse.findFirst({
        where: {
          managers: {
            some: { id: session.user.id },
          },
          isActive: true,
        },
        select: {
          id: true,
          name: true,
          address: true,
          city: true,
          isActive: true,
          managers: {
            select: {
              firstName: true,
              lastName: true,
              email: true,
            },
          },
        },
      })

      return warehouse
    },
    [`managed-warehouse-${session.user.id}`],
    {
      revalidate: 300, // 5 minutes
      tags: ["warehouse-stats", `user-${session.user.id}`],
    }
  )()
}

// Get warehouse stats for current manager's warehouse
export async function getMyWarehouseStats(): Promise<WarehouseStats> {
  await requirePermission("dashboard:warehouse:access")

  const session = await auth()
  if (!session?.user?.id) {
    throw new Error("Unauthorized")
  }

  const managedWarehouse = await getCurrentManagedWarehouse()
  if (!managedWarehouse) {
    throw new Error("No managed warehouse found")
  }

  return await unstable_cache(
    async () => {
      // Get stock summary in a single query
      const stockSummary = await db.warehouseStock.aggregate({
        where: { warehouseId: managedWarehouse.id },
        _sum: {
          quantity: true,
          reservedQuantity: true,
        },
        _count: {
          id: true,
        },
      })

      // Get low stock and out of stock counts efficiently
      const [lowStockCount, outOfStockCount, uniqueProductsCount] =
        await Promise.all([
          db.warehouseStock.count({
            where: {
              warehouseId: managedWarehouse.id,
              quantity: { gt: 0, lte: 5 },
            },
          }),
          db.warehouseStock.count({
            where: {
              warehouseId: managedWarehouse.id,
              quantity: 0,
            },
          }),
          db.warehouseStock.groupBy({
            by: ["productVariantAssignmentId"],
            where: { warehouseId: managedWarehouse.id },
            _count: true,
          }),
        ])

      // Get total value (only warehouse selling price relevant for manager)
      const stockWithPrices = await db.warehouseStock.findMany({
        where: {
          warehouseId: managedWarehouse.id,
          quantity: { gt: 0 },
        },
        select: {
          quantity: true,
          productVariantAssignment: {
            select: {
              product: {
                select: {
                  wareHousePrice: true,
                },
              },
            },
          },
        },
      })

      const totalValue = stockWithPrices.reduce(
        (sum, stock) =>
          sum +
          stock.quantity *
            stock.productVariantAssignment.product.wareHousePrice,
        0
      )

      const totalQuantity = stockSummary._sum.quantity || 0
      const reservedQuantity = stockSummary._sum.reservedQuantity || 0
      const availableQuantity = totalQuantity - reservedQuantity

      return {
        totalProducts: uniqueProductsCount.length,
        totalVariants: stockSummary._count.id,
        totalQuantity,
        availableQuantity,
        reservedQuantity,
        totalValue,
        lowStockCount,
        outOfStockCount,
      }
    },
    [`my-warehouse-stats-${managedWarehouse.id}`],
    {
      revalidate: 180, // 3 minutes for faster updates
      tags: [
        "warehouse-stats",
        `warehouse-${managedWarehouse.id}`,
        `user-${session.user.id}`,
      ],
    }
  )()
}

// Get stock movement history for current manager's warehouse
export async function getMyWarehouseStockHistory(
  page = 1,
  limit = 20
): Promise<{ movements: StockMovementHistory[]; pagination: any }> {
  await requirePermission("dashboard:warehouse:access")

  const session = await auth()
  if (!session?.user?.id) {
    throw new Error("Unauthorized")
  }

  // First get the user's managed warehouse
  const managedWarehouse = await getCurrentManagedWarehouse()
  if (!managedWarehouse) {
    throw new Error("No managed warehouse found")
  }

  return await unstable_cache(
    async () => {
      const offset = (page - 1) * limit

      const movements = await db.stockMovement.findMany({
        where: {
          OR: [
            { fromWarehouseId: managedWarehouse.id },
            { toWarehouseId: managedWarehouse.id },
          ],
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
              product: {
                select: {
                  name: true,
                  code: true,
                },
              },
              productVariant: {
                select: {
                  name: true,
                  sku: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: offset,
        take: limit,
      })

      const totalCount = await db.stockMovement.count({
        where: {
          OR: [
            { fromWarehouseId: managedWarehouse.id },
            { toWarehouseId: managedWarehouse.id },
          ],
        },
      })

      const formattedMovements: StockMovementHistory[] = movements.map(
        (movement: any) => ({
          id: movement.id,
          type: movement.type as any,
          quantity: movement.quantity,
          fromLocation: movement.fromLocation || undefined,
          toLocation: movement.toLocation || undefined,
          notes: movement.notes || undefined,
          user: movement.user,
          createdAt: movement.createdAt,
        })
      )

      return {
        movements: formattedMovements,
        pagination: {
          page,
          limit,
          total: totalCount,
          totalPages: Math.ceil(totalCount / limit),
        },
      }
    },
    [`my-warehouse-stock-history-${managedWarehouse.id}-${page}-${limit}`],
    {
      revalidate: 300, // 5 minutes
      tags: [
        "stock-movements",
        `warehouse-${managedWarehouse.id}`,
        `user-${session.user.id}`,
      ],
    }
  )()
}
