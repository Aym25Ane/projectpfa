"use server"

import { revalidateTag } from "next/cache"

import type {
  CreateProductVariantInput,
  CreateVariantOnFlyInput,
  DeleteProductVariantInput,
  UpdateProductVariantInput,
} from "./validations"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

import {
  createProductVariantSchema,
  createVariantOnFlySchema,
  deleteProductVariantSchema,
  updateProductVariantSchema,
} from "./validations"

// Action result type
type ActionResult<T = unknown> = {
  success: boolean
  data?: T
  error?: string
  message?: string
}

// Create a new product variant
export async function createProductVariant(input: CreateProductVariantInput) {
  await requirePermission("product-variants:manage")

  try {
    const validatedData = createProductVariantSchema.parse(input)

    // Check if SKU already exists
    const existingSku = await db.productVariant.findUnique({
      where: { sku: validatedData.sku },
      select: { id: true },
    })

    if (existingSku) {
      return {
        success: false,
        error: "A variant with this SKU already exists",
      }
    }

    // Create the variant
    const variant = await db.productVariant.create({
      data: validatedData,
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
    })

    revalidateTag("product-variants")

    return {
      success: true,
      data: variant,
      message: "Product variant created successfully",
    }
  } catch (_error) {
    console.error("Error creating product variant:", _error)
    return {
      success: false,
      error: "Failed to create product variant",
    }
  }
}

// Update an existing product variant
export async function updateProductVariant(input: UpdateProductVariantInput) {
  await requirePermission("product-variants:manage")

  try {
    const validatedData = updateProductVariantSchema.parse(input)
    const { id, ...updateData } = validatedData

    // Check if the variant exists
    const existingVariant = await db.productVariant.findUnique({
      where: { id },
      select: { id: true, sku: true },
    })

    if (!existingVariant) {
      return {
        success: false,
        error: "Product variant not found",
      }
    }

    // Check if SKU already exists (excluding current variant)
    if (updateData.sku !== existingVariant.sku) {
      const existingSku = await db.productVariant.findFirst({
        where: {
          sku: updateData.sku,
          id: { not: id },
        },
        select: { id: true },
      })

      if (existingSku) {
        return {
          success: false,
          error: "A variant with this SKU already exists",
        }
      }
    }

    // Update the variant
    const variant = await db.productVariant.update({
      where: { id },
      data: updateData,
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
    })

    revalidateTag("product-variants")

    return {
      success: true,
      data: variant,
      message: "Product variant updated successfully",
    }
  } catch (_error) {
    console.error("Error updating product variant:", _error)
    return {
      success: false,
      error: "Failed to update product variant",
    }
  }
}

// Delete a product variant
export async function deleteProductVariant(input: DeleteProductVariantInput) {
  await requirePermission("product-variants:manage")

  try {
    const validatedData = deleteProductVariantSchema.parse(input)

    // Check if the variant exists
    const existingVariant = await db.productVariant.findUnique({
      where: { id: validatedData.id },
      include: {
        _count: {
          select: {
            productAssignments: true,
          },
        },
      },
    })

    if (!existingVariant) {
      return {
        success: false,
        error: "Product variant not found",
      }
    }

    // Check if variant is being used
    const isInUse = existingVariant._count.productAssignments > 0

    if (isInUse) {
      return {
        success: false,
        error: "Cannot delete variant that is currently assigned to products",
      }
    }

    // Delete the variant
    await db.productVariant.delete({
      where: { id: validatedData.id },
    })

    revalidateTag("product-variants")

    return {
      success: true,
      message: "Product variant deleted successfully",
    }
  } catch (_error) {
    console.error("Error deleting product variant:", _error)
    return {
      success: false,
      error: "Failed to delete product variant",
    }
  }
}

// Delete multiple product variants
export async function deleteProductVariants(ids: number[]) {
  await requirePermission("product-variants:manage")

  try {
    if (!ids.length) {
      return {
        success: false,
        error: "No variants selected for deletion",
      }
    }

    // Check which variants are in use
    const variants = await db.productVariant.findMany({
      where: { id: { in: ids } },
      include: {
        _count: {
          select: {
            productAssignments: true,
          },
        },
      },
    })

    const variantsInUse = variants.filter(
      (variant) => variant._count.productAssignments > 0
    )

    if (variantsInUse.length > 0) {
      return {
        success: false,
        error: `Cannot delete ${variantsInUse.length} variant(s) that are currently assigned to products`,
      }
    }

    // Delete the variants
    const result = await db.productVariant.deleteMany({
      where: { id: { in: ids } },
    })

    revalidateTag("product-variants")

    return {
      success: true,
      message: `Successfully deleted ${result.count} product variant(s)`,
    }
  } catch (_error) {
    console.error("Error deleting product variants:", _error)
    return {
      success: false,
      error: "Failed to delete product variants",
    }
  }
}

// Create variant on the fly (for use in product creation)
export async function createVariantOnFly(input: CreateVariantOnFlyInput) {
  await requirePermission("product-variants:manage")

  try {
    const validatedData = createVariantOnFlySchema.parse(input)

    // Check if SKU already exists
    const existingSku = await db.productVariant.findUnique({
      where: { sku: validatedData.sku },
      select: { id: true },
    })

    if (existingSku) {
      return {
        success: false,
        error: "A variant with this SKU already exists",
      }
    }

    // Create the variant
    const variant = await db.productVariant.create({
      data: validatedData,
      include: {
        color: true,
        size: true,
        customType: true,
      },
    })

    // Don't revalidate here as this is used during product creation

    return {
      success: true,
      data: variant,
      message: "Product variant created successfully",
    }
  } catch (_error) {
    console.error("Error creating variant on the fly:", _error)
    return {
      success: false,
      error: "Failed to create product variant",
    }
  }
}

/**
 * Create a new color variant
 */
export async function createColorVariant(data: {
  name: string
  hexCode?: string
}): Promise<ActionResult<{ id: number; name: string; hexCode?: string }>> {
  await requirePermission("product-variants:manage")

  try {
    // Check if color already exists
    const existingColor = await db.colorVariant.findFirst({
      where: { name: { equals: data.name, mode: "insensitive" } },
      select: { id: true },
    })

    if (existingColor) {
      return {
        success: false,
        error: "A color with this name already exists",
      }
    }

    const newColor = await db.colorVariant.create({
      data: {
        name: data.name,
        hexCode: data.hexCode,
      },
    })

    revalidateTag("product-variants")

    return {
      success: true,
      data: {
        id: newColor.id,
        name: newColor.name,
        hexCode: newColor.hexCode || undefined,
      },
    }
  } catch (_error) {
    console.error("Error creating color variant:", _error)
    return {
      success: false,
      error: "Failed to create color variant",
    }
  }
}

/**
 * Create a new size variant
 */
export async function createSizeVariant(data: {
  name: string
  sortOrder?: number
}): Promise<ActionResult<{ id: number; name: string; sortOrder: number }>> {
  await requirePermission("product-variants:manage")

  try {
    // Check if size already exists
    const existingSize = await db.sizeVariant.findFirst({
      where: { name: { equals: data.name, mode: "insensitive" } },
      select: { id: true },
    })

    if (existingSize) {
      return {
        success: false,
        error: "A size with this name already exists",
      }
    }

    // Get next sort order if not provided
    let sortOrder = data.sortOrder
    if (!sortOrder) {
      const maxSort = await db.sizeVariant.findFirst({
        orderBy: { sortOrder: "desc" },
        select: { sortOrder: true },
      })
      sortOrder = (maxSort?.sortOrder || 0) + 1
    }

    const newSize = await db.sizeVariant.create({
      data: {
        name: data.name,
        sortOrder,
      },
    })

    revalidateTag("product-variants")

    return {
      success: true,
      data: newSize,
    }
  } catch (_error) {
    console.error("Error creating size variant:", _error)
    return {
      success: false,
      error: "Failed to create size variant",
    }
  }
}

/**
 * Create a new custom variant type
 */
export async function createCustomVariantType(data: {
  name: string
}): Promise<ActionResult<{ id: number; name: string }>> {
  await requirePermission("product-variants:manage")

  try {
    // Check if custom type already exists
    const existingType = await db.customVariantType.findFirst({
      where: { name: { equals: data.name, mode: "insensitive" } },
      select: { id: true },
    })

    if (existingType) {
      return {
        success: false,
        error: "A custom type with this name already exists",
      }
    }

    const newType = await db.customVariantType.create({
      data: {
        name: data.name,
      },
    })

    revalidateTag("product-variants")

    return {
      success: true,
      data: newType,
    }
  } catch (_error) {
    console.error("Error creating custom variant type:", _error)
    return {
      success: false,
      error: "Failed to create custom variant type",
    }
  }
}
