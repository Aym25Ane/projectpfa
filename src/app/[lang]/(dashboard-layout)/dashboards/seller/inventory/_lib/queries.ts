"use server"

import { unstable_cache } from "next/cache"
import { db } from "@/lib/prisma"
import type { 
  WarehouseForSeller, 
  SellerInventoryProduct
} from "../types"

// Get warehouses optimized for seller view (showing selling price as their cost)
export async function getWarehousesForSeller(): Promise<WarehouseForSeller[]> {
  return await unstable_cache(
    async () => {
      const warehouses = await db.warehouse.findMany({
        where: { isActive: true },
        include: {
          manager: {
            select: {
              firstName: true,
              lastName: true,
              email: true,
            }
          },
          stocks: {
            include: {
              productVariantAssignment: {
                include: {
                  product: {
                    select: {
                      buyPrice: true,
                      sellingPrice: true, // This is what seller pays
                      affiliatePrice: true,
                      wareHousePrice: true,
                    }
                  }
                }
              }
            }
          }
        },
        orderBy: { name: 'asc' }
      })

      return warehouses.map((warehouse: any) => {
        const totalQuantity = warehouse.stocks.reduce((sum: number, stock: any) => sum + stock.quantity, 0)
        const reservedQuantity = warehouse.stocks.reduce((sum: number, stock: any) => sum + stock.reservedQuantity, 0)
        const availableQuantity = totalQuantity - reservedQuantity
        
        // Calculate total inventory value based on selling price (what seller pays)
        const totalInventoryValue = warehouse.stocks.reduce((sum: number, stock: any) => {
          return sum + (stock.quantity * stock.productVariantAssignment.product.sellingPrice)
        }, 0)

        const lowStockCount = warehouse.stocks.filter((stock: any) => 
          stock.quantity > 0 && stock.quantity <= 5
        ).length

        const outOfStockCount = warehouse.stocks.filter((stock: any) => 
          stock.quantity === 0
        ).length

        const uniqueProducts = new Set(warehouse.stocks.map((stock: any) => 
          stock.productVariantAssignment.productId
        )).size

        return {
          id: warehouse.id,
          name: warehouse.name,
          address: warehouse.address,
          city: warehouse.city,
          managerName: `${warehouse.manager.firstName} ${warehouse.manager.lastName}`,
          managerEmail: warehouse.manager.email,
          isActive: warehouse.isActive,
          stats: {
            totalProducts: uniqueProducts,
            totalVariants: warehouse.stocks.length,
            totalQuantity,
            availableQuantity,
            reservedQuantity,
            totalInventoryValue, // Based on selling price
            lowStockCount,
            outOfStockCount,
          }
        }
      })
    },
    [`seller-warehouses`],
    {
      revalidate: 300, // 5 minutes
      tags: ["warehouses", "seller-inventory"]
    }
  )()
}

// Get warehouse inventory products for seller with filtering and pagination
export async function getSellerInventoryProducts(params: {
  warehouseId: number
  search?: string
  category?: string
  stockLevel?: 'all' | 'in-stock' | 'low-stock' | 'out-of-stock'
  page?: string
  limit?: string
  sort?: string
  order?: 'asc' | 'desc'
}) {
  const {
    warehouseId,
    search,
    category,
    stockLevel,
    page = '1',
    limit = '20',
    sort = 'name',
    order = 'asc'
  } = params
  
  return await unstable_cache(
    async () => {
      const pageNum = parseInt(page)
      const limitNum = parseInt(limit)

      // Build where conditions
      const whereConditions: any = {
        warehouseId,
      }

      if (search) {
        whereConditions.productVariantAssignment = {
          product: {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { code: { contains: search, mode: 'insensitive' } },
            ]
          }
        }
      }

      if (category) {
        whereConditions.productVariantAssignment = {
          ...whereConditions.productVariantAssignment,
          product: {
            ...whereConditions.productVariantAssignment?.product,
            category: {
              slug: category
            }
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

      // FIXED: First get unique product IDs that match our criteria
      const productsQuery = await db.warehouseStock.findMany({
        where: whereConditions,
        select: {
          productVariantAssignment: {
            select: {
              productId: true,
              product: {
                select: {
                  id: true,
                  name: true,
                }
              }
            }
          }
        },
        distinct: ['productVariantAssignmentId'],
      })

      // Extract unique product IDs
      const uniqueProductIds = Array.from(
        new Set(productsQuery.map(p => p.productVariantAssignment.productId))
      )

      // Apply pagination to unique products
      const offset = (pageNum - 1) * limitNum
      const paginatedProductIds = uniqueProductIds
        .sort() // Ensure consistent ordering
        .slice(offset, offset + limitNum)

      // Now get all stocks for these paginated products
      const stocks = await db.warehouseStock.findMany({
        where: {
          ...whereConditions,
          productVariantAssignment: {
            ...whereConditions.productVariantAssignment,
            productId: {
              in: paginatedProductIds
            }
          }
        },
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
          ? { quantity: order }
          : sort === 'price'
          ? { productVariantAssignment: { product: { sellingPrice: order } } }
          : { productVariantAssignment: { product: { [sort]: order } } },
      })

      // Get total unique products count for pagination
      const totalCount = uniqueProductIds.length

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
            buyPrice: product.buyPrice,
            sellingPrice: product.sellingPrice, // What seller pays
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

      const products: SellerInventoryProduct[] = Array.from(productMap.values())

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
    [`seller-inventory-${warehouseId}-${JSON.stringify({ search, category, stockLevel, page, limit, sort, order })}`],
    {
      revalidate: 60, // 1 minute for stock data
      tags: ["seller-inventory", `warehouse-${warehouseId}`]
    }
  )()
}

// Get categories for filtering
export async function getInventoryCategories() {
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
    ["inventory-categories"],
    {
      revalidate: 3600, // 1 hour
      tags: ["categories"]
    }
  )()
}
