"use server"

import { unstable_cache } from "next/cache"
import { auth } from "@/auth"

import type {
  AlertLevel,
  AlertProduct,
  AlertsSearchParams,
  AlertsSummary,
} from "../types"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

import { getCurrentManagedWarehouse } from "../../_lib/queries"

// Get warehouse stock alerts with filtering and pagination for current manager's warehouse
export async function getWarehouseStockAlerts(input: AlertsSearchParams) {
  await requirePermission("alerts:view")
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
    alertLevel,
    page = "1",
    limit = "20",
    sort = "name",
    order = "asc",
  } = input

  return await unstable_cache(
    async () => {
      const pageNum = parseInt(page)
      const limitNum = parseInt(limit)
      const offset = (pageNum - 1) * limitNum

      // Build where conditions for alerts
      const whereConditions: any = {
        warehouseId: managedWarehouse.id,
      }

      // Filter by alert level
      if (alertLevel !== "all") {
        switch (alertLevel) {
          case "out-of-stock":
            whereConditions.quantity = 0
            break
          case "low-stock":
            whereConditions.AND = [
              { quantity: { gt: 0 } },
              { quantity: { lte: 5 } },
            ]
            break
        }
      } else {
        // For 'all', only show items with alerts (0 stock or low stock)
        whereConditions.quantity = { lte: 5 }
      }

      // Build product filter conditions
      const productConditions: any[] = []

      if (search) {
        productConditions.push({
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { code: { contains: search, mode: "insensitive" } },
            {
              productVariantAssignments: {
                some: {
                  productVariant: {
                    OR: [
                      { sku: { contains: search, mode: "insensitive" } },
                      { name: { contains: search, mode: "insensitive" } },
                    ],
                  },
                },
              },
            },
          ],
        })
      }

      if (category && category !== "all") {
        productConditions.push({
          category: {
            slug: category,
          },
        })
      }

      // Apply product conditions if any
      if (productConditions.length > 0) {
        whereConditions.productVariantAssignment = {
          product: {
            AND: productConditions,
          },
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
            ? { quantity: order as "asc" | "desc" }
            : sort === "value"
              ? {
                  productVariantAssignment: {
                    product: { wareHousePrice: order as "asc" | "desc" },
                  },
                }
              : sort === "alertLevel"
                ? { quantity: "asc" } // Out of stock first, then low stock
                : sort === "name"
                  ? {
                      productVariantAssignment: {
                        product: { name: order as "asc" | "desc" },
                      },
                    }
                  : sort === "code"
                    ? {
                        productVariantAssignment: {
                          product: { code: order as "asc" | "desc" },
                        },
                      }
                    : {
                        productVariantAssignment: { product: { name: "asc" } },
                      },
        skip: offset,
        take: limitNum,
      })

      // Get total count for pagination
      const totalCount = await db.warehouseStock.count({
        where: whereConditions,
      })

      // Helper function to determine alert level
      const getAlertLevel = (quantity: number): AlertLevel => {
        if (quantity === 0) return "out-of-stock"
        if (quantity <= 5) return "low-stock"
        return "normal"
      }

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
            alertLevel: "normal" as AlertLevel,
            variants: [],
          })
        }

        const productData = productMap.get(product.id)
        productData.totalQuantity += stock.quantity
        productData.availableQuantity += stock.quantity - stock.reservedQuantity
        productData.reservedQuantity += stock.reservedQuantity

        // Add variant information with alert level
        const variantAlertLevel = getAlertLevel(stock.quantity)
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
          alertLevel: variantAlertLevel,
        })

        // Update product alert level to the most critical variant
        if (
          variantAlertLevel === "out-of-stock" ||
          (variantAlertLevel === "low-stock" &&
            productData.alertLevel !== "out-of-stock")
        ) {
          productData.alertLevel = variantAlertLevel
        }
      })

      const products: AlertProduct[] = Array.from(productMap.values())

      return {
        products,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total: totalCount,
          totalPages: Math.ceil(totalCount / limitNum),
        },
      }
    },
    [`warehouse-alerts-${managedWarehouse.id}-${JSON.stringify(input)}`],
    {
      revalidate: 30, // 30 seconds for alert data
      tags: [
        "warehouse-alerts",
        `warehouse-${managedWarehouse.id}`,
        `user-${session.user.id}`,
      ],
    }
  )()
}

// Get alerts summary for current manager's warehouse
export async function getWarehouseAlertsSummary() {
  await requirePermission("alerts:view")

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
      // Get all stock items for this warehouse
      const stocks = await db.warehouseStock.findMany({
        where: {
          warehouseId: managedWarehouse.id,
        },
        include: {
          productVariantAssignment: {
            include: {
              product: true,
            },
          },
        },
      })

      let totalProducts = 0
      let lowStockCount = 0
      let outOfStockCount = 0
      let criticalAlerts = 0
      let totalValue = 0
      const productIds = new Set<number>()

      stocks.forEach((stock: any) => {
        const { product } = stock.productVariantAssignment

        // Count unique products
        if (!productIds.has(product.id)) {
          productIds.add(product.id)
          totalProducts++
        }

        // Calculate value
        totalValue += stock.quantity * product.wareHousePrice

        // Count alerts
        if (stock.quantity === 0) {
          outOfStockCount++
          criticalAlerts++
        } else if (stock.quantity <= 5) {
          lowStockCount++
          if (stock.quantity <= 2) {
            criticalAlerts++
          }
        }
      })

      const summary: AlertsSummary = {
        totalProducts,
        lowStockCount,
        outOfStockCount,
        criticalAlerts,
        totalValue,
      }

      return summary
    },
    [`warehouse-alerts-summary-${managedWarehouse.id}`],
    {
      revalidate: 60, // 1 minute
      tags: [
        "warehouse-alerts",
        `warehouse-${managedWarehouse.id}`,
        `user-${session.user.id}`,
      ],
    }
  )()
}

// Get categories for filtering (reuse from stock page)
export async function getCategories() {
  await requirePermission("alerts:view")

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
