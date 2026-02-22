"use server"

import { unstable_cache } from "next/cache"
// Import existing query functions
import { getMainStockProducts } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/stock/main/_lib/queries"
import {
  getWarehouseStockProducts,
  getWarehousesWithStats,
} from "@/app/[lang]/(dashboard-layout)/dashboards/admin/stock/warehouses/_lib/queries"
import { auth } from "@/auth"

import type { ProductStockForRequest, StockSource } from "../types"
import type {
  GetProductVariantsForRequestSchema,
  GetStockForRequestSchema,
  QRCodeStockRequestSchema,
} from "./validations"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

// Get current user's warehouse (for warehouse managers)
export async function getCurrentUserWarehouse() {
  await requirePermission("stock-requests:view")

  const session = await auth()
  if (!session?.user?.id) {
    throw new Error("Not authenticated")
  }

  // Pass the user ID to the cached function instead of accessing auth inside cache
  return await getCurrentUserWarehouseById(session.user.id)
}

// Internal cached function that takes userId as parameter
async function getCurrentUserWarehouseById(userId: string) {
  return await unstable_cache(
    async (managerId: string) => {
      const warehouse = await db.warehouse.findFirst({
        where: {
          managers: {
            some: { id: managerId },
          },
        },
        include: {
          managers: {
            select: {
              firstName: true,
              lastName: true,
            },
          },
          stocks: {
            include: {
              productVariantAssignment: {
                include: {
                  product: true,
                },
              },
            },
          },
        },
      })

      if (!warehouse) {
        return null
      }

      // Calculate total unique products
      const uniqueProducts = new Set(
        warehouse.stocks.map(
          (stock: any) => stock.productVariantAssignment.productId
        )
      ).size

      // Get first manager name for display
      const firstManager = warehouse.managers[0]
      const managerName = firstManager
        ? `${firstManager.firstName} ${firstManager.lastName}`
        : "No Manager"

      return {
        id: warehouse.id,
        name: warehouse.name,
        city: warehouse.city,
        address: warehouse.address,
        managerName,
        totalProducts: uniqueProducts,
        isActive: warehouse.isActive,
      }
    },
    [`current-user-warehouse-${userId}`],
    {
      revalidate: 300, // 5 minutes
      tags: ["warehouses", `user-${userId}`],
    }
  )(userId)
}

// Get available stock sources for requests
export async function getAvailableStockSources(): Promise<StockSource[]> {
  await requirePermission("stock-requests:view")

  // Get current user session outside of cache
  const session = await auth()
  const currentWarehouse = session?.user?.id
    ? await getCurrentUserWarehouseById(session.user.id)
    : null

  return await unstable_cache(
    async (currentWarehouseId?: number) => {
      const sources: StockSource[] = []

      const mainStockProducts = await db.mainStock.groupBy({
        by: ["productVariantAssignmentId"],
      })

      sources.push({
        type: "MAIN_STOCK",
        name: "Main Stock",
        description: "Central inventory managed by admin",
        totalProducts: mainStockProducts.length,
        isAvailable: mainStockProducts.length > 0,
      })

      // Get other warehouses (reuse existing function)
      const warehouses = await getWarehousesWithStats("warehouse")

      warehouses.forEach((warehouse: any) => {
        // Don't include current user's warehouse
        if (currentWarehouseId && warehouse.id === currentWarehouseId) {
          return
        }

        sources.push({
          type: "WAREHOUSE",
          id: warehouse.id,
          name: warehouse.name,
          description: `${warehouse.city} - Managed by ${warehouse.managerName}`,
          totalProducts: warehouse.stats.totalProducts,
          isAvailable: warehouse.stats.totalProducts > 0,
        })
      })

      return sources
    },
    [`available-stock-sources-${currentWarehouse?.id || "none"}`],
    {
      revalidate: 300, // 5 minutes
      tags: ["warehouses", "main-stock"],
    }
  )(currentWarehouse?.id)
}

// Get products from selected stock source (reuses existing queries)
export async function getProductsForStockRequest(
  input: GetStockForRequestSchema
) {
  await requirePermission("stock-requests:view")

  return await unstable_cache(
    async () => {
      if (input.sourceType === "MAIN_STOCK") {
        // Reuse main stock query
        const result = await getMainStockProducts({
          search: input.search,
          category: input.category ? [input.category] : undefined,
          page: input.page,
          perPage: input.limit,
          sort: input.sort ? [`${input.sort}.${input.order}`] : [],
        })

        // Transform to stock request format
        const products: ProductStockForRequest[] = result.data.map(
          (product: any) => ({
            id: product.id,
            name: product.name,
            code: product.code,
            categoryName: product.categoryName,
            buyPrice: product.variants[0]?.buyPrice || 0,
            image: product.image,
            totalQuantity: product.totalQuantity,
            availableQuantity: product.availableQuantity,
            variantCount: product.variantCount,
          })
        )

        return {
          products,
          pagination: {
            page: result.page,
            limit: result.perPage,
            total: result.total,
            totalPages: result.pageCount,
          },
        }
      } else if (input.sourceType === "WAREHOUSE" && input.sourceWarehouseId) {
        // Reuse warehouse stock query
        const result = await getWarehouseStockProducts({
          warehouseId: input.sourceWarehouseId,
          search: input.search,
          category: input.category,
          stockLevel: "all", // Show all stock levels
          page: input.page.toString(),
          limit: input.limit.toString(),
          sort: input.sort,
          order: input.order,
        })

        // Transform to stock request format
        const products: ProductStockForRequest[] = result.products.map(
          (product: any) => ({
            id: product.id,
            name: product.name,
            code: product.code,
            categoryName: product.categoryName,
            buyPrice: product.buyPrice,
            image: product.image,
            totalQuantity: product.totalQuantity,
            availableQuantity: product.availableQuantity,
            variantCount: product.variantCount,
          })
        )

        return {
          products,
          pagination: result.pagination,
        }
      } else {
        throw new Error("Invalid source type or missing warehouse ID")
      }
    },
    [`stock-request-products-${JSON.stringify(input)}`],
    {
      revalidate: 60, // 1 minute for stock data
      tags: [
        "stock-request-products",
        `source-${input.sourceType}`,
        input.sourceWarehouseId
          ? `warehouse-${input.sourceWarehouseId}`
          : "main-stock",
      ],
    }
  )()
}

// Get product variants for stock request (from selected source)
export async function getProductVariantsForStockRequest(
  input: GetProductVariantsForRequestSchema
) {
  await requirePermission("stock-requests:view")

  return await unstable_cache(
    async () => {
      if (input.sourceType === "MAIN_STOCK") {
        // Get from main stock
        const stocks = await db.mainStock.findMany({
          where: {
            productVariantAssignment: {
              productId: input.productId,
              isActive: true,
            },
          },
          include: {
            productVariantAssignment: {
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
            },
          },
        })

        if (stocks.length === 0) {
          return null
        }

        const product = stocks[0].productVariantAssignment.product

        return {
          product: {
            id: product.id,
            name: product.name,
            code: product.code,
            categoryName: product.category.name,
            buyPrice: product.buyPrice,
            image: product.images?.[0],
          },
          variants: stocks.map((stock) => {
            const variant = stock.productVariantAssignment.productVariant
            let variantName = "Default"

            if (variant.color && variant.size) {
              variantName = `${variant.color.name} - ${variant.size.name}`
            } else if (variant.customType && variant.customValue) {
              variantName = `${variant.customType.name}: ${variant.customValue}`
            } else if (variant.name) {
              variantName = variant.name
            }

            return {
              variantAssignmentId: stock.productVariantAssignmentId,
              stockId: stock.id,
              variantName,
              sku: variant.sku,
              quantity: stock.quantity,
              reservedQuantity: stock.reservedQuantity,
              availableQuantity: stock.quantity - stock.reservedQuantity,
              isRequestable: stock.quantity - stock.reservedQuantity > 0,
              color: variant.color
                ? {
                    name: variant.color.name,
                    hexCode: variant.color.hexCode || undefined,
                  }
                : undefined,
              size: variant.size
                ? {
                    name: variant.size.name,
                  }
                : undefined,
            }
          }),
        }
      } else if (input.sourceType === "WAREHOUSE" && input.sourceWarehouseId) {
        // Get from warehouse stock
        const stocks = await db.warehouseStock.findMany({
          where: {
            warehouseId: input.sourceWarehouseId,
            productVariantAssignment: {
              productId: input.productId,
              isActive: true,
            },
          },
          include: {
            productVariantAssignment: {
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
            },
          },
        })

        if (stocks.length === 0) {
          return null
        }

        const product = stocks[0].productVariantAssignment.product

        return {
          product: {
            id: product.id,
            name: product.name,
            code: product.code,
            categoryName: product.category.name,
            buyPrice: product.buyPrice,
            image: product.images?.[0],
          },
          variants: stocks.map((stock) => {
            const variant = stock.productVariantAssignment.productVariant
            let variantName = "Default"

            if (variant.color && variant.size) {
              variantName = `${variant.color.name} - ${variant.size.name}`
            } else if (variant.customType && variant.customValue) {
              variantName = `${variant.customType.name}: ${variant.customValue}`
            } else if (variant.name) {
              variantName = variant.name
            }

            return {
              variantAssignmentId: stock.productVariantAssignmentId,
              stockId: stock.id,
              variantName,
              sku: variant.sku,
              quantity: stock.quantity,
              reservedQuantity: stock.reservedQuantity,
              availableQuantity: stock.quantity - stock.reservedQuantity,
              isRequestable: stock.quantity - stock.reservedQuantity > 0,
              color: variant.color
                ? {
                    name: variant.color.name,
                    hexCode: variant.color.hexCode || undefined,
                  }
                : undefined,
              size: variant.size
                ? {
                    name: variant.size.name,
                  }
                : undefined,
            }
          }),
        }
      } else {
        throw new Error("Invalid source type or missing warehouse ID")
      }
    },
    [
      `stock-request-variants-${input.productId}-${input.sourceType}-${input.sourceWarehouseId || "main"}`,
    ],
    {
      revalidate: 30, // 30 seconds for real-time stock
      tags: [
        "stock-request-variants",
        `product-${input.productId}`,
        input.sourceWarehouseId
          ? `warehouse-${input.sourceWarehouseId}`
          : "main-stock",
      ],
    }
  )()
}

// Get product by QR code for stock request
export async function getProductByQRCodeForStockRequest(
  input: QRCodeStockRequestSchema
) {
  await requirePermission("stock-requests:view")

  return await unstable_cache(
    async () => {
      // Parse QR code format: PRODUCTCODE-VARIANTID-ASSIGNMENTID
      const parts = input.qrCode.split("-")
      if (parts.length !== 3) {
        return null
      }

      const [productCode, variantId, assignmentId] = parts
      const variantIdNum = parseInt(variantId)
      const assignmentIdNum = parseInt(assignmentId)

      if (isNaN(variantIdNum) || isNaN(assignmentIdNum)) {
        return null
      }

      if (input.sourceType === "MAIN_STOCK") {
        // Get from main stock
        const mainStock = await db.mainStock.findFirst({
          where: {
            productVariantAssignmentId: assignmentIdNum,
          },
          include: {
            productVariantAssignment: {
              include: {
                product: true,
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

        if (!mainStock) return null

        const { productVariantAssignment } = mainStock
        const { product, productVariant } = productVariantAssignment

        // Verify QR code matches
        if (
          product.code !== productCode ||
          productVariant.id !== variantIdNum
        ) {
          return null
        }

        // Check availability
        const availableStock = mainStock.quantity - mainStock.reservedQuantity
        if (availableStock <= 0 || !productVariantAssignment.isActive) {
          return null
        }

        return {
          stock: mainStock,
          assignment: productVariantAssignment,
          product,
          variant: productVariant,
        }
      } else if (input.sourceType === "WAREHOUSE" && input.sourceWarehouseId) {
        // Get from warehouse stock
        const warehouseStock = await db.warehouseStock.findFirst({
          where: {
            warehouseId: input.sourceWarehouseId,
            productVariantAssignmentId: assignmentIdNum,
          },
          include: {
            productVariantAssignment: {
              include: {
                product: true,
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

        if (!warehouseStock) return null

        const { productVariantAssignment } = warehouseStock
        const { product, productVariant } = productVariantAssignment

        // Verify QR code matches
        if (
          product.code !== productCode ||
          productVariant.id !== variantIdNum
        ) {
          return null
        }

        // Check availability
        const availableStock =
          warehouseStock.quantity - warehouseStock.reservedQuantity
        if (availableStock <= 0 || !productVariantAssignment.isActive) {
          return null
        }

        return {
          stock: warehouseStock,
          assignment: productVariantAssignment,
          product,
          variant: productVariant,
        }
      }

      return null
    },
    [
      `qr-stock-request-${input.qrCode}-${input.sourceType}-${input.sourceWarehouseId || "main"}`,
    ],
    {
      revalidate: 30, // 30 seconds for real-time stock
      tags: [
        "qr-codes",
        "stock-request-qr",
        input.sourceWarehouseId
          ? `warehouse-${input.sourceWarehouseId}`
          : "main-stock",
      ],
    }
  )()
}

// Get categories for filtering (reuse existing)
export async function getCategoriesForStockRequest() {
  await requirePermission("stock-requests:view")

  return await unstable_cache(
    async () => {
      return await db.category.findMany({
        select: {
          id: true,
          name: true,
          slug: true,
        },
        orderBy: { name: "asc" },
      })
    },
    ["categories-stock-request"],
    {
      revalidate: 3600, // 1 hour
      tags: ["categories"],
    }
  )()
}
