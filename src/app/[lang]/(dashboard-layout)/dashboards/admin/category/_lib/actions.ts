"use server"

import { revalidatePath } from "next/cache"

import type {
  CreateCategoryInput,
  DeleteCategoryInput,
  UpdateCategoryInput,
} from "./validations"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

import {
  createCategorySchema,
  deleteCategorySchema,
  updateCategorySchema,
} from "./validations"

// Response type for actions
type ActionResponse<T = any> = {
  success: boolean
  data?: T
  error?: string
}

// Helper function to check slug uniqueness
async function checkSlugExists(slug: string, excludeId?: number) {
  const existingCategory = await db.category.findUnique({
    where: { slug },
    select: { id: true },
  })

  if (!existingCategory) return false
  if (excludeId && existingCategory.id === excludeId) return false
  return true
}

// Helper function to revalidate category pages
function revalidateCategories() {
  revalidatePath("/dashboards/admin/category")
}

// Create category action
export async function createCategory(
  input: CreateCategoryInput
): Promise<ActionResponse> {
  await requirePermission("categories:manage")

  try {
    const validatedInput = createCategorySchema.parse(input)

    // Check if slug already exists
    const slugExists = await checkSlugExists(validatedInput.slug)
    if (slugExists) {
      return {
        success: false,
        error: "A category with this slug already exists",
      }
    }

    const category = await db.category.create({
      data: validatedInput,
    })

    revalidateCategories()

    return {
      success: true,
      data: category,
    }
  } catch (error) {
    console.error("Error creating category:", error)
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to create category",
    }
  }
}

// Update category action
export async function updateCategory(
  input: UpdateCategoryInput
): Promise<ActionResponse> {
  await requirePermission("categories:manage")

  try {
    const validatedInput = updateCategorySchema.parse(input)

    // Check if the category exists
    const existingCategory = await db.category.findUnique({
      where: { id: validatedInput.id },
      select: { id: true, slug: true },
    })

    if (!existingCategory) {
      return {
        success: false,
        error: "Category not found",
      }
    }

    // Check if slug is unique (excluding current category)
    if (validatedInput.slug !== existingCategory.slug) {
      const slugExists = await checkSlugExists(
        validatedInput.slug,
        validatedInput.id
      )
      if (slugExists) {
        return {
          success: false,
          error: "A category with this slug already exists",
        }
      }
    }

    const { id, ...updateData } = validatedInput
    const category = await db.category.update({
      where: { id },
      data: updateData,
    })

    revalidateCategories()

    return {
      success: true,
      data: category,
    }
  } catch (error) {
    console.error("Error updating category:", error)
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to update category",
    }
  }
}

// Delete category action
export async function deleteCategory(
  input: DeleteCategoryInput
): Promise<ActionResponse> {
  await requirePermission("categories:manage")

  try {
    const validatedInput = deleteCategorySchema.parse(input)

    // Check if category exists and get product count
    const existingCategory = await db.category.findUnique({
      where: { id: validatedInput.id },
      include: {
        _count: {
          select: { products: true },
        },
      },
    })

    if (!existingCategory) {
      return {
        success: false,
        error: "Category not found",
      }
    }

    // Check if category has products
    if (existingCategory._count.products > 0) {
      return {
        success: false,
        error: `Cannot delete category. It has ${existingCategory._count.products} products associated with it.`,
      }
    }

    await db.category.delete({
      where: { id: validatedInput.id },
    })

    revalidateCategories()

    return {
      success: true,
    }
  } catch (error) {
    console.error("Error deleting category:", error)
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to delete category",
    }
  }
}

// Delete multiple categories action
export async function deleteCategories(ids: number[]): Promise<ActionResponse> {
  await requirePermission("categories:manage")

  try {
    if (ids.length === 0) {
      return {
        success: false,
        error: "No categories selected",
      }
    }

    // Check if any category has products
    const categoriesWithProducts = await db.category.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        name: true,
        _count: {
          select: { products: true },
        },
      },
    })

    const categoriesWithProductsCount = categoriesWithProducts.filter(
      (cat) => cat._count.products > 0
    )

    if (categoriesWithProductsCount.length > 0) {
      const categoryNames = categoriesWithProductsCount
        .map((cat) => cat.name)
        .join(", ")
      return {
        success: false,
        error: `Cannot delete categories: ${categoryNames}. They have products associated with them.`,
      }
    }

    const result = await db.category.deleteMany({
      where: { id: { in: ids } },
    })

    revalidateCategories()

    return {
      success: true,
      data: { deletedCount: result.count },
    }
  } catch (error) {
    console.error("Error deleting categories:", error)
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to delete categories",
    }
  }
}
