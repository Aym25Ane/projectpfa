"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { db } from "@/lib/prisma"
import { createProductSchemaRefined } from "./validations"
import type { CreateProductInput } from "./validations"
import type { CreateProductResult } from "../types"

// Action result type
type ActionResult<T = unknown> = {
  success: boolean
  data?: T
  error?: string
  message?: string
}

// Create a new product
export async function createProduct(input: CreateProductInput): Promise<CreateProductResult> {
  try {
    const validatedData = createProductSchemaRefined.parse(input)

    // Batch all validation queries for better performance
    const [existingProduct, productVariants, category, sellers] = await Promise.all([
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
      
      // Validate sellers if not public (only if needed)
      (!validatedData.isPublic && validatedData.allowedSellerIds.length > 0) 
        ? db.user.findMany({
            where: {
              id: { in: validatedData.allowedSellerIds },
              userRoles: {
                some: {
                  role: {
                    name: {
                      in: ["seller", "affiliate", "warehouse_manager"],
                    },
                  },
                },
              },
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

    if (!validatedData.isPublic && validatedData.allowedSellerIds.length > 0 && 
        sellers.length !== validatedData.allowedSellerIds.length) {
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
          affiliatePrice: validatedData.affiliatePrice,
          wareHousePrice: validatedData.wareHousePrice,
          images: validatedData.images.map(img => img.url),
          video: validatedData.video?.[0]?.url,
          description: validatedData.description,
          minimumSellerType: validatedData.minimumSellerType,
          variantType: validatedData.variantType,
          isPublic: validatedData.isPublic,
          allowedSellerIds: validatedData.allowedSellerIds,
        },
      })

      // Create product variant assignments
      const variantAssignments = validatedData.productVariantIds.map(variantId => ({
        productId: product.id,
        productVariantId: variantId,
      }))

      await tx.productVariantAssignment.createMany({
        data: variantAssignments,
      })

      return product
    })

    // Revalidate the products page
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
