"use server"

/**
 * Offline Sync Server Actions
 *
 * Server actions for syncing offline POS data with the database.
 * These are called by the sync service when the device comes online.
 */
import { revalidateTag } from "next/cache"
import { auth } from "@/auth"

import type {
  OfflineCategory,
  OfflineCustomer,
  OfflineProduct,
  OfflineVariant,
  PendingOrder,
} from "@/lib/offline/pos-database"

import { requirePermission } from "@/lib/authorize"
import { normalizeCityName } from "@/lib/city-domain"
import { notifyNewOrder } from "@/lib/notifications"
import { db } from "@/lib/prisma"
import { hasPermission } from "@/lib/rbac"

// ==================== Types ====================

export interface SyncProductsResult {
  success: boolean
  error?: string
  data?: {
    products: OfflineProduct[]
    variants: OfflineVariant[]
    totalProducts: number
    totalVariants: number
  }
}

export interface SyncCategoriesResult {
  success: boolean
  error?: string
  data?: OfflineCategory[]
}

export interface SyncCustomersResult {
  success: boolean
  error?: string
  data?: OfflineCustomer[]
}

export interface SyncOrderResult {
  success: boolean
  error?: string
  orderId?: number
  orderNumber?: string
}

// ==================== Product Sync ====================

/**
 * Fetch all products and variants for a warehouse for offline caching.
 * This is the main sync action for product data.
 */
export async function syncProductsForWarehouse(
  warehouseId: number,
  lastSyncTime?: number
): Promise<SyncProductsResult> {
  await requirePermission("pos:access")

  try {
    const session = await auth()

    if (!session?.user?.id) {
      return { success: false, error: "Not authenticated" }
    }

    const isManager = await hasPermission(
      session.user.id,
      "dashboard:warehouse:access"
    )
    if (!isManager) {
      return { success: false, error: "Insufficient permissions" }
    }

    // Verify user manages this warehouse
    const userWarehouse = await db.user.findUnique({
      where: { id: session.user.id },
      include: { managedWarehouse: true },
    })

    if (userWarehouse?.managedWarehouse?.id !== warehouseId) {
      return { success: false, error: "Warehouse access denied" }
    }

    // Build where clause - optionally filter by updated time for incremental sync
    const productWhere: Record<string, unknown> = {
      status: "AVAILABLE",
    }

    if (lastSyncTime) {
      productWhere.updatedAt = { gte: new Date(lastSyncTime) }
    }

    // Fetch products with variants that have stock in this warehouse
    const products = await db.product.findMany({
      where: productWhere,
      include: {
        category: true,
        productVariantAssignments: {
          where: {
            isActive: true,
            warehouseStocks: {
              some: {
                warehouseId,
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
              where: { warehouseId },
            },
            barcodes: {
              where: { isActive: true },
            },
          },
        },
      },
    })

    const now = Date.now()

    // Transform to offline format
    const offlineProducts: OfflineProduct[] = products
      .filter((p) => p.productVariantAssignments.length > 0)
      .map((product) => ({
        id: product.id,
        name: product.name,
        code: product.code,
        categoryId: product.categoryId,
        categoryName: product.category.name,
        sellingPrice: product.sellingPrice,
        posPrice: product.posPrice,
        wareHousePrice: product.wareHousePrice,
        images: product.images,
        description: product.description,
        variantType: product.variantType,
        status: product.status,
        lastSynced: now,
      }))

    // Transform variants to offline format
    const offlineVariants: OfflineVariant[] = products.flatMap((product) =>
      product.productVariantAssignments.map((assignment) => {
        const variant = assignment.productVariant
        const stock = assignment.warehouseStocks[0]

        return {
          assignmentId: assignment.id,
          productId: product.id,
          variantId: variant.id,
          variantSku: variant.sku,
          colorId: variant.colorId,
          colorName: variant.color?.name ?? null,
          colorHex: variant.color?.hexCode ?? null,
          sizeId: variant.sizeId,
          sizeName: variant.size?.name ?? null,
          customTypeId: variant.customTypeId,
          customTypeName: variant.customType?.name ?? null,
          customValue: variant.customValue,
          warehouseId,
          warehouseStock: stock?.quantity ?? 0,
          barcodes: assignment.barcodes.map((b) => b.barcodeValue),
          lastSynced: now,
        }
      })
    )

    return {
      success: true,
      data: {
        products: offlineProducts,
        variants: offlineVariants,
        totalProducts: offlineProducts.length,
        totalVariants: offlineVariants.length,
      },
    }
  } catch (error) {
    console.error("Error syncing products:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to sync products",
    }
  }
}

// ==================== Category Sync ====================

/**
 * Fetch all categories for offline caching
 */
export async function syncCategories(): Promise<SyncCategoriesResult> {
  await requirePermission("pos:access")

  try {
    const categories = await db.category.findMany({
      orderBy: { name: "asc" },
    })

    const now = Date.now()

    const offlineCategories: OfflineCategory[] = categories.map((cat) => ({
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      lastSynced: now,
    }))

    return { success: true, data: offlineCategories }
  } catch (error) {
    console.error("Error syncing categories:", error)
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to sync categories",
    }
  }
}

// ==================== Customer Sync ====================

/**
 * Fetch recent customers for offline lookup
 */
export async function syncRecentCustomers(
  limit: number = 100
): Promise<SyncCustomersResult> {
  await requirePermission("pos:access")

  try {
    const session = await auth()

    if (!session?.user?.id) {
      return { success: false, error: "Not authenticated" }
    }

    // Fetch recent customers (ordered by most recent orders)
    const customers = await db.customer.findMany({
      take: limit,
      orderBy: {
        orders: {
          _count: "desc",
        },
      },
    })

    const now = Date.now()

    const offlineCustomers: OfflineCustomer[] = customers.map((cust) => ({
      id: cust.id,
      fullName: cust.name,
      phone: cust.phone,
      lastSynced: now,
    }))

    return { success: true, data: offlineCustomers }
  } catch (error) {
    console.error("Error syncing customers:", error)
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to sync customers",
    }
  }
}

/**
 * Search for a customer by phone number
 */
export async function findCustomerByPhone(
  phone: string
): Promise<{ success: boolean; error?: string; data?: OfflineCustomer }> {
  await requirePermission("pos:access")

  try {
    const customer = await db.customer.findUnique({
      where: { phone },
    })

    if (!customer) {
      return { success: true, data: undefined }
    }

    return {
      success: true,
      data: {
        id: customer.id,
        fullName: customer.name,
        phone: customer.phone,
        lastSynced: Date.now(),
      },
    }
  } catch (error) {
    console.error("Error finding customer:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to find customer",
    }
  }
}

// ==================== Order Sync ====================

/**
 * Sync a pending offline order to the database
 * This is the critical sync action for order data
 */
export async function syncOfflineOrder(
  pendingOrder: PendingOrder
): Promise<SyncOrderResult> {
  await requirePermission("pos:access")

  try {
    const session = await auth()

    if (!session?.user?.id) {
      return { success: false, error: "Not authenticated" }
    }

    const isManager = await hasPermission(
      session.user.id,
      "dashboard:warehouse:access"
    )
    if (!isManager) {
      return { success: false, error: "Insufficient permissions" }
    }

    // Verify user manages this warehouse
    const userWarehouse = await db.user.findUnique({
      where: { id: session.user.id },
      include: { managedWarehouse: true },
    })

    if (userWarehouse?.managedWarehouse?.id !== pendingOrder.warehouseId) {
      return { success: false, error: "Warehouse access denied" }
    }

    // Generate order number
    const orderNumber = `POS-${pendingOrder.warehouseId}-${pendingOrder.localId.slice(0, 8)}`

    const result = await db.$transaction(async (tx) => {
      // Create or find customer - customerId is required
      let customer = null

      if (pendingOrder.customerId) {
        customer = await tx.customer.findUnique({
          where: { id: pendingOrder.customerId },
        })
      }

      if (!customer && pendingOrder.customerPhone) {
        // Try to find by phone
        customer = await tx.customer.findUnique({
          where: { phone: pendingOrder.customerPhone },
        })

        if (!customer) {
          // Create new customer
          customer = await tx.customer.create({
            data: {
              phone: pendingOrder.customerPhone,
              name: pendingOrder.customerName || "Walk-in Customer",
            },
          })
        }
      }

      // If still no customer, create a walk-in customer with generated phone
      if (!customer) {
        const walkInPhone = `POS-${pendingOrder.localId.slice(0, 8)}`
        customer = await tx.customer.create({
          data: {
            phone: walkInPhone,
            name: "Walk-in Customer",
          },
        })
      }

      // Map payment method to valid PaymentMethod enum values
      const paymentMethodMap: Record<
        string,
        | "CASH_ON_DELIVERY"
        | "CASH"
        | "CREDIT_CARD"
        | "DEBIT_CARD"
        | "BANK_TRANSFER"
        | "MOBILE_PAYMENT"
        | "CHEQUE"
      > = {
        CASH: "CASH",
        CARD: "CREDIT_CARD",
        BANK_TRANSFER: "BANK_TRANSFER",
        COD: "CASH_ON_DELIVERY",
      }

      const warehouseCityOverride =
        await tx.cityWarehousePricingOverride.findFirst({
          where: {
            warehouseId: pendingOrder.warehouseId,
            isActive: true,
          },
          select: { cityId: true },
        })

      let deliveryFee: {
        id: number
        city: string
        cityId: number | null
        fee: number
        returnFee: number
        deliveryType: string
        companyId: number | null
        isDefault: boolean
      } | null = null

      if (warehouseCityOverride) {
        deliveryFee = await tx.deliveryFee.findFirst({
          where: {
            cityId: warehouseCityOverride.cityId,
            isDefault: true,
          },
        })
      }

      if (!deliveryFee) {
        deliveryFee = await tx.deliveryFee.findFirst({
          where: {
            isDefault: true,
          },
        })
      }

      if (!deliveryFee) {
        const inStoreCityName = "In-Store"
        const inStoreCity = await tx.city.upsert({
          where: {
            normalizedName: normalizeCityName(inStoreCityName),
          },
          update: {
            name: inStoreCityName,
            isActive: true,
          },
          create: {
            name: inStoreCityName,
            normalizedName: normalizeCityName(inStoreCityName),
          },
        })

        deliveryFee = await tx.deliveryFee.create({
          data: {
            reference: `POS-DEFAULT-${pendingOrder.warehouseId}`,
            city: "In-Store",
            cityId: inStoreCity.id,
            fee: 0,
            returnFee: 0,
            isDefault: true,
            deliveryType: "LOCAL",
          },
        })
      }

      // Create the order
      const posCityName = (pendingOrder.customerCity || "In-Store").trim()
      const canonicalPosCity = await tx.city.upsert({
        where: {
          normalizedName: normalizeCityName(posCityName),
        },
        update: {
          name: posCityName,
          isActive: true,
        },
        create: {
          name: posCityName,
          normalizedName: normalizeCityName(posCityName),
        },
      })

      const order = await tx.order.create({
        data: {
          orderNumber,
          sellerId: session.user.id,
          customerId: customer.id,
          address: pendingOrder.customerCity || "In-store pickup",
          destinationCityId: canonicalPosCity.id,
          destinationCityName: canonicalPosCity.name,
          deliveryFeeId: deliveryFee.id,
          deliveryFeeAmount: pendingOrder.deliveryFee,
          totalPrice: pendingOrder.total,
          status: "CONFIRMED",
          paymentMethod: paymentMethodMap[pendingOrder.paymentMethod] || "CASH",
          paymentStatus: "PAID",
          fulfillmentWarehouseId: pendingOrder.warehouseId,
          notes: pendingOrder.notes
            ? `[Offline Order ${pendingOrder.localId}] ${pendingOrder.notes}`
            : `[Offline Order ${pendingOrder.localId}]`,
        },
      })

      // Process order items
      for (const item of pendingOrder.items) {
        // Validate that item has a variant assignment (required)
        if (!item.variantAssignmentId) {
          throw new Error(
            `Product ${item.productName} is missing variant assignment ID`
          )
        }

        // Find warehouse stock for this item
        const warehouseStock = await tx.warehouseStock.findFirst({
          where: {
            warehouseId: pendingOrder.warehouseId,
            productVariantAssignmentId: item.variantAssignmentId,
          },
        })

        if (!warehouseStock) {
          throw new Error(
            `Stock not found for product ${item.productName} (${item.variantSku || "no variant"})`
          )
        }

        // Check if enough stock available
        if (warehouseStock.quantity < item.quantity) {
          throw new Error(
            `Insufficient stock for ${item.productName}. Available: ${warehouseStock.quantity}, Required: ${item.quantity}`
          )
        }

        // Create order item
        await tx.orderItem.create({
          data: {
            orderId: order.id,
            productId: item.productId,
            productVariantAssignmentId: item.variantAssignmentId,
            warehouseStockId: warehouseStock.id,
            quantity: item.quantity,
            price: item.unitPrice,
            totalPrice: item.total,
          },
        })

        // Update warehouse stock
        await tx.warehouseStock.update({
          where: { id: warehouseStock.id },
          data: {
            quantity: {
              decrement: item.quantity,
            },
          },
        })

        // Create stock movement record
        await tx.stockMovement.create({
          data: {
            type: "SALE",
            productVariantAssignmentId: item.variantAssignmentId,
            quantity: item.quantity,
            fromLocation: "WAREHOUSE",
            fromWarehouseId: pendingOrder.warehouseId,
            toLocation: "WAREHOUSE",
            orderId: order.id,
            userId: session.user.id,
            notes: `POS offline sale: ${orderNumber}`,
          },
        })
      }

      return order
    })

    // Revalidate caches
    revalidateTag("warehouse-stock")
    revalidateTag(`warehouse-${pendingOrder.warehouseId}`)
    revalidateTag("orders")

    // Send notification to warehouse manager and admins (non-blocking)
    const totalItems = pendingOrder.items.reduce(
      (sum, item) => sum + item.quantity,
      0
    )
    notifyNewOrder({
      orderId: result.id,
      orderNumber: result.orderNumber,
      sellerId: session.user.id,
      warehouseId: pendingOrder.warehouseId,
      totalPrice: pendingOrder.total,
      totalItems,
    }).catch((err) => {
      console.error(
        "[Notifications] Failed to send POS order notification:",
        err
      )
    })

    return {
      success: true,
      orderId: result.id,
      orderNumber: result.orderNumber,
    }
  } catch (error) {
    console.error("Error syncing offline order:", error)
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to sync order to server",
    }
  }
}

/**
 * Check current stock levels for validation before sync
 */
export async function checkStockAvailability(
  warehouseId: number,
  items: Array<{ variantAssignmentId: number | null; quantity: number }>
): Promise<{
  success: boolean
  error?: string
  stockIssues?: Array<{
    variantAssignmentId: number
    available: number
    requested: number
  }>
}> {
  await requirePermission("pos:access")

  try {
    const session = await auth()

    if (!session?.user?.id) {
      return { success: false, error: "Not authenticated" }
    }

    const stockIssues: Array<{
      variantAssignmentId: number
      available: number
      requested: number
    }> = []

    for (const item of items) {
      if (!item.variantAssignmentId) continue

      const stock = await db.warehouseStock.findFirst({
        where: {
          warehouseId,
          productVariantAssignmentId: item.variantAssignmentId,
        },
      })

      const available = stock?.quantity ?? 0

      if (available < item.quantity) {
        stockIssues.push({
          variantAssignmentId: item.variantAssignmentId,
          available,
          requested: item.quantity,
        })
      }
    }

    if (stockIssues.length > 0) {
      return { success: false, stockIssues }
    }

    return { success: true }
  } catch (error) {
    console.error("Error checking stock:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to check stock",
    }
  }
}
