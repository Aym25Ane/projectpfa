import type { TransferProduct, Warehouse } from "../types"
import type { TransferSearchParams } from "./validations"

import { requirePermission } from "@/lib/authorize"
import { getMainWarehouseId } from "@/lib/main-warehouse"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

// Get products available for transfer
export async function getTransferProducts(params: TransferSearchParams) {
  await requirePermission("stock:view")

  return await unstable_cache(
    async () => {
      try {
        const { search, category, page, perPage, lowStock, availableOnly } =
          params
        const offset = (page - 1) * perPage
        const mainWarehouseId = await getMainWarehouseId()

        console.log("Transfer query params:", params)

        // Build where clause for main warehouse stock query
        const where: any = {}
        const filters: any[] = []

        filters.push({ warehouseId: mainWarehouseId })

        // Search filter
        if (search) {
          filters.push({
            productVariantAssignment: {
              product: {
                OR: [
                  {
                    name: {
                      contains: search,
                      mode: "insensitive" as const,
                    },
                  },
                  {
                    code: {
                      contains: search,
                      mode: "insensitive" as const,
                    },
                  },
                ],
              },
            },
          })
        }

        // Category filter
        if (category && category !== "all") {
          filters.push({
            productVariantAssignment: {
              product: {
                category: {
                  name: { equals: category, mode: "insensitive" as const },
                },
              },
            },
          })
        }

        // Add product status filter to ensure we only get available products
        // Note: Main stock doesn't filter by status, so we shouldn't either
        // filters.push({
        //   productVariantAssignment: {
        //     product: {
        //       status: "AVAILABLE",
        //     },
        //   },
        // })

        if (filters.length > 0) {
          where.AND = filters
        }

        // Get stock data that has available inventory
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
                totalAvailable: 0,
              }
            }

            const availableQuantity = stock.quantity - stock.reservedQuantity

            acc[productId].stocks.push(stock)
            acc[productId].totalQuantity += stock.quantity
            acc[productId].totalReserved += stock.reservedQuantity
            acc[productId].totalAvailable += availableQuantity

            return acc
          },
          {} as Record<number, any>
        )

        // Convert to TransferProduct array and apply filters
        const allProducts: TransferProduct[] = Object.values(productGroups)
          .map((group: any) => {
            const { product, stocks } = group

            const variants = stocks
              .map((stock: any) => {
                const variant = stock.productVariantAssignment.productVariant
                const availableQuantity =
                  stock.quantity - stock.reservedQuantity

                let variantName = "Standard"
                let colorName = undefined
                let sizeName = undefined
                let customType = undefined
                let customValue = undefined
                let colorHex = undefined

                if (variant.color || variant.size) {
                  const parts = []
                  if (variant.color) {
                    parts.push(variant.color.name)
                    colorName = variant.color.name
                    colorHex = variant.color.hexCode || undefined
                  }
                  if (variant.size) {
                    parts.push(variant.size.name)
                    sizeName = variant.size.name
                  }
                  variantName = parts.join(" - ")
                } else if (variant.customType) {
                  variantName = `${variant.customType.name}: ${variant.customValue}`
                  customType = variant.customType.name
                  customValue = variant.customValue || undefined
                }

                return {
                  variantAssignmentId: stock.productVariantAssignmentId,
                  variantId: variant.id,
                  variantName,
                  colorName,
                  sizeName,
                  customType,
                  customValue,
                  availableQuantity,
                  reservedQuantity: stock.reservedQuantity,
                  colorHex,
                }
              })
              .filter((variant: any) => {
                // Apply availability filters at variant level
                if (availableOnly === "true" && variant.availableQuantity <= 0)
                  return false
                if (lowStock === "true" && variant.availableQuantity > 5)
                  return false
                return true
              })

            // Only include products that have available variants after filtering
            if (variants.length === 0) return null

            return {
              id: product.id,
              name: product.name,
              code: product.code,
              categoryName: product.category.name,
              buyPrice: product.buyPrice,
              image: product.images?.[0],
              totalAvailable: variants.reduce(
                (sum: number, v: any) => sum + v.availableQuantity,
                0
              ),
              totalReserved: variants.reduce(
                (sum: number, v: any) => sum + v.reservedQuantity,
                0
              ),
              variants,
            }
          })
          .filter((product): product is TransferProduct => product !== null)

        // Apply pagination
        const total = allProducts.length
        const paginatedProducts = allProducts.slice(offset, offset + perPage)
        const pageCount = Math.ceil(total / perPage)

        return {
          products: paginatedProducts,
          pagination: {
            page,
            perPage,
            total,
            pageCount,
          },
        }
      } catch (error) {
        console.error("Error fetching transfer products:", error)
        throw new Error("Failed to fetch transfer products")
      }
    },
    [JSON.stringify(params)],
    {
      revalidate: 60, // 1 minute
      tags: ["transfer-products", "main-stock"],
    }
  )()
}

// Get available warehouses
export async function getWarehouses() {
  await requirePermission("stock:view")

  return await unstable_cache(
    async () => {
      try {
        const warehouses = await db.warehouse.findMany({
          where: {
            isActive: true,
            isSystem: false,
          },
          include: {
            managers: {
              select: {
                firstName: true,
                lastName: true,
              },
            },
          },
          orderBy: {
            name: "asc",
          },
        })

        return warehouses.map((warehouse) => {
          const firstManager = warehouse.managers[0]
          const managerName = firstManager
            ? `${firstManager.firstName} ${firstManager.lastName}`
            : "No Manager"

          return {
            id: warehouse.id,
            name: warehouse.name,
            address: warehouse.address,
            city: warehouse.city,
            managerName,
            isActive: warehouse.isActive,
          }
        }) as Warehouse[]
      } catch (error) {
        console.error("Error fetching warehouses:", error)
        throw new Error("Failed to fetch warehouses")
      }
    },
    ["warehouses"],
    {
      revalidate: 300, // 5 minutes
      tags: ["warehouses"],
    }
  )()
}

// Get categories for filtering
export async function getTransferCategories() {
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
        throw new Error("Failed to fetch categories")
      }
    },
    ["transfer-categories"],
    {
      revalidate: 3600, // 1 hour
      tags: ["categories"],
    }
  )()
}

// Get product stock details for validation
export const getProductStockForTransfer = async (
  variantAssignmentId: number
) => {
  await requirePermission("stock:view")

  try {
    const mainWarehouseId = await getMainWarehouseId()

    const assignment = await db.productVariantAssignment.findUnique({
      where: {
        id: variantAssignmentId,
      },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        productVariant: {
          include: {
            color: true,
            size: true,
            customType: true,
          },
        },
        warehouseStocks: {
          where: {
            warehouseId: mainWarehouseId,
          },
          select: {
            quantity: true,
            reservedQuantity: true,
          },
          take: 1,
        },
      },
    })

    const mainWarehouseStock = assignment?.warehouseStocks[0]

    if (!assignment || !mainWarehouseStock) {
      return null
    }

    const stock = mainWarehouseStock
    const availableQuantity = stock.quantity - stock.reservedQuantity

    return {
      productId: assignment.product.id,
      productName: assignment.product.name,
      productCode: assignment.product.code,
      variantAssignmentId: assignment.id,
      availableQuantity,
      reservedQuantity: stock.reservedQuantity,
      totalQuantity: stock.quantity,
    }
  } catch (error) {
    console.error("Error fetching product stock for transfer:", error)
    return null
  }
}
