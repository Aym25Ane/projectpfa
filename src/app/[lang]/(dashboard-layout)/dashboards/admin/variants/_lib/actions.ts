"use server"

import { revalidateTag } from "next/cache"

import type {
  CreateColorVariantInput,
  CreateCustomVariantTypeInput,
  CreateSizeVariantInput,
  UpdateColorVariantInput,
  UpdateCustomVariantTypeInput,
  UpdateSizeVariantInput,
} from "./validations"
import { VariantCategory } from "../types"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

import {
  createColorVariantSchema,
  createCustomVariantTypeSchema,
  createSizeVariantSchema,
  deleteVariantSchema,
  updateColorVariantSchema,
  updateCustomVariantTypeSchema,
  updateSizeVariantSchema,
} from "./validations"

type ActionResult = {
  success: boolean
  data?: any
  error?: {
    message: string
    type: "validation" | "server"
  }
}

// Common success/error handling
function handleError(error: any, defaultMessage: string): ActionResult {
  console.error("Variant action error:", error)

  if (error.code === "P2002") {
    return {
      success: false,
      error: {
        message: "A variant with this name already exists in this category",
        type: "validation",
      },
    }
  }

  return {
    success: false,
    error: {
      message: defaultMessage,
      type: "server",
    },
  }
}

// Create color variant
export async function createColorVariant(
  data: CreateColorVariantInput
): Promise<ActionResult> {
  await requirePermission("variants:manage")

  try {
    const validatedData = createColorVariantSchema.parse(data)

    const newVariant = await db.colorVariant.create({
      data: {
        name: validatedData.name,
        hexCode: validatedData.hexCode,
      },
    })

    revalidateTag("variants")

    return {
      success: true,
      data: newVariant,
    }
  } catch (error) {
    return handleError(error, "Failed to create color variant")
  }
}

// Create size variant
export async function createSizeVariant(
  data: CreateSizeVariantInput
): Promise<ActionResult> {
  await requirePermission("variants:manage")

  try {
    const validatedData = createSizeVariantSchema.parse(data)

    // Get next sort order if not provided
    const sortOrder = validatedData.sortOrder || (await getNextSortOrder())

    const newVariant = await db.sizeVariant.create({
      data: {
        name: validatedData.name,
        sortOrder,
      },
    })

    revalidateTag("variants")

    return {
      success: true,
      data: newVariant,
    }
  } catch (error) {
    return handleError(error, "Failed to create size variant")
  }
}

// Create custom variant type
export async function createCustomVariantType(
  data: CreateCustomVariantTypeInput
): Promise<ActionResult> {
  await requirePermission("variants:manage")

  try {
    const validatedData = createCustomVariantTypeSchema.parse(data)

    const newVariant = await db.customVariantType.create({
      data: {
        name: validatedData.name,
      },
    })

    revalidateTag("variants")

    return {
      success: true,
      data: newVariant,
    }
  } catch (error) {
    return handleError(error, "Failed to create custom variant type")
  }
}

// Update color variant
export async function updateColorVariant(
  data: UpdateColorVariantInput
): Promise<ActionResult> {
  await requirePermission("variants:manage")

  try {
    const validatedData = updateColorVariantSchema.parse(data)

    const updatedVariant = await db.colorVariant.update({
      where: { id: validatedData.id },
      data: {
        name: validatedData.name,
        hexCode: validatedData.hexCode,
      },
    })

    revalidateTag("variants")

    return {
      success: true,
      data: updatedVariant,
    }
  } catch (error) {
    return handleError(error, "Failed to update color variant")
  }
}

// Update size variant
export async function updateSizeVariant(
  data: UpdateSizeVariantInput
): Promise<ActionResult> {
  await requirePermission("variants:manage")

  try {
    const validatedData = updateSizeVariantSchema.parse(data)

    const updatedVariant = await db.sizeVariant.update({
      where: { id: validatedData.id },
      data: {
        name: validatedData.name,
        sortOrder: validatedData.sortOrder,
      },
    })

    revalidateTag("variants")

    return {
      success: true,
      data: updatedVariant,
    }
  } catch (error) {
    return handleError(error, "Failed to update size variant")
  }
}

// Update custom variant type
export async function updateCustomVariantType(
  data: UpdateCustomVariantTypeInput
): Promise<ActionResult> {
  await requirePermission("variants:manage")

  try {
    const validatedData = updateCustomVariantTypeSchema.parse(data)

    const updatedVariant = await db.customVariantType.update({
      where: { id: validatedData.id },
      data: {
        name: validatedData.name,
      },
    })

    revalidateTag("variants")

    return {
      success: true,
      data: updatedVariant,
    }
  } catch (error) {
    return handleError(error, "Failed to update custom variant type")
  }
}

// Delete single variant
export async function deleteVariant(data: {
  id: number
  category: VariantCategory
}): Promise<ActionResult> {
  await requirePermission("variants:manage")

  try {
    const validatedData = deleteVariantSchema.parse(data)

    // Check if variant is in use based on the actual schema fields
    const productVariantCount = await db.productVariant.count({
      where: {
        OR: [
          {
            colorId:
              validatedData.category === VariantCategory.COLOR
                ? validatedData.id
                : undefined,
          },
          {
            sizeId:
              validatedData.category === VariantCategory.SIZE
                ? validatedData.id
                : undefined,
          },
          {
            customTypeId:
              validatedData.category === VariantCategory.CUSTOM
                ? validatedData.id
                : undefined,
          },
        ],
      },
    })

    if (productVariantCount > 0) {
      return {
        success: false,
        error: {
          message: `Cannot delete variant as it is used by ${productVariantCount} product(s)`,
          type: "validation",
        },
      }
    }

    // Delete the variant
    let deletedVariant: any = null

    if (validatedData.category === VariantCategory.COLOR) {
      deletedVariant = await db.colorVariant.delete({
        where: { id: validatedData.id },
      })
    } else if (validatedData.category === VariantCategory.SIZE) {
      deletedVariant = await db.sizeVariant.delete({
        where: { id: validatedData.id },
      })
    } else if (validatedData.category === VariantCategory.CUSTOM) {
      deletedVariant = await db.customVariantType.delete({
        where: { id: validatedData.id },
      })
    }

    revalidateTag("variants")

    return {
      success: true,
      data: deletedVariant,
    }
  } catch (error) {
    return handleError(error, "Failed to delete variant")
  }
}

// Delete multiple variants
export async function deleteVariants(data: {
  ids: number[]
  category: VariantCategory
}): Promise<ActionResult> {
  await requirePermission("variants:manage")

  try {
    if (!data.ids || data.ids.length === 0) {
      return {
        success: false,
        error: {
          message: "No variants selected for deletion",
          type: "validation",
        },
      }
    }

    // Check if any variants are in use based on the actual schema fields
    const productVariantCount = await db.productVariant.count({
      where: {
        OR: [
          {
            colorId: {
              in: data.category === VariantCategory.COLOR ? data.ids : [],
            },
          },
          {
            sizeId: {
              in: data.category === VariantCategory.SIZE ? data.ids : [],
            },
          },
          {
            customTypeId: {
              in: data.category === VariantCategory.CUSTOM ? data.ids : [],
            },
          },
        ],
      },
    })

    if (productVariantCount > 0) {
      return {
        success: false,
        error: {
          message: `Cannot delete variants as they are used by ${productVariantCount} product(s)`,
          type: "validation",
        },
      }
    }

    // Delete the variants
    let deleteResult: any = null

    if (data.category === VariantCategory.COLOR) {
      deleteResult = await db.colorVariant.deleteMany({
        where: { id: { in: data.ids } },
      })
    } else if (data.category === VariantCategory.SIZE) {
      deleteResult = await db.sizeVariant.deleteMany({
        where: { id: { in: data.ids } },
      })
    } else if (data.category === VariantCategory.CUSTOM) {
      deleteResult = await db.customVariantType.deleteMany({
        where: { id: { in: data.ids } },
      })
    }

    revalidateTag("variants")

    return {
      success: true,
      data: { count: deleteResult?.count || 0 },
    }
  } catch (error) {
    return handleError(error, "Failed to delete variants")
  }
}

// Helper function to get next sort order for size variants
async function getNextSortOrder(): Promise<number> {
  try {
    const lastSize = await db.sizeVariant.findFirst({
      orderBy: { sortOrder: "desc" },
      select: { sortOrder: true },
    })
    return (lastSize?.sortOrder || 0) + 1
  } catch (error) {
    console.error("Error getting next sort order:", error)
    return 1
  }
}
