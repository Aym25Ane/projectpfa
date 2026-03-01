"use server"

import { auth } from "@/auth"

import type {
  StockExportData,
  StockExportResult,
  StockExportRow,
} from "./types"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { hasPermission } from "@/lib/rbac"

/**
 * Fetch stock export data for a warehouse.
 *
 * Authorization:
 * - Admin can export any warehouse
 * - Warehouse manager can only export their own warehouse
 *
 * This is an on-demand operation (not cached) to ensure fresh data.
 */
export async function getWarehouseStockExportData(
  warehouseId: number
): Promise<StockExportResult> {
  try {
    await requirePermission("stock:view")

    const session = await auth()

    if (!session?.user?.id) {
      return { success: false, error: "Not authenticated" }
    }

    const userId = session.user.id

    // Check permissions
    const isAdmin = await hasPermission(userId, "dashboard:admin:access")
    const isManager = await hasPermission(userId, "dashboard:warehouse:access")

    if (!isAdmin && !isManager) {
      return { success: false, error: "Insufficient permissions" }
    }

    // If manager, verify they manage this warehouse
    if (!isAdmin && isManager) {
      const user = await db.user.findUnique({
        where: { id: userId },
        select: { managedWarehouseId: true },
      })

      if (user?.managedWarehouseId !== warehouseId) {
        return {
          success: false,
          error: "You can only export stock for your own warehouse",
        }
      }
    }

    // Fetch warehouse with stock data
    const warehouse = await db.warehouse.findUnique({
      where: { id: warehouseId },
      select: {
        id: true,
        name: true,
        stocks: {
          where: {
            quantity: { gt: 0 },
          },
          include: {
            productVariantAssignment: {
              include: {
                product: {
                  select: {
                    id: true,
                    name: true,
                    wareHousePrice: true,
                    sellingPrice: true,
                    posPrice: true,
                  },
                },
              },
            },
          },
        },
      },
    })

    if (!warehouse) {
      return { success: false, error: "Warehouse not found" }
    }

    // Aggregate stock by product (sum quantities across all variants)
    const productMap = new Map<
      number,
      {
        productName: string
        qte: number
        pa: number
        pg: number
        pv: number
      }
    >()

    for (const stock of warehouse.stocks) {
      const { product } = stock.productVariantAssignment
      const existing = productMap.get(product.id)

      if (existing) {
        existing.qte += stock.quantity
      } else {
        productMap.set(product.id, {
          productName: product.name,
          qte: stock.quantity,
          pa: product.wareHousePrice,
          pg: product.sellingPrice,
          pv: product.posPrice,
        })
      }
    }

    // Convert to rows array sorted by product name
    const rows: StockExportRow[] = Array.from(productMap.values())
      .map((item) => ({
        productName: item.productName,
        qte: item.qte,
        pa: item.pa,
        pg: item.pg,
        pv: item.pv,
        valeur: item.pa * item.qte,
      }))
      .sort((a, b) => a.productName.localeCompare(b.productName))

    // Calculate totals
    const totalQte = rows.reduce((sum, row) => sum + row.qte, 0)
    const totalValeur = rows.reduce((sum, row) => sum + row.valeur, 0)

    const data: StockExportData = {
      warehouseId: warehouse.id,
      warehouseName: warehouse.name,
      generatedAt: new Date(),
      rows,
      totals: {
        totalQte,
        totalValeur,
      },
    }

    return { success: true, data }
  } catch (error) {
    console.error("getWarehouseStockExportData error:", error)
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to generate export data",
    }
  }
}
