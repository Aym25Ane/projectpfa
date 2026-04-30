"use server"

import { revalidateTag } from "next/cache"
import { auth } from "@/auth"

import type { Prisma } from "@prisma/client"
import type { TransferFormData } from "./validations"

import { requirePermission } from "@/lib/authorize"
import { getMainWarehouseId } from "@/lib/main-warehouse"
import { db } from "@/lib/prisma"

import { scanBarcodeSchema, transferFormSchema } from "./validations"

const TRANSFER_TX_OPTIONS = {
  maxWait: 10000,
  timeout: 60000,
} as const

// ─────────────────────────────────────────────────────────────
// Scan barcode and return product + variant with LIVE stock check
// ─────────────────────────────────────────────────────────────
export async function scanBarcodeForTransfer(barcode: string) {
  await requirePermission("stock:transfer")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false as const, error: "Authentication required" }
    }

    // Validate barcode format
    const formatResult = scanBarcodeSchema.safeParse(barcode)
    if (!formatResult.success) {
      return {
        success: false as const,
        error:
          "Invalid barcode format. Expected: PRODUCTCODE-VARIANTID-ASSIGNMENTID",
      }
    }

    // Parse the barcode: {productCode}-{variantId}-{assignmentId}
    const parts = barcode.split("-")
    if (parts.length < 3) {
      return { success: false as const, error: "Invalid barcode structure" }
    }

    const assignmentId = parseInt(parts[parts.length - 1])
    const variantId = parseInt(parts[parts.length - 2])
    const productCode = parts.slice(0, -2).join("-")

    if (isNaN(assignmentId) || isNaN(variantId)) {
      return { success: false as const, error: "Invalid barcode IDs" }
    }

    const mainWarehouseId = await getMainWarehouseId()

    // ── CRITICAL: Always verify against the database ──
    const assignment = await db.productVariantAssignment.findFirst({
      where: {
        id: assignmentId,
        productVariantId: variantId,
        isActive: true,
        product: {
          code: productCode,
        },
      },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            code: true,
            buyPrice: true,
            images: true,
          },
        },
        productVariant: {
          include: {
            color: true,
            size: true,
            customType: true,
          },
        },
        warehouseStocks: {
          where: {
            warehouseId: mainWarehouseId,
          },
          select: {
            quantity: true,
            reservedQuantity: true,
          },
          take: 1,
        },
      },
    })

    if (!assignment) {
      return {
        success: false as const,
        error: `Product not found for barcode: ${barcode}`,
      }
    }

    // Verify barcode exists for this assignment
    const existingBarcode = await db.barcode.findFirst({
      where: {
        productVariantAssignmentId: assignment.id,
        trackingType: "STANDARD",
      },
    })

    if (!existingBarcode) {
      return {
        success: false as const,
        error: `No barcode registered for this product variant`,
      }
    }

    const mainWarehouseStock = assignment.warehouseStocks[0]

    if (!mainWarehouseStock) {
      return {
        success: false as const,
        error: `No main warehouse stock record for ${assignment.product.name}`,
      }
    }

    const availableQuantity =
      mainWarehouseStock.quantity - mainWarehouseStock.reservedQuantity

    if (availableQuantity <= 0) {
      return {
        success: false as const,
        error: `${assignment.product.name} is out of stock (0 available)`,
      }
    }

    // Build variant name
    const variant = assignment.productVariant
    let variantName = "Standard"
    if (variant.color || variant.size) {
      const parts = []
      if (variant.color) parts.push(variant.color.name)
      if (variant.size) parts.push(variant.size.name)
      variantName = parts.join(" - ")
    } else if (variant.customType) {
      variantName = `${variant.customType.name}: ${variant.customValue}`
    }

    return {
      success: true as const,
      item: {
        productId: assignment.product.id,
        variantAssignmentId: assignment.id,
        productName: assignment.product.name,
        productCode: assignment.product.code,
        variantName,
        availableStock: availableQuantity,
        reservedQuantity: mainWarehouseStock.reservedQuantity,
        image: assignment.product.images?.[0] ?? undefined,
        buyPrice: assignment.product.buyPrice,
      },
    }
  } catch (error) {
    console.error("Error scanning barcode for transfer:", error)
    return {
      success: false as const,
      error: "Failed to process barcode. Please try again.",
    }
  }
}

// Execute transfer from main stock to warehouse
export async function executeTransfer(data: TransferFormData) {
  await requirePermission("stock:transfer")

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

    const { warehouseId, items, notes, purchaseLinks } = result.data
    const mainWarehouseId = await getMainWarehouseId()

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
        warehouseStocks: {
          where: {
            warehouseId: mainWarehouseId,
          },
          select: {
            quantity: true,
            reservedQuantity: true,
          },
          take: 1,
        },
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
      const mainWarehouseStock = assignment.warehouseStocks[0]

      if (!mainWarehouseStock) {
        return {
          success: false,
          error: `Main warehouse stock unavailable for ${assignment.product.name}`,
        }
      }

      const availableQuantity =
        mainWarehouseStock.quantity - mainWarehouseStock.reservedQuantity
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
    if (purchaseLinks && purchaseLinks.length > 0) {
      const purchaseLinkTotals = purchaseLinks.reduce((map, link) => {
        const existing = map.get(link.variantAssignmentId) ?? 0
        map.set(link.variantAssignmentId, existing + link.quantity)
        return map
      }, new Map<number, number>())

      for (const [variantAssignmentId, quantity] of aggregatedItems) {
        if ((purchaseLinkTotals.get(variantAssignmentId) ?? 0) !== quantity) {
          return {
            success: false,
            error: "Purchase transfer quantities do not match transfer items",
          }
        }
      }

      for (const link of purchaseLinks) {
        movementData.push({
          id: `${transferId}-${link.purchaseId}`,
          type: "TRANSFER",
          productVariantAssignmentId: link.variantAssignmentId,
          quantity: link.quantity,
          fromLocation: "WAREHOUSE",
          fromWarehouseId: mainWarehouseId,
          toLocation: "WAREHOUSE",
          toWarehouseId: warehouseId,
          userId: session.user.id,
          purchaseId: link.purchaseId,
          notes:
            trimmedNotes && trimmedNotes.length > 0
              ? trimmedNotes
              : `Transfer to ${warehouse.name}`,
        })
      }
    } else {
      for (const assignment of assignments) {
        const quantity = aggregatedItems.get(assignment.id)
        if (!quantity || quantity <= 0) {
          continue
        }

        movementData.push({
          id: `${transferId}-${assignment.id}`,
          type: "TRANSFER",
          productVariantAssignmentId: assignment.id,
          quantity,
          fromLocation: "WAREHOUSE",
          fromWarehouseId: mainWarehouseId,
          toLocation: "WAREHOUSE",
          toWarehouseId: warehouseId,
          userId: session.user.id,
          notes:
            trimmedNotes && trimmedNotes.length > 0
              ? trimmedNotes
              : `Transfer to ${warehouse.name}`,
        })
      }
    }

    const variantCount = movementData.length

    if (variantCount === 0) {
      return {
        success: false,
        error: "No valid items to transfer",
      }
    }

    await db.$transaction(
      async (tx) => {
        for (const assignment of assignments) {
          const quantity = aggregatedItems.get(assignment.id)
          if (!quantity || quantity <= 0) {
            continue
          }

          await tx.warehouseStock.update({
            where: {
              warehouseId_productVariantAssignmentId: {
                warehouseId: mainWarehouseId,
                productVariantAssignmentId: assignment.id,
              },
            },
            data: {
              quantity: {
                decrement: quantity,
              },
            },
          })

          await tx.warehouseStock.upsert({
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
        }

        await tx.stockMovement.createMany({
          data: movementData,
        })

        if (purchaseLinks && purchaseLinks.length > 0) {
          for (const link of purchaseLinks) {
            const updateResult = await tx.purchase.updateMany({
              where: {
                id: link.purchaseId,
                remainingQuantity: {
                  gte: link.quantity,
                },
              },
              data: {
                remainingQuantity: {
                  decrement: link.quantity,
                },
              },
            })

            if (updateResult.count !== 1) {
              throw new Error(
                "Purchase remaining quantity changed during transfer. Refresh and try again."
              )
            }
          }
        }
      },
      TRANSFER_TX_OPTIONS
    )

    // Revalidate caches
    revalidateTag("main-stock")
    revalidateTag("warehouse-stock")
    revalidateTag(`warehouse-${warehouseId}`)
    revalidateTag(`warehouse-${warehouseId}-stock`)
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
      error:
        error instanceof Error
          ? error.message
          : "Failed to execute transfer. Please try again.",
    }
  }
}

// Get transfer history
export async function getTransferHistory(limit: number = 50) {
  await requirePermission("stock:transfer")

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
