"use server"

import type { UserRole } from "../../_lib/price-utils"
import type {
  MainStockProductsResult,
  ProductStockOverview,
  ProductVariantStock,
  StockStatistics,
  StockStatus,
} from "../types"
import type { GetMainStockSchema, GetProductStockSchema } from "./validations"

import { requirePermission } from "@/lib/authorize"
import { getMainWarehouseId } from "@/lib/main-warehouse"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

import { getPriceForRole } from "../../_lib/price-utils"

// Utility function to determine stock status
function getStockStatus(quantity: number, reserved: number = 0): StockStatus {
  const available = quantity - reserved
  if (available <= 0) return "OUT_OF_STOCK"
  if (available <= 10) return "LOW_STOCK" // Configurable threshold
  return "IN_STOCK"
}

// Get main stock statistics
export async function getMainStockStatistics(role: UserRole = "admin") {
  await requirePermission("stock:view")

  return await unstable_cache(
    async () => {
      try {
        const mainWarehouseId = await getMainWarehouseId()

        // Get all main stock with basic aggregations
        const stockAggregation = await db.warehouseStock.aggregate({
          where: {
            warehouseId: mainWarehouseId,
          },
          _sum: {
            quantity: true,
            reservedQuantity: true,
          },
          _count: {
            id: true,
          },
        })

        // Get unique products count
        const uniqueProducts = await db.warehouseStock.groupBy({
          where: {
            warehouseId: mainWarehouseId,
          },
          by: ["productVariantAssignmentId"],
        })
        const productsCount = uniqueProducts.length

        // Get stock with detailed info for status calculation
        const stockWithProducts = await db.warehouseStock.findMany({
          where: {
            warehouseId: mainWarehouseId,
          },
          include: {
            productVariantAssignment: {
              include: {
                product: {
                  select: {
                    buyPrice: true,
                    sellingPrice: true,
                    posPrice: true,
                    wareHousePrice: true,
                    categoryId: true,
                  },
                },
              },
            },
          },
        })

        // Calculate statistics
        let totalValue = 0
        let lowStockCount = 0
        let outOfStockCount = 0
        const categories = new Set<number>()

        stockWithProducts.forEach((stock) => {
          const price = getPriceForRole(
            stock.productVariantAssignment.product,
            role
          )
          totalValue += stock.quantity * price

          categories.add(stock.productVariantAssignment.product.categoryId)

          const status = getStockStatus(stock.quantity, stock.reservedQuantity)
          if (status === "LOW_STOCK") lowStockCount++
          if (status === "OUT_OF_STOCK") outOfStockCount++
        })

        const statistics: StockStatistics = {
          totalItems: stockAggregation._sum.quantity || 0,
          totalProducts: productsCount,
          lowStockProducts: lowStockCount,
          outOfStockProducts: outOfStockCount,
          totalValue,
          totalReserved: stockAggregation._sum.reservedQuantity || 0,
          categoriesCount: categories.size,
        }

        return statistics
      } catch (error) {
        console.error("Error fetching main stock statistics:", error)
        return {
          totalItems: 0,
          totalProducts: 0,
          lowStockProducts: 0,
          outOfStockProducts: 0,
          totalValue: 0,
          totalReserved: 0,
          categoriesCount: 0,
        } as StockStatistics
      }
    },
    [`main-stock-statistics-${role}`],
    {
      revalidate: 60, // 1 minute
      tags: ["main-stock", "main-stock-statistics"],
    }
  )()
}

// Get paginated main stock products overview
export async function getMainStockProducts(
  input: GetMainStockSchema
): Promise<MainStockProductsResult> {
  await requirePermission("stock:view")

  return await unstable_cache(
    async (): Promise<MainStockProductsResult> => {
      try {
        const mainWarehouseId = await getMainWarehouseId()

        const page =
          Number.isFinite(input.page) && input.page > 0 ? input.page : 1
        const perPageRaw =
          Number.isFinite(input.perPage) && input.perPage > 0
            ? input.perPage
            : 10
        const normalizedPage = Math.max(1, Math.floor(page))
        const normalizedPerPage = Math.max(1, Math.floor(perPageRaw))
        const perPage = Math.min(100, normalizedPerPage)

        // Build where clause
        const where: any = { warehouseId: mainWarehouseId }
        const filters: any[] = []

        // Search filter
        if (input.search) {
          filters.push({
            productVariantAssignment: {
              product: {
                OR: [
                  {
                    name: {
                      contains: input.search,
                      mode: "insensitive" as const,
                    },
                  },
                  {
                    code: {
                      contains: input.search,
                      mode: "insensitive" as const,
                    },
                  },
                ],
              },
            },
          })
        }

        // Category filter
        if (input.category && input.category.length > 0) {
          filters.push({
            productVariantAssignment: {
              product: {
                categoryId: {
                  in: input.category.map(Number).filter((id) => !isNaN(id)),
                },
              },
            },
          })
        }

        if (filters.length > 0) {
          where.AND = where.AND ? [...where.AND, ...filters] : filters
        }

        // Get stock data grouped by product
        const stockData = await db.warehouseStock.findMany({
          where,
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
          orderBy: {
            productVariantAssignment: {
              product: {
                name: "asc",
              },
            },
          },
        })

        // Group by product and calculate totals
        const productGroups = stockData.reduce(
          (acc, stock) => {
            const product = stock.productVariantAssignment.product
            const productId = product.id

            if (!acc[productId]) {
              acc[productId] = {
                product,
                stocks: [],
                totalQuantity: 0,
                totalReserved: 0,
                totalValue: 0,
              }
            }

            acc[productId].stocks.push(stock)
            acc[productId].totalQuantity += stock.quantity
            acc[productId].totalReserved += stock.reservedQuantity
            acc[productId].totalValue += stock.quantity * product.buyPrice

            return acc
          },
          {} as Record<number, any>
        )

        // Convert to ProductStockOverview array
        const allProducts: ProductStockOverview[] = Object.values(
          productGroups
        ).map((group: any) => {
          const { product, stocks, totalQuantity, totalReserved, totalValue } =
            group

          const variants: ProductVariantStock[] = stocks.map((stock: any) => {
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
              id: stock.id,
              variantAssignmentId: stock.productVariantAssignmentId,
              variantName,
              variantSku: variant.sku,
              quantity: stock.quantity,
              reservedQuantity: stock.reservedQuantity,
              availableQuantity: stock.quantity - stock.reservedQuantity, // the available quantity sometimes return a number bigger than the stock quantity , which means  the reserved quantity has a negative number .
              buyPrice: product.buyPrice,
              stockValue: stock.quantity * product.buyPrice,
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
          })

          const stockStatus = getStockStatus(totalQuantity, totalReserved)

          return {
            id: product.id,
            name: product.name,
            code: product.code,
            image: product.images[0] || "",
            categoryName: product.category.name,
            variantCount: variants.length,
            totalQuantity,
            totalReserved,
            availableQuantity: totalQuantity - totalReserved,
            stockStatus,
            totalValue,
            variants,
          }
        })

        // Apply status filter after grouping
        let filteredProducts = allProducts
        if (input.status && input.status.length > 0) {
          filteredProducts = allProducts.filter((product) =>
            input.status!.includes(product.stockStatus)
          )
        }

        // Apply sorting
        if (input.sort && input.sort.length > 0) {
          const sortItem = input.sort[0]
          const [field, direction] = sortItem.split(".")
          const desc = direction === "desc"

          filteredProducts.sort((a, b) => {
            let aValue: any = a[field as keyof ProductStockOverview]
            let bValue: any = b[field as keyof ProductStockOverview]

            if (field === "name" || field === "code") {
              aValue = aValue?.toString().toLowerCase() || ""
              bValue = bValue?.toString().toLowerCase() || ""
            }

            if (aValue < bValue) return desc ? 1 : -1
            if (aValue > bValue) return desc ? -1 : 1
            return 0
          })
        }

        // Apply pagination
        const total = filteredProducts.length
        const pageCount = total === 0 ? 0 : Math.ceil(total / perPage)
        const currentPage =
          pageCount === 0 ? 1 : Math.min(normalizedPage, pageCount)
        const offset = (currentPage - 1) * perPage
        const paginatedProducts = filteredProducts.slice(
          offset,
          offset + perPage
        )

        return {
          data: paginatedProducts,
          pageCount,
          total,
          page: currentPage,
          perPage,
        }
      } catch (error) {
        console.error("Error fetching main stock products:", error)
        return {
          data: [],
          pageCount: 0,
          total: 0,
          page: 1,
          perPage: 10,
        }
      }
    },
    [JSON.stringify(input)],
    {
      revalidate: 30, // 30 seconds
      tags: ["main-stock", "main-stock-products"],
    }
  )()
}

// Get detailed product stock information
export async function getProductStockDetails(input: GetProductStockSchema) {
  await requirePermission("stock:view")

  return await unstable_cache(
    async () => {
      try {
        const { productId } = input
        const mainWarehouseId = await getMainWarehouseId()

        // Get product basic info
        const product = await db.product.findUnique({
          where: { id: productId },
          include: {
            category: true,
          },
        })

        if (!product) {
          throw new Error("Product not found")
        }

        // Get all main stock for this product
        const stockData = await db.warehouseStock.findMany({
          where: {
            warehouseId: mainWarehouseId,
            productVariantAssignment: {
              productId,
            },
          },
          include: {
            productVariantAssignment: {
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
          orderBy: {
            productVariantAssignment: {
              productVariant: {
                name: "asc",
              },
            },
          },
        })

        // Calculate totals
        const totalQuantity = stockData.reduce(
          (sum, stock) => sum + stock.quantity,
          0
        )
        const totalReserved = stockData.reduce(
          (sum, stock) => sum + stock.reservedQuantity,
          0
        )
        const totalValue = stockData.reduce(
          (sum, stock) => sum + stock.quantity * product.buyPrice,
          0
        )

        // Format variants
        const variants: ProductVariantStock[] = stockData.map((stock) => {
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
            id: stock.id,
            variantAssignmentId: stock.productVariantAssignmentId,
            variantName,
            variantSku: variant.sku,
            quantity: stock.quantity,
            reservedQuantity: stock.reservedQuantity,
            availableQuantity: stock.quantity - stock.reservedQuantity,
            buyPrice: product.buyPrice,
            stockValue: stock.quantity * product.buyPrice,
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
        })

        return {
          product: {
            id: product.id,
            name: product.name,
            code: product.code,
            image: product.images[0] || "",
            description: product.description,
            categoryName: product.category.name,
            buyPrice: product.buyPrice,
          },
          mainWarehouseStock: {
            totalQuantity,
            totalReserved,
            availableQuantity: totalQuantity - totalReserved,
            totalValue,
          },
          variants,
        }
      } catch (error) {
        console.error("Error fetching product stock details:", error)
        throw error
      }
    },
    [`product-stock-${input.productId}`],
    {
      revalidate: 30, // 30 seconds
      tags: ["main-stock", `product-stock-${input.productId}`],
    }
  )()
}

// Get categories for filter dropdown
export async function getCategories() {
  await requirePermission("stock:view")

  return await unstable_cache(
    async () => {
      try {
        const categories = await db.category.findMany({
          select: {
            id: true,
            name: true,
            slug: true,
          },
          orderBy: {
            name: "asc",
          },
        })

        return categories
      } catch (error) {
        console.error("Error fetching categories:", error)
        return []
      }
    },
    ["categories"],
    {
      revalidate: 300, // 5 minutes
      tags: ["categories"],
    }
  )()
}
