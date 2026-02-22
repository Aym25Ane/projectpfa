"use server"

import type { ProductDetailData } from "../types"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

export async function getProductById(id: number) {
  await requirePermission("products:view")

  return await unstable_cache(
    async (): Promise<ProductDetailData | null> => {
      try {
        const product = await db.product.findUnique({
          where: { id },
          include: {
            category: true,
            productVariantAssignments: {
              include: {
                productVariant: {
                  include: {
                    color: true,
                    size: true,
                    customType: true,
                  },
                },
                // Include assignment-level relationships
                mainStock: true,
                warehouseStocks: {
                  include: {
                    warehouse: true,
                  },
                },
                barcodes: true,
              },
            },
            barcodes: true,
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
            _count: {
              select: {
                productVariantAssignments: true,
                barcodes: true,
              },
            },
          },
        })

        if (!product) return null

        // Fetch provider details
        const provider = await db.user.findUnique({
          where: { id: product.providerId },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        })

        // Fetch allowed sellers details if the product is private
        let allowedSellers = null
        if (!product.isPublic && product.allowedSellerIds.length > 0) {
          allowedSellers = await db.user.findMany({
            where: {
              id: {
                in: product.allowedSellerIds,
              },
            },
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          })
        }

        return {
          ...product,
          provider,
          allowedSellers,
        } as ProductDetailData
      } catch (error) {
        console.error("Error fetching product detail", { id, error })
        throw error
      }
    },
    [`product-detail-${id}`],
    {
      revalidate: 10, // Cache for 10 seconds (more responsive)
      tags: [`product-${id}`, "products", "stock"],
    }
  )()
}

export async function getProductStockSummary(productId: number) {
  await requirePermission("products:view")

  try {
    const stockData = await db.productVariantAssignment.findMany({
      where: {
        productId,
        isActive: true,
      },
      include: {
        productVariant: {
          include: {
            color: true,
          },
        },
        barcodes: {
          where: {
            currentLocation: {
              in: ["MAIN_STOCK", "WAREHOUSE"],
            },
          },
        },
        mainStock: true,
        warehouseStocks: {
          include: {
            warehouse: true,
          },
        },
      },
    })

    // Calculate overall stock summary
    let totalStock = 0
    let totalReserved = 0
    let totalAvailable = 0
    let barcodeCount = 0
    const uniqueColors = new Set<string>()
    const uniqueWarehouses = new Set<number>()

    stockData.forEach((assignment) => {
      // Count main stock
      if (assignment.mainStock) {
        totalStock += assignment.mainStock.quantity
        totalReserved += assignment.mainStock.reservedQuantity || 0
      }

      // Count warehouse stocks
      assignment.warehouseStocks.forEach((warehouseStock) => {
        totalStock += warehouseStock.quantity
        totalReserved += warehouseStock.reservedQuantity || 0
        uniqueWarehouses.add(warehouseStock.warehouseId)
      })

      // Count barcodes
      barcodeCount += assignment.barcodes.length

      // Track unique colors
      if (assignment.productVariant.color?.name) {
        uniqueColors.add(assignment.productVariant.color.name)
      }
    })

    totalAvailable = totalStock - totalReserved

    return {
      totalStock,
      totalReserved,
      totalAvailable,
      variantCount: stockData.length,
      colorCount: uniqueColors.size,
      barcodeCount,
      warehouseCount: uniqueWarehouses.size,
    }
  } catch (error) {
    console.error("Error fetching stock summary:", error)
    return {
      totalStock: 0,
      totalReserved: 0,
      totalAvailable: 0,
      variantCount: 0,
      colorCount: 0,
      barcodeCount: 0,
      warehouseCount: 0,
    }
  }
}

export async function getProductVariantStockDetails(productId: number) {
  await requirePermission("products:view")

  try {
    const stockData = await db.productVariantAssignment.findMany({
      where: {
        productId,
        isActive: true,
      },
      include: {
        productVariant: true,
        barcodes: {
          where: {
            currentLocation: {
              in: ["MAIN_STOCK", "WAREHOUSE"],
            },
          },
        },
      },
    })

    const summary = stockData.map((assignment) => ({
      variantId: assignment.productVariant.id,
      variantName: assignment.productVariant.name,
      totalStock: assignment.barcodes.length,
      availableStock: assignment.barcodes.filter(
        (b: any) => b.currentLocation === "MAIN_STOCK"
      ).length,
      warehouseStock: assignment.barcodes.filter(
        (b: any) => b.currentLocation === "WAREHOUSE"
      ).length,
    }))

    return summary
  } catch (error) {
    console.error("Error fetching variant stock details:", error)
    return []
  }
}

export async function generateBarcodes(
  productId: number,
  variantId: number,
  quantity: number
) {
  await requirePermission("products:update")

  try {
    // Find the ProductVariantAssignment
    const productVariantAssignment =
      await db.productVariantAssignment.findFirst({
        where: {
          productId,
          productVariantId: variantId,
          isActive: true,
        },
        include: {
          product: true,
          productVariant: true,
        },
      })

    if (!productVariantAssignment) {
      return { success: false, error: "Product variant assignment not found" }
    }

    const { product, productVariant } = productVariantAssignment

    // Generate barcodes for the assignment
    const barcodes = []
    for (let i = 0; i < quantity; i++) {
      const timestamp = Date.now()
      const uniqueCode = `${product.code}-${productVariant.id}-${timestamp}-${i}`
      const barcodeData = {
        barcodeValue: uniqueCode,
        productId,
        productVariantAssignmentId: productVariantAssignment.id, // Use assignment ID
        currentLocation: "MAIN_STOCK" as const,
        trackingType: "STANDARD" as const,
      }
      barcodes.push(barcodeData)
    }

    await db.barcode.createMany({
      data: barcodes,
    })

    return {
      success: true,
      message: `Generated ${quantity} barcode(s) for ${product.name}`,
      barcodes: barcodes.length,
    }
  } catch (error) {
    console.error("Error generating barcodes:", error)
    return {
      success: false,
      error: "Failed to generate barcodes",
    }
  }
}
