"use server"

import { unstable_cache } from "next/cache"

import type { StockValueView } from "../../_lib/price-utils"
import type {
  StockMovementHistory,
  WarehouseStockProduct,
  WarehouseWithStats,
} from "../types"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

import { calculateStockValue } from "../../_lib/price-utils"

// Get all warehouses with basic stats
export async function getWarehousesWithStats(
  role: StockValueView = "admin"
): Promise<WarehouseWithStats[]> {
  await requirePermission("stock:view")

  return await unstable_cache(
    async () => {
      const warehouses = await db.warehouse.findMany({
        where: {
          isActive: true,
          isSystem: false,
        },
        select: {
          id: true,
          name: true,
          address: true,
          city: true,
          isActive: true,
          managers: {
            select: {
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          stocks: {
            include: {
              productVariantAssignment: {
                include: {
                  product: {
                    select: {
                      buyPrice: true,
                      sellingPrice: true,
                      posPrice: true,
                      wareHousePrice: true,
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: { name: "asc" },
      })

      return warehouses.map((warehouse: any) => {
        const totalQuantity = warehouse.stocks.reduce(
          (sum: number, stock: any) => sum + stock.quantity,
          0
        )
        const reservedQuantity = warehouse.stocks.reduce(
          (sum: number, stock: any) => sum + stock.reservedQuantity,
          0
        )
        const availableQuantity = totalQuantity - reservedQuantity

        // Calculate total value based on user role
        const totalValue = calculateStockValue(warehouse.stocks, role)

        const lowStockCount = warehouse.stocks.filter(
          (stock: any) => stock.quantity > 0 && stock.quantity <= 5
        ).length

        const outOfStockCount = warehouse.stocks.filter(
          (stock: any) => stock.quantity === 0
        ).length

        const uniqueProducts = new Set(
          warehouse.stocks.map(
            (stock: any) => stock.productVariantAssignment.productId
          )
        ).size

        const firstManager = warehouse.managers[0]
        return {
          id: warehouse.id,
          name: warehouse.name,
          address: warehouse.address,
          city: warehouse.city,
          managerName: firstManager
            ? `${firstManager.firstName} ${firstManager.lastName}`
            : "No Manager",
          managerEmail: firstManager?.email ?? "",
          isActive: warehouse.isActive,
          stats: {
            totalProducts: uniqueProducts,
            totalVariants: warehouse.stocks.length,
            totalQuantity,
            availableQuantity,
            reservedQuantity,
            totalValue,
            lowStockCount,
            outOfStockCount,
          },
        }
      })
    },
    [`warehouses-with-stats-${role}`],
    {
      revalidate: 300, // 5 minutes
      tags: ["warehouses", "warehouse-stock"],
    }
  )()
}

// Get warehouse stock products with filtering and pagination
export async function getWarehouseStockProducts(params: {
  warehouseId: number
  search?: string
  category?: string
  stockLevel?: "all" | "in-stock" | "low-stock" | "out-of-stock"
  page?: string
  limit?: string
  sort?: string
  order?: "asc" | "desc"
}) {
  await requirePermission("stock:view")

  const {
    warehouseId,
    search,
    category,
    stockLevel,
    page = "1",
    limit = "20",
    sort = "name",
    order = "asc",
  } = params
  return await unstable_cache(
    async () => {
      const pageNum = parseInt(page)
      const limitNum = parseInt(limit)
      const offset = (pageNum - 1) * limitNum

      // Build where conditions
      const whereConditions: any = {
        warehouseId,
      }

      if (search) {
        whereConditions.productVariantAssignment = {
          product: {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { code: { contains: search, mode: "insensitive" } },
            ],
          },
        }
      }

      if (category) {
        whereConditions.productVariantAssignment = {
          ...whereConditions.productVariantAssignment,
          product: {
            ...whereConditions.productVariantAssignment?.product,
            category: {
              slug: category,
            },
          },
        }
      }

      // Stock level filters
      if (stockLevel !== "all") {
        switch (stockLevel) {
          case "out-of-stock":
            whereConditions.quantity = 0
            break
          case "low-stock":
            whereConditions.AND = [
              { quantity: { gt: 0 } },
              { quantity: { lte: 5 } },
            ]
            break
          case "in-stock":
            whereConditions.quantity = { gt: 5 }
            break
        }
      }

      // Get warehouse stocks with product data
      const stocks = await db.warehouseStock.findMany({
        where: whereConditions,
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
        orderBy:
          sort === "quantity"
            ? { quantity: order }
            : sort === "value"
              ? {
                  productVariantAssignment: {
                    product: { sellingPrice: order },
                  },
                }
              : { productVariantAssignment: { product: { [sort]: order } } },
      })

      // Group stocks by product to get unique products first
      const allProductsMap = new Map<number, any>()

      stocks.forEach((stock: any) => {
        const { productVariantAssignment } = stock
        const { product, productVariant } = productVariantAssignment

        if (!allProductsMap.has(product.id)) {
          allProductsMap.set(product.id, {
            id: product.id,
            name: product.name,
            code: product.code,
            categoryName: product.category.name,
            buyPrice: product.buyPrice,
            sellingPrice: product.sellingPrice,
            image: product.images?.[0],
            totalQuantity: 0,
            availableQuantity: 0,
            reservedQuantity: 0,
            variantCount: 0,
            variants: [],
          })
        }

        const productData = allProductsMap.get(product.id)
        productData.totalQuantity += stock.quantity
        productData.availableQuantity += stock.quantity - stock.reservedQuantity
        productData.reservedQuantity += stock.reservedQuantity
        productData.variantCount += 1

        // Add variant information
        productData.variants.push({
          variantAssignmentId: productVariantAssignment.id,
          variantId: productVariant.id,
          variantName: productVariant.name,
          sku: productVariant.sku,
          colorName: productVariant.color?.name,
          colorHex: productVariant.color?.hexCode || undefined,
          sizeName: productVariant.size?.name,
          customType: productVariant.customType?.name,
          customValue: productVariant.customValue,
          quantity: stock.quantity,
          reservedQuantity: stock.reservedQuantity,
          availableQuantity: stock.quantity - stock.reservedQuantity,
          lastMovementAt: stock.updatedAt,
        })
      })

      // Get all unique products and apply pagination
      const allProducts: WarehouseStockProduct[] = Array.from(
        allProductsMap.values()
      )

      // Sort products if needed
      if (sort === "name") {
        allProducts.sort((a, b) =>
          order === "asc"
            ? a.name.localeCompare(b.name)
            : b.name.localeCompare(a.name)
        )
      } else if (sort === "quantity") {
        allProducts.sort((a, b) =>
          order === "asc"
            ? a.totalQuantity - b.totalQuantity
            : b.totalQuantity - a.totalQuantity
        )
      } else if (sort === "value") {
        allProducts.sort((a, b) =>
          order === "asc"
            ? a.sellingPrice - b.sellingPrice
            : b.sellingPrice - a.sellingPrice
        )
      }

      // Apply pagination to the grouped products
      const totalProductCount = allProducts.length
      const paginatedProducts = allProducts.slice(offset, offset + limitNum)

      return {
        products: paginatedProducts,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total: totalProductCount,
          totalPages: Math.ceil(totalProductCount / limitNum),
        },
      }
    },
    [
      `warehouse-stock-${warehouseId}-${JSON.stringify({ search, category, stockLevel, page, limit, sort, order })}`,
    ],
    {
      revalidate: 60, // 1 minute for stock data
      tags: ["warehouse-stock", `warehouse-${warehouseId}`],
    }
  )()
}

// Get categories for filtering
export async function getCategories() {
  await requirePermission("stock:view")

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
    ["categories"],
    {
      revalidate: 3600, // 1 hour
      tags: ["categories"],
    }
  )()
}

// Get detailed warehouse information
export async function getWarehouseById(warehouseId: number) {
  await requirePermission("stock:view")

  return await unstable_cache(
    async () => {
      return await db.warehouse.findUnique({
        where: { id: warehouseId },
        include: {
          managers: {
            select: {
              firstName: true,
              lastName: true,
              email: true,
              phone: true,
            },
          },
        },
      })
    },
    [`warehouse-${warehouseId}`],
    {
      revalidate: 300, // 5 minutes
      tags: ["warehouses", `warehouse-${warehouseId}`],
    }
  )()
}

// Get stock movement history for a warehouse
export async function getWarehouseStockHistory(
  warehouseId: number,
  page = 1,
  limit = 20
): Promise<{ movements: StockMovementHistory[]; pagination: any }> {
  await requirePermission("stock:view")

  return await unstable_cache(
    async () => {
      const offset = (page - 1) * limit

      const movements = await db.stockMovement.findMany({
        where: {
          OR: [
            { fromWarehouseId: warehouseId },
            { toWarehouseId: warehouseId },
          ],
        },
        include: {
          user: {
            select: {
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          productVariantAssignment: {
            include: {
              product: {
                select: {
                  name: true,
                  code: true,
                },
              },
              productVariant: {
                select: {
                  name: true,
                  sku: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: offset,
        take: limit,
      })

      const totalCount = await db.stockMovement.count({
        where: {
          OR: [
            { fromWarehouseId: warehouseId },
            { toWarehouseId: warehouseId },
          ],
        },
      })

      const formattedMovements: StockMovementHistory[] = movements.map(
        (movement: any) => ({
          id: movement.id,
          type: movement.type as any,
          quantity: movement.quantity,
          fromLocation: movement.fromLocation || undefined,
          toLocation: movement.toLocation || undefined,
          notes: movement.notes || undefined,
          user: movement.user,
          createdAt: movement.createdAt,
        })
      )

      return {
        movements: formattedMovements,
        pagination: {
          page,
          limit,
          total: totalCount,
          totalPages: Math.ceil(totalCount / limit),
        },
      }
    },
    [`warehouse-stock-history-${warehouseId}-${page}-${limit}`],
    {
      revalidate: 300, // 5 minutes
      tags: ["stock-movements", `warehouse-${warehouseId}`],
    }
  )()
}
