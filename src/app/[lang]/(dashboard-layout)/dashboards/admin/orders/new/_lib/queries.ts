"use server"

import { unstable_cache } from "next/cache"
import { auth } from "@/auth"

import type { Prisma } from "@prisma/client"
import type {
  CustomerWithHistory,
  ProductStockForOrder,
  WarehouseForOrder,
} from "../types"

import { requirePermission } from "@/lib/authorize"
import { evaluateForceConfirmRisk } from "@/lib/order-risk/engine"
import { db } from "@/lib/prisma"
import { getEffectiveSellerId } from "@/lib/data-scope"
import { hasPermission } from "@/lib/rbac"
import {
  buildProductVisibilityWhere,
  loadSellerVisibilityContext,
  loadSellerVisibilityContextBySellerId,
} from "@/lib/seller-visibility"

// Get warehouses available for order creation
export async function getWarehousesForOrder(options?: {
  sellerVisibleOnly?: boolean
}): Promise<WarehouseForOrder[]> {
  await requirePermission("orders:view")

  const sellerVisibleOnly = options?.sellerVisibleOnly ?? false

  return await unstable_cache(
    async () => {
      const warehouses = await db.warehouse.findMany({
        where: {
          isActive: true,
          isSystem: false,
          ...(sellerVisibleOnly ? { isVisibleToSeller: true } : {}),
        },
        include: {
          managers: {
            select: {
              firstName: true,
              lastName: true,
            },
          },
          stocks: {
            where: {
              quantity: { gt: 0 }, // Only warehouses with stock
            },
            include: {
              productVariantAssignment: {
                include: {
                  product: true,
                },
              },
            },
          },
        },
        orderBy: { name: "asc" },
      })

      return warehouses.map((warehouse: any) => {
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
      })
    },
    [`warehouses-for-order-${sellerVisibleOnly ? "seller" : "all"}`],
    {
      revalidate: 300, // 5 minutes
      tags: ["warehouses", "warehouse-stock"],
    }
  )()
}

// Get products available in a specific warehouse for order creation
export async function getWarehouseProductsForOrder(params: {
  warehouseId: number
  search?: string
  category?: string
  page?: number
  limit?: number
  sort?: string
  order?: "asc" | "desc"
}) {
  await requirePermission("orders:view")

  const {
    warehouseId,
    search,
    category,
    page = 1,
    limit = 20,
    sort = "name",
    order = "asc",
  } = params

  return await unstable_cache(
    async () => {
      // Get warehouse stocks with product data - FIXED: Group by product first, then limit
      const whereConditions: any = {
        warehouseId,
        quantity: { gt: 0 }, // Only show products with stock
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

      // First, get unique product IDs that match our criteria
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
                },
              },
            },
          },
        },
        distinct: ["productVariantAssignmentId"],
      })

      // Extract unique product IDs
      const uniqueProductIds = Array.from(
        new Set(productsQuery.map((p) => p.productVariantAssignment.productId))
      )

      // Apply pagination to unique products
      const offset = (page - 1) * limit
      const paginatedProductIds = uniqueProductIds
        .sort() // Ensure consistent ordering
        .slice(offset, offset + limit)

      // Now get all stocks for these paginated products
      const stocks = await db.warehouseStock.findMany({
        where: {
          ...whereConditions,
          productVariantAssignment: {
            ...whereConditions.productVariantAssignment,
            productId: {
              in: paginatedProductIds,
            },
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
        orderBy:
          sort === "stock"
            ? { quantity: order }
            : sort === "price"
              ? {
                  productVariantAssignment: {
                    product: { sellingPrice: order },
                  },
                }
              : { productVariantAssignment: { product: { [sort]: order } } },
      })

      // Get total unique products count for pagination
      const totalCount = uniqueProductIds.length

      // Group stocks by product - exactly like warehouse stock query
      const productMap = new Map<number, any>()

      stocks.forEach((stock: any) => {
        const { productVariantAssignment } = stock
        const { product } = productVariantAssignment

        if (!productMap.has(product.id)) {
          productMap.set(product.id, {
            id: product.id,
            name: product.name,
            code: product.code,
            categoryName: product.category.name,
            sellingPrice: product.sellingPrice,
            image: product.images?.[0],
            totalQuantity: 0,
            availableQuantity: 0,
            reservedQuantity: 0,
            variantCount: 0,
          })
        }

        const productData = productMap.get(product.id)
        productData.totalQuantity += stock.quantity
        productData.availableQuantity += stock.quantity - stock.reservedQuantity
        productData.reservedQuantity += stock.reservedQuantity
        productData.variantCount += 1
      })

      const products: ProductStockForOrder[] = Array.from(productMap.values())

      return {
        products,
        pagination: {
          page,
          limit,
          total: totalCount,
          totalPages: Math.ceil(totalCount / limit),
        },
      }
    },
    [
      `warehouse-products-order-${warehouseId}-${JSON.stringify({ search, category, page, limit, sort, order })}`,
    ],
    {
      revalidate: 60, // 1 minute for stock data
      tags: ["warehouse-stock", `warehouse-${warehouseId}`, "products"],
    }
  )()
}

// Get detailed product variants for order selection (for dialog)
export async function getProductVariantsForOrder(
  productId: number,
  warehouseId: number
) {
  await requirePermission("orders:view")

  return await unstable_cache(
    async () => {
      // Get warehouse stocks for this specific product
      const stocks = await db.warehouseStock.findMany({
        where: {
          warehouseId,
          productVariantAssignment: {
            productId,
            // Don't filter by isActive here - check in processing like warehouse stock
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

      const firstStock = stocks[0]
      const { product } = firstStock.productVariantAssignment

      // Build product data with variants
      const productData = {
        id: product.id,
        name: product.name,
        code: product.code,
        categoryName: product.category.name,
        sellingPrice: product.sellingPrice,
        image: product.images?.[0],
        totalQuantity: 0,
        availableQuantity: 0,
        reservedQuantity: 0,
        variantCount: 0,
        variants: [] as Array<{
          variantAssignmentId: number
          warehouseStockId: number
          variantId: number
          variantName: string
          sku: string
          colorName?: string
          colorHex?: string
          sizeName?: string
          sizeSortOrder?: number | null
          customType?: string
          customValue?: string
          quantity: number
          reservedQuantity: number
          availableQuantity: number
          isOrderable: boolean
        }>,
      }

      stocks.forEach((stock) => {
        const { productVariantAssignment } = stock
        const { productVariant } = productVariantAssignment

        productData.totalQuantity += stock.quantity
        productData.availableQuantity += stock.quantity - stock.reservedQuantity
        productData.reservedQuantity += stock.reservedQuantity
        productData.variantCount += 1

        const availableStock = stock.quantity - stock.reservedQuantity
        const isOrderable =
          availableStock > 0 && productVariantAssignment.isActive

        productData.variants.push({
          variantAssignmentId: productVariantAssignment.id,
          warehouseStockId: stock.id,
          variantId: productVariant.id,
          variantName: productVariant.name,
          sku: productVariant.sku,
          colorName: productVariant.color?.name,
          colorHex: productVariant.color?.hexCode || undefined,
          sizeName: productVariant.size?.name,
          sizeSortOrder: productVariant.size?.sortOrder ?? null,
          customType: productVariant.customType?.name,
          customValue: productVariant.customValue || undefined,
          quantity: stock.quantity,
          reservedQuantity: stock.reservedQuantity,
          availableQuantity: availableStock,
          isOrderable,
        })
      })

      return productData
    },
    [`product-variants-order-${productId}-${warehouseId}`],
    {
      revalidate: 30, // 30 seconds for real-time stock
      tags: [
        "warehouse-stock",
        `warehouse-${warehouseId}`,
        `product-${productId}`,
      ],
    }
  )()
}

// Get product by QR code for order creation (similar to purchase but for warehouse stock)
export async function getProductByQRCodeForOrder(
  qrCode: string,
  warehouseId: number
) {
  await requirePermission("orders:view")

  return await unstable_cache(
    async () => {
      // Parse QR code format: PRODUCTCODE-VARIANTID-ASSIGNMENTID
      const parts = qrCode.split("-")
      if (parts.length !== 3) {
        return null
      }

      const [productCode, variantId, assignmentId] = parts
      const variantIdNum = parseInt(variantId)
      const assignmentIdNum = parseInt(assignmentId)

      if (isNaN(variantIdNum) || isNaN(assignmentIdNum)) {
        return null
      }

      // Get warehouse stock for this specific item
      const warehouseStock = await db.warehouseStock.findFirst({
        where: {
          warehouseId,
          productVariantAssignmentId: assignmentIdNum,
          // Don't filter by quantity here - check available stock below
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

      if (!warehouseStock) {
        return null
      }

      const { productVariantAssignment } = warehouseStock
      const { product, productVariant } = productVariantAssignment

      // Verify the QR code matches the product
      if (product.code !== productCode || productVariant.id !== variantIdNum) {
        return null
      }

      // Verify product is available for sale
      if (
        product.status !== "AVAILABLE" ||
        !productVariantAssignment.isActive
      ) {
        return null
      }

      // Check available stock after reserved quantities
      const availableStock =
        warehouseStock.quantity - warehouseStock.reservedQuantity
      if (availableStock <= 0) {
        return null
      }

      return {
        warehouseStock,
        assignment: productVariantAssignment,
        product,
        variant: productVariant,
      }
    },
    [`qr-code-order-${qrCode}-${warehouseId}`],
    {
      revalidate: 30, // 30 seconds for real-time stock
      tags: ["warehouse-stock", `warehouse-${warehouseId}`, "qr-codes"],
    }
  )()
}

// Validate product variant assignment for order (check warehouse stock)
export async function validateProductVariantAssignmentForOrder(
  productId: number,
  variantAssignmentId: number,
  warehouseId: number
) {
  await requirePermission("orders:view")

  const warehouseStock = await db.warehouseStock.findFirst({
    where: {
      warehouseId,
      productVariantAssignmentId: variantAssignmentId,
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

  if (!warehouseStock) {
    return {
      valid: false,
      error: "Product variant not found in this warehouse",
      warehouseStock: null,
      assignment: null,
      product: null,
      variant: null,
    }
  }

  const { productVariantAssignment } = warehouseStock
  const { product, productVariant } = productVariantAssignment

  if (product.id !== productId) {
    return {
      valid: false,
      error: "Product ID mismatch",
      warehouseStock: null,
      assignment: null,
      product: null,
      variant: null,
    }
  }

  if (!productVariantAssignment.isActive) {
    return {
      valid: false,
      error: "Product variant is not active",
      warehouseStock: null,
      assignment: null,
      product: null,
      variant: null,
    }
  }

  // if (product.status !== 'AVAILABLE') {
  //   return {
  //     valid: false,
  //     error: "Product is not available for sale",
  //     warehouseStock: null,
  //     assignment: null,
  //     product: null,
  //     variant: null,
  //   }
  // }

  const availableStock =
    warehouseStock.quantity - warehouseStock.reservedQuantity
  if (availableStock <= 0) {
    return {
      valid: false,
      error: "Product is out of stock",
      warehouseStock: null,
      assignment: null,
      product: null,
      variant: null,
    }
  }

  return {
    valid: true,
    error: null,
    warehouseStock,
    assignment: productVariantAssignment,
    product,
    variant: productVariant,
  }
}

// Get customer by phone number - simplified for better performance
export async function getCustomerByPhone(
  phone: string,
  sellerId?: string
): Promise<CustomerWithHistory | null> {
  await requirePermission("orders:view")

  return await unstable_cache(
    async () => {
      const customer = await db.customer.findUnique({
        where: { phone },
        select: {
          id: true,
          name: true,
          phone: true,
          isBlacklisted: true,
          blacklistReason: true,
          _count: {
            select: {
              orders: true,
            },
          },
        },
      })

      if (!customer) {
        return null
      }

      const [statusRows, returnedBreakdownRows] = await Promise.all([
        db.order.groupBy({
          by: ["status"],
          where: { customerId: customer.id },
          _count: { status: true },
        }),
        db.deliveryOrder.groupBy({
          by: ["currentInternalStatus"],
          where: {
            order: {
              customerId: customer.id,
              status: "RETURNED",
            },
            currentInternalStatus: {
              in: ["RETURNED", "REFUSED", "CANCELLED", "DAMAGED", "BAM_SEIZED"],
            },
          },
          _count: { currentInternalStatus: true },
        }),
      ])

      const countsByStatus = {
        NOT_CONFIRMED: 0,
        FORCE_CONFIRMED: 0,
        CONFIRMED: 0,
        IN_DELIVERY: 0,
        COMPLETED: 0,
        RETURNED: 0,
        CANCELLED: 0,
      }

      for (const row of statusRows) {
        if (row.status in countsByStatus) {
          countsByStatus[row.status as keyof typeof countsByStatus] =
            row._count.status
        }
      }

      const returnedBreakdown = returnedBreakdownRows.map((row) => ({
        status: row.currentInternalStatus,
        count: row._count.currentInternalStatus,
      }))

      const risk = sellerId
        ? await evaluateForceConfirmRisk({
            customerId: customer.id,
            sellerId,
          })
        : null

      return {
        id: customer.id,
        name: customer.name || "Unknown Customer",
        phone: customer.phone,
        isBlacklisted: customer.isBlacklisted,
        blacklistReason: customer.blacklistReason,
        totalOrders: customer._count.orders,
        totalSpent: 0, // We don't need this for basic lookup
        orderCountsByStatus: countsByStatus,
        returnedBreakdown,
        riskDecision: risk?.decision,
        riskReasons: risk?.reasons,
        lastOrderAt: undefined,
        recentOrders: [], // We don't need order history for basic lookup
      }
    },
    [`customer-phone-${phone}-${sellerId ?? "none"}`],
    {
      revalidate: 300, // 5 minutes - longer cache since this is basic data
      tags: ["customers", `customer-phone-${phone}`],
    }
  )()
}

export async function getCanonicalCitiesForOrder(input?: {
  search?: string
  limit?: number
}) {
  await requirePermission("orders:view")

  const search = input?.search?.trim()
  const limit = Math.min(Math.max(input?.limit ?? 100, 1), 500)

  return await unstable_cache(
    async () => {
      const cities = await db.city.findMany({
        where: {
          isActive: true,
          ...(search
            ? {
                name: {
                  contains: search,
                  mode: "insensitive",
                },
              }
            : {}),
        },
        select: {
          id: true,
          name: true,
        },
        orderBy: {
          name: "asc",
        },
        take: limit,
      })

      return cities
    },
    ["canonical-cities-order", search ?? "", String(limit)],
    {
      revalidate: 3600,
      tags: ["cities", "delivery-fees"],
    }
  )()
}

export async function getSellerRoutableProductsForOrder(params: {
  sellerId?: string
  search?: string
  category?: string
  page?: number
  limit?: number
}) {
  await requirePermission("orders:create")

  const session = await auth()
  if (!session?.user?.id) {
    throw new Error("Unauthorized")
  }

  const actorSellerId = await getEffectiveSellerId(session.user.id)
  const requestedSellerId = params.sellerId?.trim()
  const targetSellerId =
    requestedSellerId && requestedSellerId.length > 0
      ? requestedSellerId
      : actorSellerId

  if (targetSellerId !== actorSellerId) {
    const isAdminOrWarehouse =
      (await hasPermission(session.user.id, "dashboard:admin:access")) ||
      (await hasPermission(session.user.id, "dashboard:warehouse:access"))

    if (!isAdminOrWarehouse) {
      throw new Error("Unauthorized seller context")
    }
  }

  const sellerContext =
    targetSellerId === actorSellerId
      ? await loadSellerVisibilityContext(session.user.id)
      : await loadSellerVisibilityContextBySellerId(targetSellerId)

  const search = params.search?.trim()
  const category = params.category?.trim()
  const page = params.page && params.page > 0 ? params.page : 1
  const limit =
    params.limit && params.limit > 0 ? Math.min(params.limit, 100) : 24

  const visibleWarehouses = await db.warehouse.findMany({
    where: {
      isActive: true,
      isVisibleToSeller: true,
    },
    select: { id: true },
    orderBy: { id: "asc" },
  })

  const visibleWarehouseIds = visibleWarehouses.map((warehouse) => warehouse.id)

  if (!visibleWarehouseIds.length) {
    return {
      products: [],
      pagination: {
        page,
        limit,
        total: 0,
        totalPages: 0,
      },
    }
  }

  const cacheDescriptor = {
    search,
    category,
    page,
    limit,
    sellerId: sellerContext.sellerId,
    sellerType: sellerContext.sellerType,
    warehouses: visibleWarehouseIds,
  }

  return await unstable_cache(
    async () => {
      const productFilters: Prisma.ProductWhereInput[] = [
        buildProductVisibilityWhere(sellerContext),
      ]

      if (search) {
        productFilters.push({
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { code: { contains: search, mode: "insensitive" } },
          ],
        })
      }

      if (category) {
        productFilters.push({
          category: {
            slug: category,
          },
        })
      }

      const productWhere: Prisma.ProductWhereInput =
        productFilters.length === 1
          ? productFilters[0]
          : { AND: productFilters }

      const stockRows = await db.warehouseStock.findMany({
        where: {
          warehouseId: {
            in: visibleWarehouseIds,
          },
          productVariantAssignment: {
            product: productWhere,
          },
        },
        include: {
          productVariantAssignment: {
            include: {
              product: {
                include: {
                  category: true,
                  specialSellerPrices: {
                    where: {
                      sellerId: sellerContext.sellerId,
                    },
                    select: {
                      price: true,
                    },
                  },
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
          id: "asc",
        },
      })

      const productMap = new Map<
        number,
        {
          id: number
          name: string
          code: string
          categoryName: string
          sellingPrice: number
          image?: string
          totalQuantity: number
          availableQuantity: number
          reservedQuantity: number
          variantMap: Map<
            number,
            {
              variantAssignmentId: number
              variantId: number
              variantName: string
              sku: string
              colorName?: string
              colorHex?: string
              sizeName?: string
              sizeSortOrder?: number
              customType?: string
              customValue?: string
              quantity: number
              reservedQuantity: number
              availableQuantity: number
              lastMovementAt?: Date
            }
          >
        }
      >()

      for (const stock of stockRows) {
        const assignment = stock.productVariantAssignment
        const product = assignment.product
        const variant = assignment.productVariant

        if (!productMap.has(product.id)) {
          const specialSellerPrice =
            product.specialSellerPrices?.[0]?.price ?? null
          const effectiveSellingPrice =
            specialSellerPrice ?? product.sellingPrice

          productMap.set(product.id, {
            id: product.id,
            name: product.name,
            code: product.code,
            categoryName: product.category.name,
            sellingPrice: effectiveSellingPrice,
            image: product.images?.[0],
            totalQuantity: 0,
            availableQuantity: 0,
            reservedQuantity: 0,
            variantMap: new Map(),
          })
        }

        const productEntry = productMap.get(product.id)
        if (!productEntry) {
          continue
        }

        const availableQuantity = stock.quantity - stock.reservedQuantity
        productEntry.totalQuantity += stock.quantity
        productEntry.reservedQuantity += stock.reservedQuantity
        productEntry.availableQuantity += availableQuantity

        const existingVariant = productEntry.variantMap.get(assignment.id)
        if (existingVariant) {
          existingVariant.quantity += stock.quantity
          existingVariant.reservedQuantity += stock.reservedQuantity
          existingVariant.availableQuantity += availableQuantity
          if (
            stock.updatedAt &&
            (!existingVariant.lastMovementAt ||
              stock.updatedAt > existingVariant.lastMovementAt)
          ) {
            existingVariant.lastMovementAt = stock.updatedAt
          }
        } else {
          productEntry.variantMap.set(assignment.id, {
            variantAssignmentId: assignment.id,
            variantId: variant.id,
            variantName: variant.name,
            sku: variant.sku ?? "",
            colorName: variant.color?.name,
            colorHex: variant.color?.hexCode ?? undefined,
            sizeName: variant.size?.name,
            sizeSortOrder: variant.size?.sortOrder ?? undefined,
            customType: variant.customType?.name,
            customValue: variant.customValue ?? undefined,
            quantity: stock.quantity,
            reservedQuantity: stock.reservedQuantity,
            availableQuantity,
            lastMovementAt: stock.updatedAt,
          })
        }
      }

      const collator = new Intl.Collator(undefined, {
        sensitivity: "base",
        numeric: true,
      })

      const allProducts = Array.from(productMap.values())
        .map((product) => ({
          id: product.id,
          name: product.name,
          code: product.code,
          categoryName: product.categoryName,
          sellingPrice: product.sellingPrice,
          image: product.image,
          totalQuantity: product.totalQuantity,
          availableQuantity: product.availableQuantity,
          reservedQuantity: product.reservedQuantity,
          variantCount: product.variantMap.size,
          variants: Array.from(product.variantMap.values()),
        }))
        .sort((a, b) => collator.compare(a.name, b.name))

      const total = allProducts.length
      const totalPages = total === 0 ? 0 : Math.ceil(total / limit)
      const offset = (page - 1) * limit
      const products = allProducts.slice(offset, offset + limit)

      return {
        products,
        pagination: {
          page,
          limit,
          total,
          totalPages,
        },
      }
    },
    ["seller-routable-order-products", JSON.stringify(cacheDescriptor)],
    {
      revalidate: 60,
      tags: [
        "warehouse-stock",
        "products",
        `seller-${sellerContext.sellerId}`,
        ...visibleWarehouseIds.map((warehouseId) => `warehouse-${warehouseId}`),
      ],
    }
  )()
}

// Get categories for filtering
export async function getAdminRoutableProductsForOrder(params: {
  search?: string
  category?: string
  page?: number
  limit?: number
}) {
  await requirePermission("orders:create")

  const search = params.search?.trim()
  const category = params.category?.trim()
  const page = params.page && params.page > 0 ? params.page : 1
  const limit =
    params.limit && params.limit > 0 ? Math.min(params.limit, 100) : 24

  const visibleWarehouses = await db.warehouse.findMany({
    where: { isActive: true },
    select: { id: true },
    orderBy: { id: "asc" },
  })

  const visibleWarehouseIds = visibleWarehouses.map((w) => w.id)

  if (!visibleWarehouseIds.length) {
    return {
      products: [],
      pagination: { page, limit, total: 0, totalPages: 0 },
    }
  }

  return await unstable_cache(
    async () => {
      const productFilters: Prisma.ProductWhereInput[] = []

      if (search) {
        productFilters.push({
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { code: { contains: search, mode: "insensitive" } },
          ],
        })
      }

      if (category) {
        productFilters.push({
          category: { slug: category },
        })
      }

      const productWhere: Prisma.ProductWhereInput =
        productFilters.length === 1
          ? productFilters[0]
          : productFilters.length > 1
            ? { AND: productFilters }
            : {}

      const stockRows = await db.warehouseStock.findMany({
        where: {
          warehouseId: { in: visibleWarehouseIds },
          quantity: { gt: 0 },
          productVariantAssignment: {
            product: productWhere,
          },
        },
        include: {
          productVariantAssignment: {
            include: {
              product: {
                include: { category: true },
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
        orderBy: { id: "asc" },
      })

      const productMap = new Map<
        number,
        {
          id: number
          name: string
          code: string
          categoryName: string
          sellingPrice: number
          image?: string
          totalQuantity: number
          availableQuantity: number
          reservedQuantity: number
          variantMap: Map<
            number,
            {
              variantAssignmentId: number
              variantId: number
              variantName: string
              sku: string
              colorName?: string
              colorHex?: string
              sizeName?: string
              sizeSortOrder?: number
              customType?: string
              customValue?: string
              quantity: number
              reservedQuantity: number
              availableQuantity: number
              lastMovementAt?: Date
            }
          >
        }
      >()

      for (const stock of stockRows) {
        const assignment = stock.productVariantAssignment
        const product = assignment.product
        const variant = assignment.productVariant

        if (!productMap.has(product.id)) {
          productMap.set(product.id, {
            id: product.id,
            name: product.name,
            code: product.code,
            categoryName: product.category.name,
            sellingPrice: product.sellingPrice,
            image: product.images?.[0],
            totalQuantity: 0,
            availableQuantity: 0,
            reservedQuantity: 0,
            variantMap: new Map(),
          })
        }

        const productEntry = productMap.get(product.id)!
        const availableQuantity = stock.quantity - stock.reservedQuantity
        productEntry.totalQuantity += stock.quantity
        productEntry.reservedQuantity += stock.reservedQuantity
        productEntry.availableQuantity += availableQuantity

        const existingVariant = productEntry.variantMap.get(assignment.id)
        if (existingVariant) {
          existingVariant.quantity += stock.quantity
          existingVariant.reservedQuantity += stock.reservedQuantity
          existingVariant.availableQuantity += availableQuantity
          if (
            stock.updatedAt &&
            (!existingVariant.lastMovementAt ||
              stock.updatedAt > existingVariant.lastMovementAt)
          ) {
            existingVariant.lastMovementAt = stock.updatedAt
          }
        } else {
          productEntry.variantMap.set(assignment.id, {
            variantAssignmentId: assignment.id,
            variantId: variant.id,
            variantName: variant.name,
            sku: variant.sku ?? "",
            colorName: variant.color?.name,
            colorHex: variant.color?.hexCode ?? undefined,
            sizeName: variant.size?.name,
            sizeSortOrder: variant.size?.sortOrder ?? undefined,
            customType: variant.customType?.name,
            customValue: variant.customValue ?? undefined,
            quantity: stock.quantity,
            reservedQuantity: stock.reservedQuantity,
            availableQuantity,
            lastMovementAt: stock.updatedAt,
          })
        }
      }

      const collator = new Intl.Collator(undefined, {
        sensitivity: "base",
        numeric: true,
      })

      const allProducts = Array.from(productMap.values())
        .map((product) => ({
          id: product.id,
          name: product.name,
          code: product.code,
          categoryName: product.categoryName,
          sellingPrice: product.sellingPrice,
          image: product.image,
          totalQuantity: product.totalQuantity,
          availableQuantity: product.availableQuantity,
          reservedQuantity: product.reservedQuantity,
          variantCount: product.variantMap.size,
          variants: Array.from(product.variantMap.values()),
        }))
        .sort((a, b) => collator.compare(a.name, b.name))

      const total = allProducts.length
      const totalPages = total === 0 ? 0 : Math.ceil(total / limit)
      const offset = (page - 1) * limit
      const products = allProducts.slice(offset, offset + limit)

      return {
        products,
        pagination: { page, limit, total, totalPages },
      }
    },
    [
      "admin-routable-order-products",
      JSON.stringify({ search, category, page, limit, warehouses: visibleWarehouseIds }),
    ],
    {
      revalidate: 60,
      tags: [
        "warehouse-stock",
        "products",
        ...visibleWarehouseIds.map((id) => `warehouse-${id}`),
      ],
    }
  )()
}

export async function getCategoriesForOrder() {
  await requirePermission("orders:view")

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
    ["categories-order"],
    {
      revalidate: 3600, // 1 hour
      tags: ["categories"],
    }
  )()
}
