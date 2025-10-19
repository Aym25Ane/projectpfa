"use server"

import { revalidateTag } from "next/cache"
import { auth } from "@/auth"

import type { Prisma } from "@prisma/client"
import type { TransferFormData } from "./validations"

import { db } from "@/lib/prisma"

import { transferFormSchema } from "./validations"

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

    const aggregatedItems = items.reduce((map, item) => {
      const existing = map.get(item.variantAssignmentId) ?? 0
      map.set(item.variantAssignmentId, existing + item.quantity)
      return map
    }, new Map<number, number>())

    if (aggregatedItems.size === 0) {
      return {
        success: false,
        error: "No items to transfer",
      }
    }

    const variantAssignmentIds = Array.from(aggregatedItems.keys())

    const assignments = await db.productVariantAssignment.findMany({
      where: {
        id: {
          in: variantAssignmentIds,
        },
      },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        mainStock: true,
      },
    })

    if (assignments.length !== variantAssignmentIds.length) {
      const missingId = variantAssignmentIds.find(
        (id) => !assignments.some((assignment) => assignment.id === id)
      )

      return {
        success: false,
        error: missingId
          ? `Product variant ${missingId} was not found`
          : "Unable to verify selected variants",
      }
    }

    for (const assignment of assignments) {
      if (!assignment.mainStock) {
        return {
          success: false,
          error: `Main stock unavailable for ${assignment.product.name}`,
        }
      }

      const availableQuantity =
        assignment.mainStock.quantity - assignment.mainStock.reservedQuantity
      const requestedQuantity = aggregatedItems.get(assignment.id) ?? 0

      if (requestedQuantity <= 0) {
        return {
          success: false,
          error: "Each variant must have a quantity greater than zero",
        }
      }

      if (availableQuantity < requestedQuantity) {
        return {
          success: false,
          error: `Insufficient stock for ${assignment.product.name}. Available: ${availableQuantity}, Requested: ${requestedQuantity}`,
        }
      }
    }

    const totalQuantityTransferred = Array.from(
      aggregatedItems.values()
    ).reduce((sum, qty) => sum + qty, 0)

    const transferId = `TXF-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)
      .toUpperCase()}`

    const trimmedNotes = notes?.trim()
    const movementData: Prisma.StockMovementCreateManyInput[] = []
    const transactionOperations: Prisma.PrismaPromise<unknown>[] = []

    for (const assignment of assignments) {
      const quantity = aggregatedItems.get(assignment.id)
      if (!quantity || quantity <= 0) {
        continue
      }

      transactionOperations.push(
        db.mainStock.update({
          where: {
            productVariantAssignmentId: assignment.id,
          },
          data: {
            quantity: {
              decrement: quantity,
            },
          },
        })
      )

      transactionOperations.push(
        db.warehouseStock.upsert({
          where: {
            warehouseId_productVariantAssignmentId: {
              warehouseId,
              productVariantAssignmentId: assignment.id,
            },
          },
          update: {
            quantity: {
              increment: quantity,
            },
          },
          create: {
            warehouseId,
            productVariantAssignmentId: assignment.id,
            quantity,
          },
        })
      )

      movementData.push({
        id: `${transferId}-${assignment.id}`,
        type: "TRANSFER",
        productVariantAssignmentId: assignment.id,
        quantity,
        fromLocation: "MAIN_STOCK",
        toLocation: "WAREHOUSE",
        toWarehouseId: warehouseId,
        userId: session.user.id,
        notes:
          trimmedNotes && trimmedNotes.length > 0
            ? trimmedNotes
            : `Transfer to ${warehouse.name}`,
      })
    }

    const variantCount = movementData.length

    if (variantCount === 0) {
      return {
        success: false,
        error: "No valid items to transfer",
      }
    }

    transactionOperations.push(
      db.stockMovement.createMany({
        data: movementData,
      })
    )

    await db.$transaction(transactionOperations)

    // Revalidate caches
    revalidateTag("main-stock")
    revalidateTag("warehouse-stock")
    revalidateTag("transfer-products")

    return {
      success: true,
      transferId,
      message: `Successfully transferred ${totalQuantityTransferred} unit${
        totalQuantityTransferred === 1 ? "" : "s"
      } across ${variantCount} variant${
        variantCount === 1 ? "" : "s"
      } to ${warehouse.name}`,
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
