"use server"

import { db } from "@/lib/prisma"
import type { PurchaseWithRelations } from "../types"

// Get purchase by QR code for returns (similar to purchase system)
export async function getPurchaseByQRCode(qrCode: string): Promise<PurchaseWithRelations | null> {
  try {
    // Parse QR code format: {productCode}-{variantId}-{assignmentId}
    // Handle cases where product code might contain hyphens
    const parts = qrCode.split('-')
    if (parts.length < 3) {
      return null
    }

    // Take the last two parts as variant ID and assignment ID
    const assignmentId = parts[parts.length - 1]
    const variantId = parts[parts.length - 2]
    // Everything else is the product code
    const productCode = parts.slice(0, -2).join('-')

    const variantIdNum = parseInt(variantId)
    const assignmentIdNum = parseInt(assignmentId)

    if (isNaN(variantIdNum) || isNaN(assignmentIdNum)) {
      return null
    }

    // Find the product variant assignment first
    const assignment = await db.productVariantAssignment.findFirst({
      where: {
        id: assignmentIdNum,
        productVariantId: variantIdNum,
        isActive: true,
        product: {
          code: productCode,
        },
      },
    })

    if (!assignment) {
      return null
    }

    // Find purchases for this product variant assignment
    const purchase = await db.purchase.findFirst({
      where: {
        productVariantAssignmentId: assignment.id,
        status: "CONFIRMED", // Only allow returns from confirmed purchases
      },
      include: {
        product: true,
        productVariantAssignment: {
          include: {
            productVariant: {
              include: {
                color: true,
                size: true,
                customType: true,
              },
            },
          },
        },
        returns: true, // Include existing returns to calculate available quantity
      },
      orderBy: {
        createdAt: "desc", // Get the most recent purchase
      },
    })

    return purchase as PurchaseWithRelations | null
  } catch (error) {
    console.error("Error getting purchase by QR code:", error)
    return null
  }
}

// Get available purchases for manual selection (with return info)
export async function getAvailablePurchasesForReturn() {
  try {
    const purchases = await db.purchase.findMany({
      where: {
        status: "CONFIRMED",
      },
      include: {
        product: true,
        productVariantAssignment: {
          include: {
            productVariant: {
              include: {
                color: true,
                size: true,
                customType: true,
              },
            },
          },
        },
        returns: true,
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 100, // Limit to prevent too many results
    })

    // Transform purchases with return calculations
    const availablePurchases = purchases.map(purchase => {
      const totalReturned = purchase.returns.reduce((sum, ret) => sum + ret.quantity, 0)
      const availableToReturn = purchase.quantity - totalReturned

      return {
        id: purchase.id,
        productId: purchase.productId,
        productName: purchase.product.name,
        productCode: purchase.product.code,
        productImages: purchase.product.images, // Add product images
        quantity: purchase.quantity,
        totalReturned,
        availableToReturn,
        totalPrice: purchase.totalPrice,
        createdAt: purchase.createdAt.toISOString(),
      }
    }).filter(purchase => purchase.availableToReturn > 0)

    return {
      success: true,
      purchases: availablePurchases,
    }
  } catch (error) {
    console.error("Error getting available purchases for return:", error)
    return {
      success: false,
      purchases: [],
      error: "Failed to load available purchases",
    }
  }
}

// Get purchase details with return calculations
export async function getPurchaseForReturn(purchaseId: number) {
  try {
    const purchase = await db.purchase.findUnique({
      where: { id: purchaseId },
      include: {
        product: true,
        productVariantAssignment: {
          include: {
            productVariant: {
              include: {
                color: true,
                size: true,
                customType: true,
              },
            },
          },
        },
        returns: true,
      },
    })

    if (!purchase || purchase.status !== "CONFIRMED") {
      return null
    }

    // Calculate return statistics
    const totalReturned = purchase.returns.reduce((sum, ret) => sum + ret.quantity, 0)
    const availableToReturn = purchase.quantity - totalReturned

    return {
      ...purchase,
      returnStats: {
        totalReturned,
        availableToReturn,
      },
    }
  } catch (error) {
    console.error("Error getting purchase for return:", error)
    return null
  }
}

export async function getProductVariantsForReturn(productId: number) {
  try {
    const purchases = await db.purchase.findMany({
      where: {
        productId: productId,
        status: "CONFIRMED",
      },
      include: {
        product: true,
        productVariantAssignment: {
          include: {
            productVariant: {
              include: {
                color: true,
                size: true,
                customType: true,
              },
            },
          },
        },
        returns: true,
        batch: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    })

    const variants = purchases.map(purchase => {
      const returnedQuantity = purchase.returns.reduce((sum, ret) => sum + ret.quantity, 0)
      const availableToReturn = purchase.quantity - returnedQuantity
      
      let variantName = "No Variant"
      if (purchase.productVariantAssignment?.productVariant) {
        const variant = purchase.productVariantAssignment.productVariant
        if (variant.color && variant.size) {
          variantName = `${variant.color.name} - ${variant.size.name}`
        } else if (variant.customType && variant.customValue) {
          variantName = `${variant.customType.name}: ${variant.customValue}`
        } else {
          variantName = variant.name
        }
      }

      return {
        id: purchase.id,
        purchaseId: purchase.id,
        productName: purchase.product.name,
        variantName,
        originalQuantity: purchase.quantity,
        returnedQuantity,
        availableToReturn,
        unitPrice: purchase.totalPrice / purchase.quantity,
        purchaseDate: purchase.createdAt.toISOString(),
        batchId: purchase.batchId,
      }
    }).filter(variant => variant.availableToReturn > 0)

    return {
      success: true,
      variants,
    }
  } catch (error) {
    console.error("Error getting product variants for return:", error)
    return {
      success: false,
      error: "Failed to load product variants",
      variants: [],
    }
  }
}
