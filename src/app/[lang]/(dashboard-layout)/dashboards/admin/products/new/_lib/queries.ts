"use server"

import { unstable_noStore as noStore } from "next/cache"
import { VariantType } from "@prisma/client"

import type { ProductFormOptions } from "../types"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

// Get form options (categories, variants, sellers) for product creation
export async function getProductFormOptions(): Promise<ProductFormOptions> {
  await requirePermission("products:view")

  noStore()

  try {
    const [categories, providers, productVariants, sellers, variantOptions] =
      await Promise.all([
        // Get all categories
        db.category.findMany({
          orderBy: { name: "asc" },
        }),

        // Get providers (users with provider roles)
        db.user.findMany({
          where: {
            userRoles: {
              some: {
                role: {
                  name: "provider",
                },
              },
            },
          },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
          orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
        }),

        // Get product variants with their details - default to COLOR_SIZE
        db.productVariant.findMany({
          where: {
            OR: [
              // Color/Size variants
              {
                AND: [{ colorId: { not: null } }, { sizeId: { not: null } }],
              },
              // Custom variants
              { customTypeId: { not: null } },
              // No variant type (for backwards compatibility)
              {
                AND: [
                  { colorId: null },
                  { sizeId: null },
                  { customTypeId: null },
                ],
              },
            ],
          },
          include: {
            color: true,
            size: true,
            customType: true,
          },
          orderBy: [{ name: "asc" }, { createdAt: "desc" }],
        }),

        // Get sellers (users with seller dashboard access)
        db.user.findMany({
          where: {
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
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
          orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
        }),

        // Get variant options for creation
        Promise.all([
          db.colorVariant.findMany({
            orderBy: { name: "asc" },
          }),
          db.sizeVariant.findMany({
            orderBy: { sortOrder: "asc" },
          }),
          db.customVariantType.findMany({
            orderBy: { name: "asc" },
          }),
        ]).then(([colors, sizes, customTypes]) => ({
          colors,
          sizes,
          customTypes,
        })),
      ])

    return {
      categories,
      providers,
      productVariants,
      sellers,
      variantOptions,
    }
  } catch (_error) {
    console.error("Error fetching product form options:", _error)
    return {
      categories: [],
      providers: [],
      productVariants: [],
      sellers: [],
      variantOptions: {
        colors: [],
        sizes: [],
        customTypes: [],
      },
    }
  }
}

// Get product variants filtered by variant type
export async function getProductVariantsByType(variantType: VariantType) {
  await requirePermission("products:view")

  noStore()

  try {
    let whereClause: any = {}

    switch (variantType) {
      case VariantType.COLOR_SIZE:
        whereClause = {
          AND: [{ colorId: { not: null } }, { sizeId: { not: null } }],
        }
        break
      case VariantType.CUSTOM:
        whereClause = {
          customTypeId: { not: null },
        }
        break
      case VariantType.NONE:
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
      },
      orderBy: [{ name: "asc" }, { createdAt: "desc" }],
    })

    return {
      success: true,
      productVariants,
    }
  } catch (error) {
    console.error("Error fetching product variants by type:", error)
    return {
      success: false,
      productVariants: [],
      error: "Failed to fetch product variants",
    }
  }
}

// Check if product code exists (for validation during creation)
export async function checkProductCodeExists(code: string) {
  await requirePermission("products:view")

  noStore()

  try {
    const product = await db.product.findFirst({
      where: { code },
      select: { id: true },
    })

    return !!product
  } catch (_error) {
    console.error("Error checking product code existence:", _error)
    return false
  }
}
