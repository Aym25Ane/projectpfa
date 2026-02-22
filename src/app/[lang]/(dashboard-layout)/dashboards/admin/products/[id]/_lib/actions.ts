"use server"

import { revalidateTag } from "next/cache"
import { z } from "zod"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

// Schema for generating barcodes - quantity removed since we always generate 1 per assignment
const generateBarcodesSchema = z.object({
  productId: z.number(),
  productVariantId: z.number(),
  quantity: z.number().min(1).max(1), // Only allow 1 for this new approach
})

export async function generateProductBarcodes(
  input: z.infer<typeof generateBarcodesSchema>
) {
  await requirePermission("products:update")

  try {
    const validatedInput = generateBarcodesSchema.parse(input)
    const { productId, productVariantId, quantity: _quantity } = validatedInput

    // Get product and find the specific ProductVariantAssignment
    const productVariantAssignment =
      await db.productVariantAssignment.findFirst({
        where: {
          productId,
          productVariantId,
          isActive: true,
        },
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
      })

    if (!productVariantAssignment) {
      return {
        success: false,
        error: "Product variant assignment not found",
      }
    }

    const { product, productVariant } = productVariantAssignment

    // Check if a standard barcode already exists for this assignment
    const existingStandardBarcode = await db.barcode.findFirst({
      where: {
        productVariantAssignmentId: productVariantAssignment.id,
        trackingType: "STANDARD",
      },
    })

    let barcodesCreated = 0

    if (!existingStandardBarcode) {
      // Generate a unique string for the QR code value
      const uniqueCode = `${product.code}-${productVariant.id}-${productVariantAssignment.id}`

      await db.barcode.create({
        data: {
          barcodeValue: uniqueCode,
          productId: product.id,
          productVariantAssignmentId: productVariantAssignment.id,
          trackingType: "STANDARD",
          currentLocation: "MAIN_STOCK",
        },
      })
      barcodesCreated = 1
    } else {
      // Standard barcode already exists, no need to create more
      barcodesCreated = 0
    }

    // Revalidate cache
    revalidateTag(`product-${productId}`)
    revalidateTag("barcodes")

    const variantName = `${productVariant.color?.name || "Unknown"} / ${productVariant.size?.name || "Unknown"}`

    return {
      success: true,
      message: existingStandardBarcode
        ? `Standard QR code already exists for ${product.name} - ${variantName}`
        : `Generated standard QR code for ${product.name} - ${variantName}`,
      barcodes: barcodesCreated,
      isNew: !existingStandardBarcode,
    }
  } catch (error) {
    console.error("Error generating barcodes:", error)
    if (error instanceof z.ZodError) {
      return {
        success: false,
        error: error.errors[0]?.message || "Invalid input",
      }
    }
    return {
      success: false,
      error: "Failed to generate barcodes",
    }
  }
}

// Schema for updating product status
const updateProductStatusSchema = z.object({
  id: z.number(),
  status: z.enum(["DRAFT", "AVAILABLE", "SOLD_OUT"]),
})

export async function updateProductStatus(
  input: z.infer<typeof updateProductStatusSchema>
) {
  await requirePermission("products:update")

  try {
    const validatedInput = updateProductStatusSchema.parse(input)

    await db.product.update({
      where: { id: validatedInput.id },
      data: { status: validatedInput.status },
    })

    revalidateTag(`product-${validatedInput.id}`)
    revalidateTag("products")

    return {
      success: true,
      message: `Product status updated to ${validatedInput.status}`,
    }
  } catch (error) {
    console.error("Error updating product status:", error)
    if (error instanceof z.ZodError) {
      return {
        success: false,
        error: error.errors[0]?.message || "Invalid input",
      }
    }
    return {
      success: false,
      error: "Failed to update product status",
    }
  }
}

// Refresh product data cache
export async function refreshProductData(productId: number) {
  await requirePermission("products:view")

  try {
    revalidateTag(`product-${productId}`)
    revalidateTag(`product-detail-${productId}`)
    revalidateTag("products")

    return {
      success: true,
      message: "Product data refreshed",
    }
  } catch (error) {
    console.error("Error refreshing product data:", error)
    return {
      success: false,
      error: "Failed to refresh product data",
    }
  }
}
