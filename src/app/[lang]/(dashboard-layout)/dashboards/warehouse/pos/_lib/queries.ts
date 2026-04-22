"use server"

import { auth } from "@/auth"

import type { ProductSearchParams } from "../types"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { hasPermission } from "@/lib/rbac"

// Get products available in the user's warehouse
export async function getWarehouseProducts(params: ProductSearchParams = {}) {
  await requirePermission("pos:access")

  try {
    const session = await auth()

    if (!session?.user?.id) {
      return {
        success: false,
        error: "Not authenticated",
      }
    }

    // Check if user is a warehouse manager
    const isManager = await hasPermission(
      session.user.id,
      "dashboard:warehouse:access"
    )
    if (!isManager) {
      return {
        success: false,
        error: "Insufficient permissions",
      }
    }

    // Get user's managed warehouse
    const userWarehouse = await db.user.findUnique({
      where: { id: session.user.id },
      include: { managedWarehouse: true },
    })

    if (!userWarehouse?.managedWarehouse) {
      return {
        success: false,
        error: "You are not assigned to manage any warehouse",
      }
    }

    // Build where clause for search and category filtering
    const where: any = {
      status: "AVAILABLE",
    }

    // Add search filter
    if (params.search) {
      where.OR = [
        { name: { contains: params.search, mode: "insensitive" } },
        { code: { contains: params.search, mode: "insensitive" } },
      ]
    }

    // Add category filter
    if (params.categoryId) {
      where.categoryId = params.categoryId
    }

    // Get products that have stock in this warehouse
    const products = await db.product.findMany({
      where,
      include: {
        category: true,
        productVariantAssignments: {
          where: {
            isActive: true,
            warehouseStocks: {
              some: {
                warehouseId: userWarehouse.managedWarehouse.id,
                quantity: {
                  gt: 0, // Only products with available stock
                },
              },
            },
          },
          include: {
            productVariant: {
              include: {
                color: true,
                size: true,
                customType: true,
              },
            },
            warehouseStocks: {
              where: {
                warehouseId: userWarehouse.managedWarehouse.id,
              },
              include: {
                warehouse: true,
              },
            },
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    })

    // Filter out products that have no variant assignments with stock
    const productsWithStock = products.filter(
      (product) => product.productVariantAssignments.length > 0
    )

    return {
      success: true,
      data: productsWithStock,
    }
  } catch (error) {
    console.error("Error fetching warehouse products:", error)
    return {
      success: false,
      error: "Failed to fetch products",
    }
  }
}

// Get all categories
export async function getCategories() {
  await requirePermission("pos:access")

  try {
    const categories = await db.category.findMany({
      orderBy: {
        name: "asc",
      },
    })

    return {
      success: true,
      data: categories,
    }
  } catch (error) {
    console.error("Error fetching categories:", error)
    return {
      success: false,
      error: "Failed to fetch categories",
    }
  }
}

// Get delivery fees for the warehouse
export async function getDeliveryFees() {
  await requirePermission("pos:access")

  try {
    const session = await auth()

    if (!session?.user?.id) {
      return {
        success: false,
        error: "Not authenticated",
      }
    }

    // Check if user is a warehouse manager
    const isManager = await hasPermission(
      session.user.id,
      "dashboard:warehouse:access"
    )
    if (!isManager) {
      return {
        success: false,
        error: "Insufficient permissions",
      }
    }

    // Get user's managed warehouse
    const userWarehouse = await db.user.findUnique({
      where: { id: session.user.id },
      include: { managedWarehouse: true },
    })

    if (!userWarehouse?.managedWarehouse) {
      return {
        success: false,
        error: "You are not assigned to manage any warehouse",
      }
    }

    const deliveryCompanyId = userWarehouse.managedWarehouse.deliveryCompanyId

    if (!deliveryCompanyId) {
      return {
        success: true,
        data: [],
      }
    }

    const deliveryFees = await db.deliveryFee.findMany({
      where: {
        companyId: deliveryCompanyId,
      },
      orderBy: {
        city: "asc",
      },
    })

    return {
      success: true,
      data: deliveryFees,
    }
  } catch (error) {
    console.error("Error fetching delivery fees:", error)
    return {
      success: false,
      error: "Failed to fetch delivery fees",
    }
  }
}
