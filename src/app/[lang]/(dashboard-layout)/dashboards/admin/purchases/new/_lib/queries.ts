"use server"

import type { ProductSearchFilters, ProductWithVariants } from "../types"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

// Get product by QR code
export async function getProductByQRCode(qrCode: string) {
  await requirePermission("purchases:view")

  return await unstable_cache(
    async () => {
      try {
        // Parse QR code format: {productCode}-{variantId}-{assignmentId}
        // Handle cases where product code might contain hyphens
        const parts = qrCode.split("-")
        if (parts.length < 3) {
          return null
        }

        // Take the last two parts as variant ID and assignment ID
        const assignmentId = parts[parts.length - 1]
        const variantId = parts[parts.length - 2]
        // Everything else is the product code
        const productCode = parts.slice(0, -2).join("-")

        const variantIdNum = parseInt(variantId)
        const assignmentIdNum = parseInt(assignmentId)

        if (isNaN(variantIdNum) || isNaN(assignmentIdNum)) {
          return null
        }

        // Find the product variant assignment
        const assignment = await db.productVariantAssignment.findFirst({
          where: {
            id: assignmentIdNum,
            productVariantId: variantIdNum,
            isActive: true,
            product: {
              code: productCode,
            },
          },
          include: {
            product: {
              include: {
                category: true,
              },
            },
            productVariant: {
              include: {
                color: true,
                size: true,
                customType: true,
              },
            },
          },
        })

        if (!assignment) {
          return null
        }

        // Check if barcode exists for this assignment
        const existingBarcode = await db.barcode.findFirst({
          where: {
            productVariantAssignmentId: assignment.id,
            trackingType: "STANDARD",
          },
        })

        if (!existingBarcode) {
          return null
        }

        return {
          assignment,
          product: assignment.product,
          variant: assignment.productVariant,
          barcode: existingBarcode,
        }
      } catch (error) {
        console.error("Error fetching product by QR code:", error)
        return null
      }
    },
    [`qr-product-${qrCode}`],
    {
      revalidate: 300, // 5 minutes
      tags: ["products", "barcodes", `qr-${qrCode}`],
    }
  )()
}

// Search products with filters
export async function searchProducts(filters: ProductSearchFilters) {
  await requirePermission("purchases:view")

  return await unstable_cache(
    async () => {
      try {
        const {
          search,
          categoryId,
          status,
          variantType,
          priceMin,
          priceMax,
          page = 1,
          pageSize = 20,
        } = filters

        const skip = (page - 1) * pageSize

        const where: any = {
          status: status || undefined,
          variantType: variantType || undefined,
          categoryId: categoryId || undefined,
          buyPrice: {
            gte: priceMin || undefined,
            lte: priceMax || undefined,
          },
        }

        if (search) {
          where.OR = [
            { name: { contains: search, mode: "insensitive" } },
            { code: { contains: search, mode: "insensitive" } },
            { description: { contains: search, mode: "insensitive" } },
          ]
        }

        const [products, total] = await Promise.all([
          db.product.findMany({
            where,
            include: {
              category: true,
              productVariantAssignments: {
                where: { isActive: true },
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
            },
            orderBy: { createdAt: "desc" },
            skip,
            take: pageSize,
          }),
          db.product.count({ where }),
        ])

        return {
          products: products as ProductWithVariants[],
          total,
          page,
          pageSize,
          totalPages: Math.ceil(total / pageSize),
        }
      } catch (error) {
        console.error("Error searching products:", error)
        return {
          products: [],
          total: 0,
          page: 1,
          pageSize: 20,
          totalPages: 0,
        }
      }
    },
    [`products-search-${JSON.stringify(filters)}`],
    {
      revalidate: 300, // 5 minutes
      tags: ["products", "search"],
    }
  )()
}

// Get product with all variants
export async function getProductWithVariants(productId: number) {
  await requirePermission("purchases:view")

  return await unstable_cache(
    async () => {
      try {
        const product = await db.product.findUnique({
          where: { id: productId },
          include: {
            category: true,
            productVariantAssignments: {
              where: { isActive: true },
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
          },
        })

        return product as ProductWithVariants | null
      } catch (error) {
        console.error("Error fetching product with variants:", error)
        return null
      }
    },
    [`product-variants-${productId}`],
    {
      revalidate: 300, // 5 minutes
      tags: ["products", `product-${productId}`],
    }
  )()
}

// Get categories for filtering
export async function getCategories() {
  await requirePermission("purchases:view")

  return await unstable_cache(
    async () => {
      try {
        return await db.category.findMany({
          orderBy: { name: "asc" },
        })
      } catch (error) {
        console.error("Error fetching categories:", error)
        return []
      }
    },
    ["categories"],
    {
      revalidate: 3600, // 1 hour
      tags: ["categories"],
    }
  )()
}

// Get providers (users with products) for filtering
export async function getProviders() {
  await requirePermission("purchases:view")

  return await unstable_cache(
    async () => {
      try {
        const products = await db.product.findMany({
          select: {
            providerId: true,
          },
          distinct: ["providerId"],
        })

        const providerIds = products.map((p) => p.providerId)

        const providers = await db.user.findMany({
          where: {
            id: { in: providerIds },
          },
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        })

        return providers.map((provider) => ({
          id: provider.id,
          name: `${provider.firstName} ${provider.lastName}`,
        }))
      } catch (error) {
        console.error("Error fetching providers:", error)
        return []
      }
    },
    ["providers"],
    {
      revalidate: 1800, // 30 minutes
      tags: ["providers", "users"],
    }
  )()
}

// Check if product variant assignment exists and has barcode
export async function validateProductVariantAssignment(
  productId: number,
  variantAssignmentId: number
) {
  await requirePermission("purchases:view")

  try {
    const assignment = await db.productVariantAssignment.findFirst({
      where: {
        id: variantAssignmentId,
        productId,
        isActive: true,
      },
      include: {
        product: {
          include: {
            category: true,
          },
        },
        productVariant: {
          include: {
            color: true,
            size: true,
            customType: true,
          },
        },
      },
    })

    if (!assignment) {
      return { valid: false, error: "Product variant assignment not found" }
    }

    // Check if barcode exists
    const barcode = await db.barcode.findFirst({
      where: {
        productVariantAssignmentId: assignment.id,
        trackingType: "STANDARD",
      },
    })

    if (!barcode) {
      return { valid: false, error: "No barcode found for this variant" }
    }

    return {
      valid: true,
      assignment,
      product: assignment.product,
      variant: assignment.productVariant,
      barcode,
    }
  } catch (error) {
    console.error("Error validating product variant assignment:", error)
    return { valid: false, error: "Validation failed" }
  }
}
