"use server"

import { revalidatePath, revalidateTag } from "next/cache"

import type { CreateProductResult } from "../types"
import type { CreateProductInput } from "./validations"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

import { createProductSchemaRefined } from "./validations"

// Create a new product
export async function createProduct(
  input: CreateProductInput
): Promise<CreateProductResult> {
  await requirePermission("products:create")

  try {
    const validatedData = createProductSchemaRefined.parse(input)

    // Batch all validation queries for better performance
    const specialPricingSellerIds = validatedData.specialSellerPricing.map(
      (entry) => entry.sellerId
    )

    const sellerIdsToValidate = Array.from(
      new Set([...validatedData.allowedSellerIds, ...specialPricingSellerIds])
    )

    const [existingProduct, productVariants, category, sellers] =
      await Promise.all([
        // Check if product code already exists
        db.product.findFirst({
          where: { code: validatedData.code },
        }),

        // Validate that all selected product variants exist
        db.productVariant.findMany({
          where: {
            id: { in: validatedData.productVariantIds },
          },
        }),

        // Validate that the category exists
        db.category.findUnique({
          where: { id: validatedData.categoryId },
        }),

        // Validate all referenced sellers (allowed list and special pricing)
        sellerIdsToValidate.length > 0
          ? db.user.findMany({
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
              select: {
                id: true,
              },
            })
          : Promise.resolve([]),
      ])

    // Validate results
    if (existingProduct) {
      return {
        success: false,
        error: "Product code already exists",
      }
    }

    if (productVariants.length !== validatedData.productVariantIds.length) {
      return {
        success: false,
        error: "Some selected product variants do not exist",
      }
    }

    if (!category) {
      return {
        success: false,
        error: "Selected category does not exist",
      }
    }

    if (
      sellerIdsToValidate.length > 0 &&
      sellers.length !== sellerIdsToValidate.length
    ) {
      return {
        success: false,
        error: "Some selected sellers do not exist or are not valid sellers",
      }
    }

    // Create the product with variant assignments in a transaction
    const result = await db.$transaction(async (tx) => {
      // Create the product
      const product = await tx.product.create({
        data: {
          name: validatedData.name,
          code: validatedData.code,
          providerId: validatedData.providerId,
          categoryId: validatedData.categoryId,
          buyPrice: validatedData.buyPrice,
          sellingPrice: validatedData.sellingPrice,
          oldPrice: validatedData.oldPrice,
          posPrice: validatedData.posPrice,
          wareHousePrice: validatedData.wareHousePrice,
          images: validatedData.images.map((img) => img.url),
          video: validatedData.video?.[0]?.url,
          description: validatedData.description,
          ratingStars: validatedData.ratingStars,
          minimumSellerType: validatedData.minimumSellerType,
          variantType: validatedData.variantType,
          isPublic: validatedData.isPublic,
          status: "AVAILABLE",
          allowedSellerIds: validatedData.allowedSellerIds,
        },
      })

      // Create product variant assignments
      const variantAssignments = validatedData.productVariantIds.map(
        (variantId) => ({
          productId: product.id,
          productVariantId: variantId,
        })
      )

      await tx.productVariantAssignment.createMany({
        data: variantAssignments,
      })

      if (validatedData.specialSellerPricing.length > 0) {
        await tx.productSellerPrice.createMany({
          data: validatedData.specialSellerPricing.map((entry) => ({
            productId: product.id,
            sellerId: entry.sellerId,
            price: entry.price,
          })),
        })
      }

      return product
    })

    revalidateTag("products")
    revalidatePath("/dashboards/admin/products")

    return {
      success: true,
      data: result,
      message: "Product created successfully",
    }
  } catch (_error) {
    console.error("Error creating product:", _error)
    return {
      success: false,
      error: "Failed to create product",
    }
  }
}

// Server action wrapper for form submission
export async function createProductAction(input: CreateProductInput) {
  const result = await createProduct(input)

  // Don't redirect here, let the client handle it for better UX
  return result
}
