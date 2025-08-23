"use server"

import { revalidateTag } from "next/cache"
import { db } from "@/lib/prisma"
import { auth } from "@/auth"
import type { TransferFormData } from "./validations"
import { transferFormSchema } from "./validations"
import { getProductStockForTransfer } from "./queries"

// Execute transfer from main stock to warehouse
export async function executeTransfer(data: TransferFormData) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return {
        success: false,
        error: "Authentication required",
      }
    }

    // Validate input data
    const result = transferFormSchema.safeParse(data)
    if (!result.success) {
      return {
        success: false,
        error: "Invalid transfer data",
      }
    }

    const { warehouseId, items, notes } = result.data

    // Verify warehouse exists and is active
    const warehouse = await db.warehouse.findFirst({
      where: {
        id: warehouseId,
        isActive: true,
      },
    })

    if (!warehouse) {
      return {
        success: false,
        error: "Warehouse not found or inactive",
      }
    }

    // Validate all items and check stock availability
    const stockValidations = await Promise.all(
      items.map(async (item) => {
        const stock = await getProductStockForTransfer(item.variantAssignmentId)
        if (!stock) {
          return { valid: false, message: `Product variant not found` }
        }
        if (stock.availableQuantity < item.quantity) {
          return { 
            valid: false, 
            message: `Insufficient stock for ${stock.productName}. Available: ${stock.availableQuantity}, Requested: ${item.quantity}` 
          }
        }
        return { valid: true, stock }
      })
    )

    // Check for validation failures
    const invalidItems = stockValidations.filter(v => !v.valid)
    if (invalidItems.length > 0) {
      return {
        success: false,
        error: invalidItems[0].message,
      }
    }

    // Execute transfer in transaction
    const transfer = await db.$transaction(async (tx) => {
      const transferId = `TXF-${Date.now()}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`
      
      // Process each item
      for (const item of items) {
        const validation = stockValidations.find(v => v.stock?.variantAssignmentId === item.variantAssignmentId)
        if (!validation?.stock) continue

        // Update main stock
        await tx.mainStock.update({
          where: {
            productVariantAssignmentId: item.variantAssignmentId,
          },
          data: {
            quantity: {
              decrement: item.quantity,
            },
          },
        })

        // Create or update warehouse stock
        await tx.warehouseStock.upsert({
          where: {
            warehouseId_productVariantAssignmentId: {
              warehouseId,
              productVariantAssignmentId: item.variantAssignmentId,
            },
          },
          update: {
            quantity: {
              increment: item.quantity,
            },
          },
          create: {
            warehouseId,
            productVariantAssignmentId: item.variantAssignmentId,
            quantity: item.quantity,
          },
        })

        // Create stock movement record
        await tx.stockMovement.create({
          data: {
            id: `${transferId}-${item.variantAssignmentId}`,
            type: "TRANSFER",
            productVariantAssignmentId: item.variantAssignmentId,
            quantity: item.quantity,
            fromLocation: "MAIN_STOCK",
            toLocation: "WAREHOUSE",
            toWarehouseId: warehouseId,
            userId: session.user.id,
            notes: notes || `Transfer to ${warehouse.name}`,
          },
        })
      }

      return transferId
    })

    // Revalidate caches
    revalidateTag("main-stock")
    revalidateTag("warehouse-stock")
    revalidateTag("transfer-products")

    return {
      success: true,
      transferId: transfer,
      message: `Successfully transferred ${items.length} item(s) to ${warehouse.name}`,
    }
  } catch (error) {
    console.error("Error executing transfer:", error)
    return {
      success: false,
      error: "Failed to execute transfer. Please try again.",
    }
  }
}

// Get transfer history
export async function getTransferHistory(limit: number = 50) {
  try {
    const movements = await db.stockMovement.findMany({
      where: {
        type: "TRANSFER",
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
              include: {
                color: true,
                size: true,
                customType: true,
              },
            },
          },
        },
        fromWarehouse: {
          select: {
            name: true,
            city: true,
          },
        },
        toWarehouse: {
          select: {
            name: true,
            city: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      take: limit,
    })

    return {
      success: true,
      data: movements,
    }
  } catch (error) {
    console.error("Error fetching transfer history:", error)
    return {
      success: false,
      error: "Failed to fetch transfer history",
    }
  }
}
