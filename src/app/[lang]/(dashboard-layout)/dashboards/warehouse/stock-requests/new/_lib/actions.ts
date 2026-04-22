"use server"

import { revalidateTag } from "next/cache"
import { auth } from "@/auth"
import { z } from "zod"

import type { StockRequestCreationResult } from "../types"

import { requirePermission } from "@/lib/authorize"
import { getMainWarehouseId } from "@/lib/main-warehouse"
import { db } from "@/lib/prisma"

import { createStockRequestSchema } from "./validations"

// Generate unique request number
async function generateRequestNumber(): Promise<string> {
  const year = new Date().getFullYear()
  const maxRetries = 5

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      // Get the count of existing requests for this year
      const count = await db.stockRequest.count({
        where: {
          requestNumber: {
            startsWith: `REQ-${year}-`,
          },
        },
      })

      // Generate the next sequential number with some randomness for concurrent requests
      const nextNumber = (count + 1 + attempt).toString().padStart(3, "0")
      const requestNumber = `REQ-${year}-${nextNumber}`

      // Check if this number already exists
      const existing = await db.stockRequest.findUnique({
        where: { requestNumber },
        select: { id: true },
      })

      if (!existing) {
        return requestNumber
      }

      // If it exists, increment and try again
      continue
    } catch (error) {
      console.error(
        `Request number generation attempt ${attempt + 1} failed:`,
        error
      )

      if (attempt === maxRetries - 1) {
        // Final fallback with timestamp to ensure uniqueness
        const timestamp = Date.now().toString().slice(-4)
        return `REQ-${year}-T${timestamp}`
      }

      // Wait a bit before retrying
      await new Promise((resolve) => setTimeout(resolve, 50 * (attempt + 1)))
    }
  }

  // This should never be reached
  throw new Error("Failed to generate unique request number after all retries")
}

// Create new stock request
export async function createStockRequest(
  input: z.infer<typeof createStockRequestSchema>
): Promise<StockRequestCreationResult> {
  await requirePermission("stock-requests:create")

  try {
    // Validate input
    const validatedInput = createStockRequestSchema.parse(input)

    // Get current user session
    const session = await auth()
    if (!session?.user?.id) {
      return {
        success: false,
        error: "Not authenticated",
      }
    }

    // Get user's warehouse
    const userWarehouse = await db.warehouse.findFirst({
      where: {
        managers: {
          some: { id: session.user.id },
        },
      },
    })

    if (!userWarehouse) {
      return {
        success: false,
        error: "User is not a warehouse manager",
      }
    }

    const mainWarehouseId = await getMainWarehouseId()

    // Validate source warehouse (if requesting from another warehouse)
    if (
      validatedInput.sourceType === "WAREHOUSE" &&
      validatedInput.sourceWarehouseId
    ) {
      if (validatedInput.sourceWarehouseId === userWarehouse.id) {
        return {
          success: false,
          error: "Cannot request stock from your own warehouse",
        }
      }

      const sourceWarehouse = await db.warehouse.findUnique({
        where: { id: validatedInput.sourceWarehouseId },
      })

      if (!sourceWarehouse || !sourceWarehouse.isActive) {
        return {
          success: false,
          error: "Source warehouse not found or inactive",
        }
      }
    }

    // Validate all requested items exist and have available stock
    for (const item of validatedInput.items) {
      if (validatedInput.sourceType === "MAIN_STOCK") {
        const mainStock = await db.warehouseStock.findFirst({
          where: {
            warehouseId: mainWarehouseId,
            productVariantAssignmentId: item.productVariantAssignmentId,
            productVariantAssignment: {
              isActive: true,
            },
          },
        })

        if (!mainStock) {
          return {
            success: false,
            error: "One or more requested items not found in main warehouse",
          }
        }

        const availableQuantity =
          mainStock.quantity - mainStock.reservedQuantity
        if (availableQuantity < item.requestedQuantity) {
          return {
            success: false,
            error: `Insufficient stock for item. Available: ${availableQuantity}, Requested: ${item.requestedQuantity}`,
          }
        }
      } else if (validatedInput.sourceType === "WAREHOUSE") {
        const warehouseStock = await db.warehouseStock.findFirst({
          where: {
            warehouseId: validatedInput.sourceWarehouseId,
            productVariantAssignmentId: item.productVariantAssignmentId,
            productVariantAssignment: {
              isActive: true,
            },
          },
        })

        if (!warehouseStock) {
          return {
            success: false,
            error: "One or more requested items not found in source warehouse",
          }
        }

        const availableQuantity =
          warehouseStock.quantity - warehouseStock.reservedQuantity
        if (availableQuantity < item.requestedQuantity) {
          return {
            success: false,
            error: `Insufficient stock for item. Available: ${availableQuantity}, Requested: ${item.requestedQuantity}`,
          }
        }
      }
    }

    // Generate request number
    const requestNumber = await generateRequestNumber()

    // Create stock request in transaction with retry for unique constraint violations
    const result = await db.$transaction(async (tx) => {
      // Create the stock request
      const stockRequest = await tx.stockRequest.create({
        data: {
          requestNumber,
          requesterId: session.user.id,
          requestingWarehouseId: userWarehouse.id,
          sourceType: validatedInput.sourceType,
          sourceWarehouseId: validatedInput.sourceWarehouseId,
          status: "PENDING",
          priority: validatedInput.priority,
          requestNotes: validatedInput.notes,
          totalItems: validatedInput.items.reduce(
            (sum, item) => sum + item.requestedQuantity,
            0
          ),
        },
      })

      // Create stock request items
      for (const item of validatedInput.items) {
        // Get available quantity snapshot
        let availableQuantity = 0

        if (validatedInput.sourceType === "MAIN_STOCK") {
          const mainStock = await tx.warehouseStock.findFirst({
            where: {
              warehouseId: mainWarehouseId,
              productVariantAssignmentId: item.productVariantAssignmentId,
            },
          })
          availableQuantity = mainStock
            ? mainStock.quantity - mainStock.reservedQuantity
            : 0
        } else {
          const warehouseStock = await tx.warehouseStock.findFirst({
            where: {
              warehouseId: validatedInput.sourceWarehouseId,
              productVariantAssignmentId: item.productVariantAssignmentId,
            },
          })
          availableQuantity = warehouseStock
            ? warehouseStock.quantity - warehouseStock.reservedQuantity
            : 0
        }

        await tx.stockRequestItem.create({
          data: {
            requestId: stockRequest.id,
            productVariantAssignmentId: item.productVariantAssignmentId,
            requestedQuantity: item.requestedQuantity,
            availableQuantity, // Snapshot at request time
          },
        })
      }

      // Create notifications based on request type
      const recipientIds: string[] = []

      // Always notify admins
      const admins = await tx.user.findMany({
        where: {
          userRoles: {
            some: {
              role: {
                permissions: {
                  some: {
                    permission: {
                      name: "dashboard:admin:access",
                    },
                  },
                },
              },
            },
          },
        },
        select: { id: true },
      })
      recipientIds.push(...admins.map((admin) => admin.id))

      // For warehouse-to-warehouse requests, also notify source warehouse managers
      if (
        validatedInput.sourceType === "WAREHOUSE" &&
        validatedInput.sourceWarehouseId
      ) {
        const sourceWarehouse = await tx.warehouse.findUnique({
          where: { id: validatedInput.sourceWarehouseId },
          select: {
            managers: {
              select: { id: true },
            },
          },
        })
        if (sourceWarehouse?.managers) {
          recipientIds.push(...sourceWarehouse.managers.map((m) => m.id))
        }
      }

      // Note: Notifications handled via other notification systems
      // The stockRequestNotification table has been removed

      return stockRequest
    })

    // Revalidate cache
    revalidateTag("stock-requests")
    revalidateTag(`warehouse-${userWarehouse.id}`)
    if (validatedInput.sourceWarehouseId) {
      revalidateTag(`warehouse-${validatedInput.sourceWarehouseId}`)
    }
    revalidateTag("main-stock")

    return {
      success: true,
      requestId: result.id,
      requestNumber: result.requestNumber,
      totalItems: result.totalItems,
      message: `Stock request ${result.requestNumber} created successfully`,
    }
  } catch (error) {
    console.error("Error creating stock request:", error)

    if (error instanceof z.ZodError) {
      return {
        success: false,
        error:
          "Invalid input data: " +
          error.errors.map((e) => e.message).join(", "),
      }
    }

    // Handle Prisma unique constraint violation
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2002"
    ) {
      const meta = (error as any).meta
      if (meta?.target?.includes("requestNumber")) {
        return {
          success: false,
          error: "Request number conflict occurred. Please try again.",
        }
      }
    }

    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to create stock request",
    }
  }
}

// Validate product variant for stock request
export async function validateProductVariantForStockRequest(
  productId: number,
  variantAssignmentId: number,
  sourceType: "MAIN_STOCK" | "WAREHOUSE",
  sourceWarehouseId?: number
) {
  await requirePermission("stock-requests:create")

  try {
    const mainWarehouseId = await getMainWarehouseId()

    if (sourceType === "MAIN_STOCK") {
      const mainStock = await db.warehouseStock.findFirst({
        where: {
          warehouseId: mainWarehouseId,
          productVariantAssignmentId: variantAssignmentId,
        },
        include: {
          productVariantAssignment: {
            include: {
              product: true,
              productVariant: {
                include: {
                  color: true,
                  size: true,
                  customType: true,
                },
              },
            },
          },
        },
      })

      if (!mainStock) {
        return {
          valid: false,
          error: "Product variant not found in main warehouse",
          stock: null,
          assignment: null,
          product: null,
          variant: null,
        }
      }

      const { productVariantAssignment } = mainStock
      const { product, productVariant } = productVariantAssignment

      if (product.id !== productId) {
        return {
          valid: false,
          error: "Product ID mismatch",
          stock: null,
          assignment: null,
          product: null,
          variant: null,
        }
      }

      if (!productVariantAssignment.isActive) {
        return {
          valid: false,
          error: "Product variant is not active",
          stock: null,
          assignment: null,
          product: null,
          variant: null,
        }
      }

      const availableStock = mainStock.quantity - mainStock.reservedQuantity
      if (availableStock <= 0) {
        return {
          valid: false,
          error: "Product is out of stock",
          stock: null,
          assignment: null,
          product: null,
          variant: null,
        }
      }

      return {
        valid: true,
        error: null,
        stock: mainStock,
        assignment: productVariantAssignment,
        product,
        variant: productVariant,
      }
    } else if (sourceType === "WAREHOUSE" && sourceWarehouseId) {
      const warehouseStock = await db.warehouseStock.findFirst({
        where: {
          warehouseId: sourceWarehouseId,
          productVariantAssignmentId: variantAssignmentId,
        },
        include: {
          productVariantAssignment: {
            include: {
              product: true,
              productVariant: {
                include: {
                  color: true,
                  size: true,
                  customType: true,
                },
              },
            },
          },
        },
      })

      if (!warehouseStock) {
        return {
          valid: false,
          error: "Product variant not found in warehouse",
          stock: null,
          assignment: null,
          product: null,
          variant: null,
        }
      }

      const { productVariantAssignment } = warehouseStock
      const { product, productVariant } = productVariantAssignment

      if (product.id !== productId) {
        return {
          valid: false,
          error: "Product ID mismatch",
          stock: null,
          assignment: null,
          product: null,
          variant: null,
        }
      }

      if (!productVariantAssignment.isActive) {
        return {
          valid: false,
          error: "Product variant is not active",
          stock: null,
          assignment: null,
          product: null,
          variant: null,
        }
      }

      const availableStock =
        warehouseStock.quantity - warehouseStock.reservedQuantity
      if (availableStock <= 0) {
        return {
          valid: false,
          error: "Product is out of stock",
          stock: null,
          assignment: null,
          product: null,
          variant: null,
        }
      }

      return {
        valid: true,
        error: null,
        stock: warehouseStock,
        assignment: productVariantAssignment,
        product,
        variant: productVariant,
      }
    } else {
      return {
        valid: false,
        error: "Invalid source type or missing warehouse ID",
        stock: null,
        assignment: null,
        product: null,
        variant: null,
      }
    }
  } catch (error) {
    console.error("Error validating product variant:", error)
    return {
      valid: false,
      error: "Validation failed",
      stock: null,
      assignment: null,
      product: null,
      variant: null,
    }
  }
}
