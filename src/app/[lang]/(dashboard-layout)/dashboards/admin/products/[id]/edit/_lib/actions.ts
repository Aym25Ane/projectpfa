"use server"

import { revalidatePath, revalidateTag } from "next/cache"

import type { EditProductInput, UpdateProductResult } from "../types"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

import { checkVariantDeletionSafety, getEditValidationContext } from "./queries"
import { createEditProductSchemaWithContext } from "./validations"

// Update product action wrapper for form submission
export async function updateProductAction(
  input: EditProductInput
): Promise<UpdateProductResult> {
  await requirePermission("products:update")

  try {
    // Get validation context
    const context = await getEditValidationContext(input.id)
    if (!context) {
      return {
        success: false,
        error: "Product not found or validation context unavailable",
      }
    }

    // Validate input with context
    const editProductSchema = createEditProductSchemaWithContext(context)
    const validatedData = editProductSchema.parse(input)

    const specialPricingSellerIds = validatedData.specialSellerPricing.map(
      (entry) => entry.sellerId
    )

    const sellerIdsToValidate = Array.from(
      new Set([...validatedData.allowedSellerIds, ...specialPricingSellerIds])
    )

    if (sellerIdsToValidate.length > 0) {
      const sellers = await db.user.findMany({
        where: {
          id: { in: sellerIdsToValidate },
          userRoles: {
            some: {
              role: {
                permissions: {
                  some: {
                    permission: {
                      name: "dashboard:seller:access",
                    },
                  },
                },
              },
            },
          },
        },
        select: { id: true },
      })

      if (sellers.length !== sellerIdsToValidate.length) {
        return {
          success: false,
          error: "Some selected sellers do not exist or are not valid sellers",
        }
      }
    }

    const result = await db.$transaction(async (tx) => {
      const updatedProduct = await tx.product.update({
        where: { id: validatedData.id },
        data: {
          name: validatedData.name,
          code: validatedData.code,
          categoryId: validatedData.categoryId,
          buyPrice: validatedData.buyPrice,
          sellingPrice: validatedData.sellingPrice,
          oldPrice: validatedData.oldPrice ?? null,
          posPrice: validatedData.posPrice,
          wareHousePrice: validatedData.wareHousePrice,
          images: validatedData.images.map((img) => img.url),
          video: validatedData.video?.[0]?.url,
          description: validatedData.description,
          ratingStars: validatedData.ratingStars,
          minimumSellerType: validatedData.minimumSellerType,
          isPublic: validatedData.isPublic,
          allowedSellerIds: validatedData.allowedSellerIds,
        },
      })

      const existingSpecialPrices = await tx.productSellerPrice.findMany({
        where: { productId: validatedData.id },
      })

      const incomingMap = new Map(
        validatedData.specialSellerPricing.map((entry) => [
          entry.sellerId,
          entry.price,
        ])
      )

      const sellersToDelete = existingSpecialPrices
        .filter((entry) => !incomingMap.has(entry.sellerId))
        .map((entry) => entry.sellerId)

      if (sellersToDelete.length > 0) {
        await tx.productSellerPrice.deleteMany({
          where: {
            productId: validatedData.id,
            sellerId: { in: sellersToDelete },
          },
        })
      }

      for (const entry of validatedData.specialSellerPricing) {
        const existing = existingSpecialPrices.find(
          (record) => record.sellerId === entry.sellerId
        )

        if (!existing) {
          await tx.productSellerPrice.create({
            data: {
              productId: validatedData.id,
              sellerId: entry.sellerId,
              price: entry.price,
            },
          })
        } else if (existing.price !== entry.price) {
          await tx.productSellerPrice.update({
            where: { id: existing.id },
            data: {
              price: entry.price,
            },
          })
        }
      }

      return updatedProduct
    })

    // Revalidate caches
    revalidateTag("products")
    revalidateTag(`product-${validatedData.id}`)
    revalidatePath(`/dashboards/admin/products`)
    revalidatePath(`/dashboards/admin/products/${validatedData.id}`)

    return {
      success: true,
      data: result,
      message: "Product updated successfully",
    }
  } catch (error: unknown) {
    console.error("Error updating product:", error)
    return {
      success: false,
      error: "Failed to update product. Please check your input and try again.",
    }
  }
}

// Server action wrapper for variant removal
export async function removeVariantAction(
  assignmentId: number,
  force: boolean = false
): Promise<UpdateProductResult> {
  await requirePermission("products:update")

  try {
    // Check safety
    const safetyCheck = await checkVariantDeletionSafety(assignmentId)

    if (!safetyCheck.canDelete && !force) {
      return {
        success: false,
        error: `Cannot remove variant: ${safetyCheck.reason}. Use force option only if you understand the consequences.`,
      }
    }

    const assignment = await db.productVariantAssignment.findUnique({
      where: { id: assignmentId },
      select: { productId: true },
    })

    if (!assignment) {
      return {
        success: false,
        error: "Variant assignment not found",
      }
    }

    // Remove the assignment
    await db.productVariantAssignment.delete({
      where: { id: assignmentId },
    })

    // Revalidate
    revalidateTag("products")
    revalidateTag(`product-${assignment.productId}`)
    revalidatePath(`/dashboards/admin/products`)
    revalidatePath(`/dashboards/admin/products/${assignment.productId}`)

    return {
      success: true,
      message: force
        ? "Variant assignment forcefully removed (data integrity consequences may apply)"
        : "Variant assignment removed successfully",
      warnings: force
        ? ["This was a forced removal. Please verify data integrity."]
        : undefined,
    }
  } catch (error: unknown) {
    console.error("Error removing variant assignment:", error)
    return {
      success: false,
      error: "Failed to remove variant assignment",
    }
  }
}

// Add variant to product action
export async function addVariantToProductAction(input: {
  productId: number
  variantId: number
}): Promise<UpdateProductResult> {
  await requirePermission("products:update")

  try {
    // Check if product exists
    const product = await db.product.findUnique({
      where: { id: input.productId },
      select: { id: true, variantType: true },
    })

    if (!product) {
      return {
        success: false,
        error: "Product not found",
      }
    }

    // Check if variant exists and matches product variant type
    const variant = await db.productVariant.findUnique({
      where: { id: input.variantId },
      select: {
        id: true,
        name: true,
        colorId: true,
        sizeId: true,
        customTypeId: true,
      },
    })

    if (!variant) {
      return {
        success: false,
        error: "Product variant not found",
      }
    }

    // Determine variant type based on relationships
    let variantType: string
    if (variant.colorId && variant.sizeId) {
      variantType = "COLOR_SIZE"
    } else if (variant.customTypeId) {
      variantType = "CUSTOM"
    } else if (!variant.colorId && !variant.sizeId && !variant.customTypeId) {
      variantType = "NONE"
    } else {
      variantType = "UNKNOWN"
    }

    if (variantType !== product.variantType) {
      return {
        success: false,
        error: `Variant type mismatch. Product expects ${product.variantType}, variant is ${variantType}`,
      }
    }

    // Check if assignment already exists
    const existingAssignment = await db.productVariantAssignment.findUnique({
      where: {
        productId_productVariantId: {
          productId: input.productId,
          productVariantId: input.variantId,
        },
      },
    })

    if (existingAssignment) {
      return {
        success: false,
        error: "This variant is already assigned to the product",
      }
    }

    const assignment = await db.productVariantAssignment.create({
      data: {
        productId: input.productId,
        productVariantId: input.variantId,
      },
      select: {
        id: true,
        productVariant: {
          select: { name: true },
        },
      },
    })

    // Revalidate caches so the new assignment appears in the UI
    revalidateTag("products")
    revalidateTag(`product-${input.productId}`)
    revalidatePath(`/dashboards/admin/products`)
    revalidatePath(`/dashboards/admin/products/${input.productId}`)

    return {
      success: true,
      data: assignment,
      message: `Variant "${assignment.productVariant.name}" added to product successfully`,
    }
  } catch (error: unknown) {
    console.error("Error adding variant to product:", error)
    return {
      success: false,
      error: "Failed to add variant to product",
    }
  }
}

// Remove variant from product action (safe wrapper)
export async function removeVariantFromProductAction(input: {
  productId: number
  assignmentId: number
}): Promise<UpdateProductResult> {
  await requirePermission("products:update")

  try {
    // Check safety first
    const safetyCheck = await checkVariantDeletionSafety(input.assignmentId)

    if (!safetyCheck.canDelete) {
      return {
        success: false,
        error: `Cannot remove variant: ${safetyCheck.reason}`,
      }
    }

    // Verify the assignment belongs to the product
    const assignment = await db.productVariantAssignment.findUnique({
      where: { id: input.assignmentId },
      select: {
        id: true,
        productId: true,
        productVariant: {
          select: { name: true },
        },
      },
    })

    if (!assignment) {
      return {
        success: false,
        error: "Variant assignment not found",
      }
    }

    if (assignment.productId !== input.productId) {
      return {
        success: false,
        error: "Variant assignment does not belong to this product",
      }
    }

    await db.$transaction(async (tx) => {
      await tx.barcode.deleteMany({
        where: {
          productVariantAssignmentId: input.assignmentId,
        },
      })

      await tx.productVariantAssignment.delete({
        where: { id: input.assignmentId },
      })
    })

    // Revalidate
    revalidateTag("products")
    revalidateTag("barcodes")
    revalidateTag(`product-${input.productId}`)
    revalidatePath(`/dashboards/admin/products`)
    revalidatePath(`/dashboards/admin/products/${input.productId}`)

    return {
      success: true,
      message: `Variant "${assignment.productVariant.name}" removed from product successfully`,
    }
  } catch (error: unknown) {
    console.error("Error removing variant from product:", error)
    return {
      success: false,
      error: "Failed to remove variant from product",
    }
  }
}

// Toggle variant active status
export async function toggleVariantActiveAction(input: {
  assignmentId: number
  isActive: boolean
}): Promise<UpdateProductResult> {
  await requirePermission("products:update")

  try {
    // Update the assignment
    const assignment = await db.productVariantAssignment.update({
      where: { id: input.assignmentId },
      data: { isActive: input.isActive },
      select: {
        productId: true,
        productVariant: {
          select: { name: true },
        },
      },
    })

    // Revalidate
    revalidateTag("products")
    revalidateTag(`product-${assignment.productId}`)
    revalidatePath(`/dashboards/admin/products`)
    revalidatePath(`/dashboards/admin/products/${assignment.productId}`)

    return {
      success: true,
      message: `Variant "${assignment.productVariant.name}" ${input.isActive ? "activated" : "deactivated"} successfully`,
    }
  } catch (error: unknown) {
    console.error("Error toggling variant active status:", error)
    return {
      success: false,
      error: "Failed to update variant status",
    }
  }
}

// Get available variants action (server action wrapper for client components)
export async function getAvailableVariantsAction(input: {
  variantType: string
  excludeProductId: number
}): Promise<{
  success: boolean
  data?: any[]
  error?: string
}> {
  await requirePermission("products:view")

  try {
    // Get available variants of the specified type
    let whereClause: any = {}

    switch (input.variantType) {
      case "COLOR_SIZE":
        whereClause = {
          AND: [{ colorId: { not: null } }, { sizeId: { not: null } }],
        }
        break
      case "CUSTOM":
        whereClause = {
          customTypeId: { not: null },
        }
        break
      case "NONE":
        whereClause = {
          AND: [{ colorId: null }, { sizeId: null }, { customTypeId: null }],
        }
        break
      default:
        // Return all variants for unknown types
        whereClause = {}
    }

    const productVariants = await db.productVariant.findMany({
      where: whereClause,
      include: {
        color: true,
        size: true,
        customType: true,
        _count: {
          select: {
            productAssignments: true,
          },
        },
      },
      orderBy: [{ name: "asc" }, { sku: "asc" }],
    })

    // Filter out variants already assigned to the specified product
    const productAssignments = await db.productVariantAssignment.findMany({
      where: { productId: input.excludeProductId },
      select: { productVariantId: true },
    })

    const assignedVariantIds = productAssignments.map((a) => a.productVariantId)
    const availableVariants = productVariants.filter(
      (variant) => !assignedVariantIds.includes(variant.id)
    )

    return {
      success: true,
      data: availableVariants,
    }
  } catch (error: unknown) {
    console.error("Error fetching available variants:", error)
    return {
      success: false,
      error: "Failed to fetch available variants",
    }
  }
}

export async function updateProductVariantType(input: {
  productId: number
  variantType: string
}): Promise<UpdateProductResult> {
  await requirePermission("products:update")

  try {
    const assignmentCount = await db.productVariantAssignment.count({
      where: { productId: input.productId },
    })

    if (assignmentCount > 0) {
      return {
        success: false,
        error:
          "Cannot change variant type while variant assignments exist. Remove all variants first.",
      }
    }

    await db.product.update({
      where: { id: input.productId },
      data: { variantType: input.variantType as any },
    })

    revalidateTag("products")
    revalidateTag(`product-${input.productId}`)
    revalidatePath(`/dashboards/admin/products/${input.productId}`)

    return {
      success: true,
      message: "Variant type updated successfully",
    }
  } catch (error: unknown) {
    console.error("Error updating variant type:", error)
    return {
      success: false,
      error: "Failed to update variant type",
    }
  }
}
