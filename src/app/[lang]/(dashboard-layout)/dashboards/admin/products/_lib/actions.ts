"use server"

import { revalidateTag } from "next/cache"
import { z } from "zod"

import type {
  DeleteProductsSchema,
  UpdateProductStatusSchema,
} from "./validations"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

import { deleteProductsSchema, updateProductStatusSchema } from "./validations"

export async function deleteProducts(input: DeleteProductsSchema) {
  await requirePermission("products:delete")

  try {
    const validatedInput = deleteProductsSchema.parse(input)

    const deletedProducts = await db.product.deleteMany({
      where: {
        id: {
          in: validatedInput.ids,
        },
      },
    })

    revalidateTag("products")

    return {
      data: null,
      error: null,
      success: `Deleted ${deletedProducts.count} product(s)`,
    }
  } catch (error) {
    console.error("Error deleting products:", error)
    return {
      data: null,
      error:
        error instanceof z.ZodError
          ? error.errors[0]?.message
          : "Failed to delete products",
      success: null,
    }
  }
}

export async function updateProductStatus(input: UpdateProductStatusSchema) {
  await requirePermission("products:update")

  try {
    const validatedInput = updateProductStatusSchema.parse(input)

    const updatedProducts = await db.product.updateMany({
      where: {
        id: {
          in: validatedInput.ids,
        },
      },
      data: {
        status: validatedInput.status,
      },
    })

    revalidateTag("products")
    revalidateTag("product-status-counts")

    return {
      data: null,
      error: null,
      success: `Updated ${updatedProducts.count} product(s) status to ${validatedInput.status}`,
    }
  } catch (error) {
    console.error("Error updating product status:", error)
    return {
      data: null,
      error:
        error instanceof z.ZodError
          ? error.errors[0]?.message
          : "Failed to update product status",
      success: null,
    }
  }
}
