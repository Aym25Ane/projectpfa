"use server"

import { revalidatePath, revalidateTag } from "next/cache"
import { auth } from "@/auth"

import type {
  ManualSelectionItem,
  PurchaseBatchResult,
  ScannedItem,
} from "../types"

import { requirePermission } from "@/lib/authorize"
import { getMainWarehouseId } from "@/lib/main-warehouse"
import { db } from "@/lib/prisma"

import { getProductByQRCode, validateProductVariantAssignment } from "./queries"
import {
  manualSelectionBatchSchema,
  processPurchaseSchema,
  qrCodeFormatSchema,
  qrCodeSchema,
} from "./validations"

// Scan QR code and return product details
export async function scanQRCode(qrCode: string) {
  await requirePermission("purchases:create")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    // Validate QR code format
    const formatValidation = qrCodeFormatSchema.safeParse(qrCode)
    if (!formatValidation.success) {
      return {
        success: false,
        error:
          "Invalid QR code format. Expected: PRODUCTCODE-VARIANTID-ASSIGNMENTID",
      }
    }

    const validatedInput = qrCodeSchema.parse({ code: qrCode })

    const result = await getProductByQRCode(validatedInput.code)

    if (!result) {
      return {
        success: false,
        error: "Product not found or QR code is invalid",
      }
    }

    const { assignment, product, variant } = result

    // Format variant details
    const variantDetails =
      variant.color && variant.size
        ? `${variant.color.name} / ${variant.size.name}`
        : variant.customType && variant.customValue
          ? `${variant.customType.name}: ${variant.customValue}`
          : variant.name

    // Get provider name
    const provider = await db.user.findUnique({
      where: { id: product.providerId },
      select: { firstName: true, lastName: true },
    })

    const providerName = provider
      ? `${provider.firstName} ${provider.lastName}`
      : "Unknown Provider"

    const scannedItem: ScannedItem = {
      id: `${assignment.id}-${Date.now()}`,
      productId: product.id,
      variantAssignmentId: assignment.id,
      productName: product.name,
      variantDetails,
      productCode: product.code,
      buyPrice: product.buyPrice,
      quantity: 1,
      provider: providerName,
      addedAt: new Date(),
      addMethod: "SCANNER",
    }

    return {
      success: true,
      item: scannedItem,
    }
  } catch (error) {
    console.error("Error scanning QR code:", error)
    return {
      success: false,
      error: "Failed to scan QR code",
    }
  }
}

// Add manually selected items to cart
export async function addManualItems(items: ManualSelectionItem[]) {
  await requirePermission("purchases:create")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    const validatedInput = manualSelectionBatchSchema.parse({ items })
    const cartItems: ScannedItem[] = []

    for (const item of validatedInput.items) {
      const validation = await validateProductVariantAssignment(
        item.productId,
        item.variantAssignmentId
      )

      if (!validation.valid) {
        return {
          success: false,
          error: `Invalid item: ${validation.error}`,
        }
      }

      const { assignment, product, variant } = validation

      // Format variant details
      const variantDetails =
        variant!.color && variant!.size
          ? `${variant!.color.name} / ${variant!.size.name}`
          : variant!.customType && variant!.customValue
            ? `${variant!.customType.name}: ${variant!.customValue}`
            : variant!.name

      // Get provider name
      const provider = await db.user.findUnique({
        where: { id: product!.providerId },
        select: { firstName: true, lastName: true },
      })

      const providerName = provider
        ? `${provider.firstName} ${provider.lastName}`
        : "Unknown Provider"

      const cartItem: ScannedItem = {
        id: `${assignment!.id}-${Date.now()}-${Math.random()}`,
        productId: product!.id,
        variantAssignmentId: assignment!.id,
        productName: product!.name,
        variantDetails,
        productCode: product!.code,
        buyPrice: product!.buyPrice,
        quantity: item.quantity,
        provider: providerName,
        addedAt: new Date(),
        addMethod: "MANUAL",
      }

      cartItems.push(cartItem)
    }

    return {
      success: true,
      items: cartItems,
    }
  } catch (error) {
    console.error("Error adding manual items:", error)
    return {
      success: false,
      error: "Failed to add manual items",
    }
  }
}

// Process purchase and update stock
export async function processPurchase(
  items: ScannedItem[],
  notes?: string
): Promise<PurchaseBatchResult> {
  await requirePermission("purchases:create")

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    const validatedInput = processPurchaseSchema.parse({ items, notes })

    // Start transaction with extended timeout
    const result = await db.$transaction(
      async (tx) => {
        const mainWarehouseId = await getMainWarehouseId(tx)

        // Create purchase batch
        const purchaseBatch = await tx.purchaseBatch.create({
          data: {
            adminId: session.user.id,
            totalPrice: validatedInput.items.reduce(
              (sum, item) => sum + item.buyPrice * item.quantity,
              0
            ),
            notes: validatedInput.notes,
          },
        })

        // Collect existing barcodes for efficiency
        const variantAssignmentIds = validatedInput.items.map(
          (item) => item.variantAssignmentId
        )
        const existingBarcodes = await tx.barcode.findMany({
          where: {
            productVariantAssignmentId: { in: variantAssignmentIds },
            trackingType: "STANDARD",
          },
        })

        const barcodeMap = new Map(
          existingBarcodes.map((b) => [b.productVariantAssignmentId, b])
        )

        // Process each item individually but efficiently
        for (const item of validatedInput.items) {
          // Create purchase record
          const purchase = await tx.purchase.create({
            data: {
              batchId: purchaseBatch.id,
              productId: item.productId,
              productVariantAssignmentId: item.variantAssignmentId,
              quantity: item.quantity,
              remainingQuantity: item.quantity,
              totalPrice: item.buyPrice * item.quantity,
              status: "CONFIRMED",
            },
          })

          // Create stock movement
          await tx.stockMovement.create({
            data: {
              type: "PURCHASE",
              productVariantAssignmentId: item.variantAssignmentId,
              quantity: item.quantity,
              toLocation: "WAREHOUSE",
              toWarehouseId: mainWarehouseId,
              userId: session.user.id,
              purchaseId: purchase.id,
            },
          })

          // Update or create central stock (system main warehouse)
          await tx.warehouseStock.upsert({
            where: {
              warehouseId_productVariantAssignmentId: {
                warehouseId: mainWarehouseId,
                productVariantAssignmentId: item.variantAssignmentId,
              },
            },
            update: {
              quantity: {
                increment: item.quantity,
              },
            },
            create: {
              warehouseId: mainWarehouseId,
              productVariantAssignmentId: item.variantAssignmentId,
              quantity: item.quantity,
            },
          })

          // Update barcode location (if exists)
          await tx.barcode.updateMany({
            where: {
              productVariantAssignmentId: item.variantAssignmentId,
              trackingType: "STANDARD",
            },
            data: {
              currentLocation: "MAIN_STOCK",
            },
          })

          // Create barcode scan record for audit
          const barcode = barcodeMap.get(item.variantAssignmentId)

          if (barcode) {
            await tx.barcodeScans.create({
              data: {
                barcodeId: barcode.id,
                scannedBy: session.user.id,
                scanType: "PURCHASE",
                quantity: item.quantity,
                purchaseId: purchase.id,
              },
            })
          }
        }

        return purchaseBatch
      },
      {
        timeout: 60000, // 60 seconds timeout for large batches
      }
    )

    // Revalidate caches
    revalidateTag("main-stock")
    revalidateTag("purchases")
    revalidateTag("stock-movements")
    revalidateTag("barcodes")
    revalidateTag("stock")

    // Revalidate specific product caches
    const productIds = Array.from(
      new Set(validatedInput.items.map((item) => item.productId))
    )
    productIds.forEach((productId) => {
      revalidateTag(`product-${productId}`)
      revalidateTag(`product-detail-${productId}`)
    })

    const totalItems = validatedInput.items.reduce(
      (sum, item) => sum + item.quantity,
      0
    )
    const totalValue = validatedInput.items.reduce(
      (sum, item) => sum + item.buyPrice * item.quantity,
      0
    )

    return {
      success: true,
      batchId: result.id,
      totalItems,
      totalValue,
      message: `Successfully purchased ${totalItems} items for $${totalValue.toFixed(2)}`,
    }
  } catch (error) {
    console.error("Error processing purchase:", error)
    return {
      success: false,
      error: "Failed to process purchase",
    }
  }
}

// Validate cart items before processing
export async function validateCartItems(items: ScannedItem[]) {
  await requirePermission("purchases:create")

  try {
    const warnings: string[] = []
    const errors: string[] = []

    for (const item of items) {
      // Check if product variant assignment still exists and is active
      const assignment = await db.productVariantAssignment.findFirst({
        where: {
          id: item.variantAssignmentId,
          productId: item.productId,
          isActive: true,
        },
        include: {
          product: true,
        },
      })

      if (!assignment) {
        errors.push(
          `Product variant for ${item.productName} is no longer available`
        )
        continue
      }

      // Check if price has changed
      if (assignment.product.buyPrice !== item.buyPrice) {
        warnings.push(
          `Price for ${item.productName} has changed from $${item.buyPrice} to $${assignment.product.buyPrice}`
        )
      }

      // Check if already in stock
      const mainWarehouseId = await getMainWarehouseId()
      const existingStock = await db.warehouseStock.findUnique({
        where: {
          warehouseId_productVariantAssignmentId: {
            warehouseId: mainWarehouseId,
            productVariantAssignmentId: item.variantAssignmentId,
          },
        },
      })

      if (existingStock && existingStock.quantity > 0) {
        warnings.push(
          `${item.productName} (${item.variantDetails}) already has ${existingStock.quantity} items in stock`
        )
      }
    }

    revalidateTag("purchase-batches")
    revalidatePath("/dashboards/admin/purchases")
    return {
      success: true,
      valid: errors.length === 0,
      errors,
      warnings,
    }
  } catch (error) {
    console.error("Error validating cart items:", error)
    return {
      success: false,
      valid: false,
      errors: ["Failed to validate cart items"],
      warnings: [],
    }
  }
}
