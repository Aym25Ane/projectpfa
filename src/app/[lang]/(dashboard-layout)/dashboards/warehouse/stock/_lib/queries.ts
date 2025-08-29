"use server"

import { unstable_cache } from "next/cache"
import { db } from "@/lib/prisma"
import { auth } from "@/auth"
import type { 
  WarehouseStockProduct,
  StockMovementHistory,
  WarehouseStats,
  WarehouseStockSearchParams
} from "../types"

// Get warehouse managed by current user
export async function getCurrentManagedWarehouse() {
  const session = await auth()
  if (!session?.user?.id) {
    throw new Error("Unauthorized")
  }

  return await unstable_cache(
    async () => {
      const warehouse = await db.warehouse.findUnique({
        where: { 
          managerId: session.user.id,
          isActive: true 
        },
        select: {
          id: true,
          name: true,
          address: true,
          city: true,
          isActive: true,
          manager: {
            select: {
              firstName: true,
              lastName: true,
              email: true,
            }
          }
        }
      })

      return warehouse
    },
    [`managed-warehouse-${session.user.id}`],
    {
      revalidate: 300, // 5 minutes
      tags: ["warehouse-stock", `user-${session.user.id}`]
    }
  )()
}

// Get warehouse stock products with filtering and pagination for current manager's warehouse
export async function getMyWarehouseStockProducts(input: WarehouseStockSearchParams) {
  const session = await auth()
  if (!session?.user?.id) {
    throw new Error("Unauthorized")
  }

  // First get the user's managed warehouse
  const managedWarehouse = await getCurrentManagedWarehouse()
  if (!managedWarehouse) {
    throw new Error("No managed warehouse found")
  }

  const {
    search,
    category,
    stockLevel,
    page = '1',
    limit = '20',
    sort = 'name',
    order = 'asc'
  } = input

  return await unstable_cache(
    async () => {
      const pageNum = parseInt(page)
      const limitNum = parseInt(limit)
      const offset = (pageNum - 1) * limitNum

      // Build where conditions
      const whereConditions: any = {
        warehouseId: managedWarehouse.id,
      }

      // Build product filter conditions
      const productConditions: any[] = []
      
      if (search) {
        productConditions.push({
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { code: { contains: search, mode: 'insensitive' } },
            { 
              productVariantAssignments: {
                some: {
                  productVariant: {
                    OR: [
                      { sku: { contains: search, mode: 'insensitive' } },
                      { name: { contains: search, mode: 'insensitive' } },
                    ]
                  }
                }
              }
            }
          ]
        })
      }

      if (category && category !== 'all') {
        productConditions.push({
          category: {
            slug: category
          }
        })
      }

      // Apply product conditions if any
      if (productConditions.length > 0) {
        whereConditions.productVariantAssignment = {
          product: {
            AND: productConditions
          }
        }
      }

      // Stock level filters
      if (stockLevel !== 'all') {
        switch (stockLevel) {
          case 'out-of-stock':
            whereConditions.quantity = 0
            break
          case 'low-stock':
            whereConditions.AND = [
              { quantity: { gt: 0 } },
              { quantity: { lte: 5 } }
            ]
            break
          case 'in-stock':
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
                }
              },
              productVariant: {
                include: {
                  color: true,
                  size: true,
                  customType: true,
                }
              }
            }
          }
        },
        orderBy: sort === 'quantity' 
          ? { quantity: order as 'asc' | 'desc' }
          : sort === 'value'
          ? { productVariantAssignment: { product: { wareHousePrice: order as 'asc' | 'desc' } } }
          : sort === 'name'
          ? { productVariantAssignment: { product: { name: order as 'asc' | 'desc' } } }
          : sort === 'code'
          ? { productVariantAssignment: { product: { code: order as 'asc' | 'desc' } } }
          : { productVariantAssignment: { product: { name: 'asc' } } },
        skip: offset,
        take: limitNum,
      })

      // Get total count for pagination
      const totalCount = await db.warehouseStock.count({
        where: whereConditions,
      })

      // Group stocks by product
      const productMap = new Map<number, any>()

      stocks.forEach((stock: any) => {
        const { productVariantAssignment } = stock
        const { product, productVariant } = productVariantAssignment
        
        if (!productMap.has(product.id)) {
          productMap.set(product.id, {
            id: product.id,
            name: product.name,
            code: product.code,
            categoryName: product.category.name,
            wareHousePrice: product.wareHousePrice,
            image: product.images?.[0],
            totalQuantity: 0,
            availableQuantity: 0,
            reservedQuantity: 0,
            variantCount: 0,
            variants: []
          })
        }

        const productData = productMap.get(product.id)
        productData.totalQuantity += stock.quantity
        productData.availableQuantity += (stock.quantity - stock.reservedQuantity)
        productData.reservedQuantity += stock.reservedQuantity
        productData.variantCount += 1

        // Add variant information
        productData.variants.push({
          variantAssignmentId: productVariantAssignment.id,
          variantId: productVariant.id,
          variantName: productVariant.name,
          sku: productVariant.sku,
          colorName: productVariant.color?.name,
          sizeName: productVariant.size?.name,
          customType: productVariant.customType?.name,
          customValue: productVariant.customValue,
          quantity: stock.quantity,
          reservedQuantity: stock.reservedQuantity,
          availableQuantity: stock.quantity - stock.reservedQuantity,
          lastMovementAt: stock.updatedAt,
        })
      })

      const products: WarehouseStockProduct[] = Array.from(productMap.values())

      return {
        products,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total: totalCount,
          totalPages: Math.ceil(totalCount / limitNum),
        }
      }
    },
    [`my-warehouse-stock-${managedWarehouse.id}-${JSON.stringify(input)}`],
    {
      revalidate: 60, // 1 minute for stock data
      tags: ["warehouse-stock", `warehouse-${managedWarehouse.id}`, `user-${session.user.id}`]
    }
  )()
}

// Get categories for filtering
export async function getCategories() {
  return await unstable_cache(
    async () => {
      return await db.category.findMany({
        select: {
          id: true,
          name: true,
          slug: true,
        },
        orderBy: { name: 'asc' }
      })
    },
    ["categories"],
    {
      revalidate: 3600, // 1 hour
      tags: ["categories"]
    }
  )()
}

// Get warehouse stats for current manager's warehouse
export async function getMyWarehouseStats(): Promise<WarehouseStats> {
  const session = await auth()
  if (!session?.user?.id) {
    throw new Error("Unauthorized")
  }

  const managedWarehouse = await getCurrentManagedWarehouse()
  if (!managedWarehouse) {
    throw new Error("No managed warehouse found")
  }

  return await unstable_cache(
    async () => {
      // Get stock summary in a single query
      const stockSummary = await db.warehouseStock.aggregate({
        where: { warehouseId: managedWarehouse.id },
        _sum: {
          quantity: true,
          reservedQuantity: true,
        },
        _count: {
          id: true,
        }
      })

      // Get low stock and out of stock counts efficiently
      const [lowStockCount, outOfStockCount, uniqueProductsCount] = await Promise.all([
        db.warehouseStock.count({
          where: {
            warehouseId: managedWarehouse.id,
            quantity: { gt: 0, lte: 5 }
          }
        }),
        db.warehouseStock.count({
          where: {
            warehouseId: managedWarehouse.id,
            quantity: 0
          }
        }),
        db.warehouseStock.groupBy({
          by: ['productVariantAssignmentId'],
          where: { warehouseId: managedWarehouse.id },
          _count: true
        })
      ])

      // Get total value (only warehouse selling price relevant for manager)
      const stockWithPrices = await db.warehouseStock.findMany({
        where: { 
          warehouseId: managedWarehouse.id,
          quantity: { gt: 0 }
        },
        select: {
          quantity: true,
          productVariantAssignment: {
            select: {
              product: {
                select: {
                  wareHousePrice: true,
                }
              }
            }
          }
        }
      })

      const totalValue = stockWithPrices.reduce((sum, stock) => 
        sum + (stock.quantity * stock.productVariantAssignment.product.wareHousePrice), 0
      )

      const totalQuantity = stockSummary._sum.quantity || 0
      const reservedQuantity = stockSummary._sum.reservedQuantity || 0
      const availableQuantity = totalQuantity - reservedQuantity

      return {
        totalProducts: uniqueProductsCount.length,
        totalVariants: stockSummary._count.id,
        totalQuantity,
        availableQuantity,
        reservedQuantity,
        totalValue,
        lowStockCount,
        outOfStockCount,
      }
    },
    [`my-warehouse-stats-${managedWarehouse.id}`],
    {
      revalidate: 180, // 3 minutes for faster updates
      tags: ["warehouse-stats", `warehouse-${managedWarehouse.id}`, `user-${session.user.id}`]
    }
  )()
}

// Get stock movement history for current manager's warehouse
export async function getMyWarehouseStockHistory(
  page = 1,
  limit = 20
): Promise<{ movements: StockMovementHistory[], pagination: any }> {
  const session = await auth()
  if (!session?.user?.id) {
    throw new Error("Unauthorized")
  }

  // First get the user's managed warehouse
  const managedWarehouse = await getCurrentManagedWarehouse()
  if (!managedWarehouse) {
    throw new Error("No managed warehouse found")
  }

  return await unstable_cache(
    async () => {
      const offset = (page - 1) * limit

      const movements = await db.stockMovement.findMany({
        where: {
          OR: [
            { fromWarehouseId: managedWarehouse.id },
            { toWarehouseId: managedWarehouse.id }
          ]
        },
        include: {
          user: {
            select: {
              firstName: true,
              lastName: true,
              email: true,
            }
          },
          productVariantAssignment: {
            include: {
              product: {
                select: {
                  name: true,
                  code: true,
                }
              },
              productVariant: {
                select: {
                  name: true,
                  sku: true,
                }
              }
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        skip: offset,
        take: limit,
      })

      const totalCount = await db.stockMovement.count({
        where: {
          OR: [
            { fromWarehouseId: managedWarehouse.id },
            { toWarehouseId: managedWarehouse.id }
          ]
        }
      })

      const formattedMovements: StockMovementHistory[] = movements.map((movement: any) => ({
        id: movement.id,
        type: movement.type as any,
        quantity: movement.quantity,
        fromLocation: movement.fromLocation || undefined,
        toLocation: movement.toLocation || undefined,
        notes: movement.notes || undefined,
        user: movement.user,
        createdAt: movement.createdAt,
      }))

      return {
        movements: formattedMovements,
        pagination: {
          page,
          limit,
          total: totalCount,
          totalPages: Math.ceil(totalCount / limit),
        }
      }
    },
    [`my-warehouse-stock-history-${managedWarehouse.id}-${page}-${limit}`],
    {
      revalidate: 300, // 5 minutes
      tags: ["stock-movements", `warehouse-${managedWarehouse.id}`, `user-${session.user.id}`]
    }
  )()
}
