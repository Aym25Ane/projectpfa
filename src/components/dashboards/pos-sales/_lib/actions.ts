"use server"

import { revalidateTag } from "next/cache"
import { auth } from "@/auth"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { hasPermission } from "@/lib/rbac"

// Return a POS sale
export async function returnPOSSale(saleId: string, reason?: string) {
  try {
    await requirePermission("pos:access")

    const session = await auth()

    if (!session?.user?.id) {
      return {
        success: false,
        error: "Not authenticated",
      }
    }

    const isManager = await hasPermission(
      session.user.id,
      "dashboard:warehouse:access"
    )
    if (!isManager) {
      return {
        success: false,
        error: "Insufficient permissions",
      }
    }

    // Get user's managed warehouse
    const userWarehouse = await db.user.findUnique({
      where: { id: session.user.id },
      include: { managedWarehouse: true },
    })

    if (!userWarehouse?.managedWarehouse) {
      return {
        success: false,
        error: "You are not assigned to manage any warehouse",
      }
    }

    // Get the sale with items and customer loyalty card
    const sale = await db.pOSSale.findUnique({
      where: { id: saleId },
      include: {
        items: true,
        customer: {
          include: {
            loyaltyCard: true,
          },
        },
      },
    })

    if (!sale) {
      return {
        success: false,
        error: "Sale not found",
      }
    }

    if (sale.warehouseId !== userWarehouse.managedWarehouse.id) {
      return {
        success: false,
        error: "You can only return sales from your warehouse",
      }
    }

    if (sale.status === "RETURNED") {
      return {
        success: false,
        error: "Sale has already been returned",
      }
    }

    await db.$transaction(async (tx) => {
      // Update sale status
      await tx.pOSSale.update({
        where: { id: saleId },
        data: {
          status: "RETURNED",
          returnedAt: new Date(),
          returnedById: session.user.id,
          returnReason: reason,
          notes: sale.notes
            ? `${sale.notes}\n[RETURNED]: ${reason || "No reason provided"}`
            : `[RETURNED]: ${reason || "No reason provided"}`,
        },
      })

      // Restore stock for each item
      for (const item of sale.items) {
        await tx.warehouseStock.update({
          where: { id: item.warehouseStockId },
          data: {
            quantity: {
              increment: item.quantity,
            },
          },
        })

        // Create return stock movement
        await tx.stockMovement.create({
          data: {
            type: "POS_RETURN",
            productVariantAssignmentId: item.productVariantAssignmentId,
            quantity: item.quantity,
            fromLocation: "WAREHOUSE",
            toLocation: "WAREHOUSE",
            toWarehouseId: sale.warehouseId,
            posSaleId: sale.id,
            userId: session.user.id,
            notes: `Return for sale ${sale.saleNumber}: ${reason || "No reason"}`,
          },
        })
      }

      // Reverse loyalty points if customer had loyalty card
      if (sale.customer?.loyaltyCard) {
        const loyaltyCard = sale.customer.loyaltyCard

        // Deduct earned points
        if (sale.loyaltyPointsEarned > 0) {
          await tx.loyaltyCard.update({
            where: { id: loyaltyCard.id },
            data: {
              currentBalance: { decrement: sale.loyaltyPointsEarned },
              totalEarned: { decrement: sale.loyaltyPointsEarned },
            },
          })

          await tx.loyaltyTransaction.create({
            data: {
              cardId: loyaltyCard.id,
              type: "RETURN_DEDUCT",
              points: -sale.loyaltyPointsEarned,
              description: `Points deducted due to return of sale ${sale.saleNumber}`,
              saleId: sale.id,
            },
          })
        }

        // Restore redeemed points
        if (sale.loyaltyPointsUsed > 0) {
          await tx.loyaltyCard.update({
            where: { id: loyaltyCard.id },
            data: {
              currentBalance: { increment: sale.loyaltyPointsUsed },
              totalRedeemed: { decrement: sale.loyaltyPointsUsed },
            },
          })

          await tx.loyaltyTransaction.create({
            data: {
              cardId: loyaltyCard.id,
              type: "MANUAL_ADJUST",
              points: sale.loyaltyPointsUsed,
              description: `Points restored due to return of sale ${sale.saleNumber}`,
              saleId: sale.id,
            },
          })
        }
      }
    })

    // Revalidate cache
    revalidateTag("warehouse-stock")
    revalidateTag(`warehouse-${userWarehouse.managedWarehouse.id}`)
    revalidateTag("pos-sales")

    return {
      success: true,
      message: "Sale returned successfully",
    }
  } catch (error) {
    console.error("Error returning POS sale:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to return sale",
    }
  }
}

// Mark loan as paid
export async function markLoanAsPaid(saleId: string) {
  try {
    await requirePermission("pos:access")

    const session = await auth()

    if (!session?.user?.id) {
      return {
        success: false,
        error: "Not authenticated",
      }
    }

    const isManager = await hasPermission(
      session.user.id,
      "dashboard:warehouse:access"
    )
    if (!isManager) {
      return {
        success: false,
        error: "Insufficient permissions",
      }
    }

    // Get user's managed warehouse
    const userWarehouse = await db.user.findUnique({
      where: { id: session.user.id },
      include: { managedWarehouse: true },
    })

    if (!userWarehouse?.managedWarehouse) {
      return {
        success: false,
        error: "You are not assigned to manage any warehouse",
      }
    }

    const sale = await db.pOSSale.findUnique({
      where: { id: saleId },
    })

    if (!sale) {
      return {
        success: false,
        error: "Sale not found",
      }
    }

    if (sale.warehouseId !== userWarehouse.managedWarehouse.id) {
      return {
        success: false,
        error: "You can only manage loans from your warehouse",
      }
    }

    if (sale.paymentMethod !== "LOAN") {
      return {
        success: false,
        error: "This sale is not a loan",
      }
    }

    if (sale.paidAt) {
      return {
        success: false,
        error: "Loan has already been paid",
      }
    }

    await db.pOSSale.update({
      where: { id: saleId },
      data: {
        paidAt: new Date(),
      },
    })

    revalidateTag("pos-sales")
    revalidateTag(`warehouse-${userWarehouse.managedWarehouse.id}`)

    return {
      success: true,
      message: "Loan marked as paid",
    }
  } catch (error) {
    console.error("Error marking loan as paid:", error)
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to mark loan as paid",
    }
  }
}

// Delete multiple POS sales (admin only or for testing)
export async function deletePOSSales(saleIds: string[]) {
  try {
    await requirePermission("pos:access")

    const session = await auth()

    if (!session?.user?.id) {
      return {
        success: false,
        error: "Not authenticated",
      }
    }

    const isManager = await hasPermission(
      session.user.id,
      "dashboard:warehouse:access"
    )
    if (!isManager) {
      return {
        success: false,
        error: "Insufficient permissions",
      }
    }

    // Get user's managed warehouse
    const userWarehouse = await db.user.findUnique({
      where: { id: session.user.id },
      include: { managedWarehouse: true },
    })

    if (!userWarehouse?.managedWarehouse) {
      return {
        success: false,
        error: "You are not assigned to manage any warehouse",
      }
    }

    // Verify all sales belong to user's warehouse
    const sales = await db.pOSSale.findMany({
      where: {
        id: { in: saleIds },
        warehouseId: userWarehouse.managedWarehouse.id,
      },
    })

    if (sales.length !== saleIds.length) {
      return {
        success: false,
        error: "Some sales do not belong to your warehouse",
      }
    }

    // Delete the sales (cascade will handle items)
    await db.pOSSale.deleteMany({
      where: {
        id: { in: saleIds },
      },
    })

    revalidateTag("pos-sales")
    revalidateTag(`warehouse-${userWarehouse.managedWarehouse.id}`)

    return {
      success: true,
      message: `${saleIds.length} sale(s) deleted successfully`,
    }
  } catch (error) {
    console.error("Error deleting POS sales:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to delete sales",
    }
  }
}

/**
 * Generate product sales report for a given date range
 * Groups sales by product, calculates totals and margins
 */
export async function generateProductSalesReport(
  warehouseId: number,
  dateFrom: Date,
  dateTo: Date
) {
  try {
    await requirePermission("pos:access")

    const session = await auth()

    if (!session?.user?.id) {
      return {
        success: false,
        error: "Not authenticated",
      }
    }

    // Get warehouse info
    const warehouse = await db.warehouse.findUnique({
      where: { id: warehouseId },
      select: { id: true, name: true },
    })

    if (!warehouse) {
      return {
        success: false,
        error: "Warehouse not found",
      }
    }

    // Set date range boundaries using UTC to avoid timezone issues
    const startDate = new Date(
      Date.UTC(
        dateFrom.getUTCFullYear(),
        dateFrom.getUTCMonth(),
        dateFrom.getUTCDate(),
        0,
        0,
        0,
        0
      )
    )

    const endDate = new Date(
      Date.UTC(
        dateTo.getUTCFullYear(),
        dateTo.getUTCMonth(),
        dateTo.getUTCDate(),
        23,
        59,
        59,
        999
      )
    )

    // Get all completed sales items in the date range
    const salesItems = await db.pOSSaleItem.findMany({
      where: {
        sale: {
          warehouseId,
          status: "COMPLETED",
          createdAt: {
            gte: startDate,
            lte: endDate,
          },
        },
      },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            wareHousePrice: true, // Cost price
          },
        },
      },
    })

    // Group by product AND price (separate rows for same product sold at different prices)
    const productPriceMap = new Map<
      string,
      {
        productId: number
        productName: string
        unitPrice: number
        quantity: number
        totalAmount: number
        costPrice: number
      }
    >()

    for (const item of salesItems) {
      // Use productId + unitPrice as unique key to group by price
      const key = `${item.productId}-${item.unitPrice}`

      if (productPriceMap.has(key)) {
        const existing = productPriceMap.get(key)!
        existing.quantity += item.quantity
        existing.totalAmount += item.totalPrice
      } else {
        productPriceMap.set(key, {
          productId: item.productId,
          productName: item.productName,
          unitPrice: item.unitPrice,
          quantity: item.quantity,
          totalAmount: item.totalPrice,
          costPrice: item.product.wareHousePrice,
        })
      }
    }

    // Convert to report items
    const items = Array.from(productPriceMap.values()).map((item) => {
      const totalCost = item.costPrice * item.quantity
      const margin = item.totalAmount - totalCost

      return {
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: Math.round(item.unitPrice * 100) / 100,
        totalAmount: Math.round(item.totalAmount * 100) / 100,
        costPrice: item.costPrice,
        totalCost: Math.round(totalCost * 100) / 100,
        margin: Math.round(margin * 100) / 100,
      }
    })

    // Sort by product name first, then by unit price descending
    items.sort((a, b) => {
      const nameCompare = a.productName.localeCompare(b.productName)
      if (nameCompare !== 0) return nameCompare
      return b.unitPrice - a.unitPrice
    })

    // Calculate summary
    const summary = items.reduce(
      (acc, item) => ({
        totalQuantity: acc.totalQuantity + item.quantity,
        totalAmount: acc.totalAmount + item.totalAmount,
        totalCost: acc.totalCost + item.totalCost,
        totalMargin: acc.totalMargin + item.margin,
      }),
      {
        totalQuantity: 0,
        totalAmount: 0,
        totalCost: 0,
        totalMargin: 0,
      }
    )

    return {
      success: true,
      data: {
        items,
        summary,
        dateRange: {
          from: startDate,
          to: endDate,
        },
        warehouseId: warehouse.id,
        warehouseName: warehouse.name,
        generatedAt: new Date(),
      },
    }
  } catch (error) {
    console.error("Error generating product sales report:", error)
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to generate report",
    }
  }
}
