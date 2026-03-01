import { unstable_noStore as noStore, unstable_cache } from "next/cache"

import type { EditValidationContext, ProductWithRelations } from "../types"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

/**
 * Get product for editing with all necessary relationships and counts
 */
export async function getProductForEdit(
  productId: number
): Promise<ProductWithRelations | null> {
  await requirePermission("products:view")

  return await unstable_cache(
    async () => {
      return await db.product.findUnique({
        where: { id: productId },
        include: {
          category: {
            select: {
              id: true,
              name: true,
              slug: true,
              description: true,
              createdAt: true,
            },
          },
          specialSellerPrices: {
            include: {
              seller: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  email: true,
                },
              },
            },
            orderBy: {
              createdAt: "desc",
            },
          },
          productVariantAssignments: {
            include: {
              productVariant: {
                include: {
                  color: {
                    select: { id: true, name: true, hexCode: true },
                  },
                  size: {
                    select: { id: true, name: true },
                  },
                  customType: {
                    select: { id: true, name: true },
                  },
                },
              },
              _count: {
                select: {
                  warehouseStocks: true,
                  purchases: true,
                  orderItems: true,
                  stockMovements: true,
                  barcodes: true,
                },
              },
              mainStock: true,
            },
          },
        },
      })
    },
    [`product-edit-${productId}`],
    {
      tags: [`product-${productId}`],
      revalidate: 300, // 5 minutes
    }
  )()
}

/**
 * Get product edit validation status and restrictions
 */
export async function getProductEditRestrictions(productId: number) {
  await requirePermission("products:view")

  return await unstable_cache(
    async () => {
      const product = await getProductForEdit(productId)

      if (!product) {
        return {
          canEdit: false,
          canDelete: false,
          restrictions: ["Product not found"],
        }
      }

      const restrictions: string[] = []

      // Check if product has any business relationships
      const hasAnyRelations = product.productVariantAssignments.some(
        (assignment: any) =>
          assignment.mainStock !== null ||
          assignment._count.warehouseStocks > 0 ||
          assignment._count.purchases > 0 ||
          assignment._count.orderItems > 0 ||
          assignment._count.stockMovements > 0 ||
          assignment._count.barcodes > 0
      )

      const hasStockMovements = product.productVariantAssignments.some(
        (assignment: any) => assignment._count.stockMovements > 0
      )

      const hasOrders = product.productVariantAssignments.some(
        (assignment: any) => assignment._count.orderItems > 0
      )

      const hasPurchases = product.productVariantAssignments.some(
        (assignment: any) => assignment._count.purchases > 0
      )

      // Editing restrictions
      if (hasOrders) {
        restrictions.push(
          "Product code cannot be changed due to existing orders"
        )
        restrictions.push(
          "Variant structure cannot be changed due to existing orders"
        )
      }

      if (hasPurchases) {
        restrictions.push("Buy price history is preserved for accounting")
      }

      if (hasStockMovements) {
        restrictions.push(
          "Some variant changes restricted due to stock movements"
        )
      }

      return {
        canEdit: true, // Products can always be edited (with restrictions)
        canDelete: !hasAnyRelations,
        canChangeCode: !hasOrders,
        canChangeVariantType: !hasOrders,
        canChangePrices: {
          buyPrice: true, // Can change but old values preserved
          sellingPrice: true,
          posPrice: true,
          wareHousePrice: true,
        },
        restrictions,
        hasRelations: hasAnyRelations,
        relationSummary: {
          orders: hasOrders,
          purchases: hasPurchases,
          stockMovements: hasStockMovements,
        },
      }
    },
    [`product-edit-restrictions-${productId}`],
    {
      tags: [`product-${productId}`],
      revalidate: 300,
    }
  )()
}

/**
 * Get available options for product form (categories, providers, sellers, colors, sizes, etc.)
 */
export async function getProductFormOptions() {
  await requirePermission("products:view")

  return await unstable_cache(
    async () => {
      const [categories, providers, sellers, variantOptions] =
        await Promise.all([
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

          // Variant option lookups reused by the inline creator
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
        providers: providers.map((provider) => ({
          id: provider.id,
          name: `${provider.firstName} ${provider.lastName}`.trim(),
        })),
        sellers,
        colors: variantOptions.colors,
        sizes: variantOptions.sizes,
        customTypes: variantOptions.customTypes,
      }
    },
    ["product-form-options"],
    {
      tags: ["product-form-options"],
      revalidate: 3600, // 1 hour
    }
  )()
}

/**
 * Check if a specific variant assignment can be safely deleted
 */
export async function checkVariantAssignmentDeletion(assignmentId: number) {
  await requirePermission("products:view")

  return await unstable_cache(
    async () => {
      const assignment = await db.productVariantAssignment.findUnique({
        where: { id: assignmentId },
        include: {
          _count: {
            select: {
              warehouseStocks: true,
              purchases: true,
              orderItems: true,
              stockMovements: true,
              barcodes: true,
            },
          },
          mainStock: true,
        },
      })

      if (!assignment) {
        return { canDelete: false, reason: "Assignment not found" }
      }

      const hasRelations =
        assignment.mainStock !== null ||
        assignment._count.warehouseStocks > 0 ||
        assignment._count.purchases > 0 ||
        assignment._count.orderItems > 0 ||
        assignment._count.stockMovements > 0 ||
        assignment._count.barcodes > 0

      return {
        canDelete: !hasRelations,
        reason: hasRelations
          ? "Has existing business relationships"
          : "Safe to remove",
        relationCounts: {
          mainStock: assignment.mainStock ? 1 : 0,
          warehouseStocks: assignment._count.warehouseStocks,
          purchases: assignment._count.purchases,
          orderItems: assignment._count.orderItems,
          stockMovements: assignment._count.stockMovements,
          barcodes: assignment._count.barcodes,
        },
      }
    },
    [`variant-assignment-deletion-${assignmentId}`],
    {
      tags: [`variant-assignment-${assignmentId}`],
      revalidate: 60, // 1 minute for safety checks
    }
  )()
}

/**
 * Get variant assignments that can be safely deleted
 */
export async function getSafelyRemovableVariants(productId: number) {
  await requirePermission("products:view")

  return await unstable_cache(
    async () => {
      const assignments = await db.productVariantAssignment.findMany({
        where: { productId },
        include: {
          productVariant: {
            include: {
              color: true,
              size: true,
              customType: true,
            },
          },
          _count: {
            select: {
              warehouseStocks: true,
              purchases: true,
              orderItems: true,
              stockMovements: true,
              barcodes: true,
            },
          },
          mainStock: true,
        },
      })

      return assignments.map((assignment) => {
        const hasRelations =
          assignment.mainStock !== null ||
          assignment._count.warehouseStocks > 0 ||
          assignment._count.purchases > 0 ||
          assignment._count.orderItems > 0 ||
          assignment._count.stockMovements > 0 ||
          assignment._count.barcodes > 0

        return {
          id: assignment.id,
          productVariantId: assignment.productVariantId,
          productVariant: assignment.productVariant,
          canDelete: !hasRelations,
          relationCounts: {
            mainStock: assignment.mainStock ? 1 : 0,
            warehouseStocks: assignment._count.warehouseStocks,
            purchases: assignment._count.purchases,
            orderItems: assignment._count.orderItems,
            stockMovements: assignment._count.stockMovements,
            barcodes: assignment._count.barcodes,
          },
        }
      })
    },
    [`safely-removable-variants-${productId}`],
    {
      tags: [`product-${productId}`],
      revalidate: 300,
    }
  )()
}

/**
 * Get edit validation context for product
 */
export async function getEditValidationContext(
  productId: number
): Promise<EditValidationContext | null> {
  await requirePermission("products:view")

  return await unstable_cache(
    async () => {
      const product = await getProductForEdit(productId)

      if (!product) {
        return null
      }

      // Check if product has any business relationships that restrict editing
      const hasOrders = product.productVariantAssignments.some(
        (assignment: any) => assignment._count.orderItems > 0
      )

      const hasPurchases = product.productVariantAssignments.some(
        (assignment: any) => assignment._count.purchases > 0
      )

      const hasStockMovements = product.productVariantAssignments.some(
        (assignment: any) => assignment._count.stockMovements > 0
      )

      return {
        originalProduct: product,
        hasOrders,
        hasPurchases,
        hasStockMovements,
        canChangeCode: !hasOrders,
        canChangeVariantType: !hasOrders,
      }
    },
    [`edit-validation-context-${productId}`],
    {
      tags: [`product-${productId}`],
      revalidate: 300,
    }
  )()
}

/**
 * Check if variant assignment can be safely deleted
 */
export async function checkVariantDeletionSafety(assignmentId: number) {
  await requirePermission("products:view")

  return await checkVariantAssignmentDeletion(assignmentId)
}

// Get product variants filtered by variant type (matching creation form logic)
export async function getProductVariantsByType(variantType: string) {
  await requirePermission("products:view")

  noStore()

  try {
    let whereClause: any = {}

    switch (variantType) {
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
