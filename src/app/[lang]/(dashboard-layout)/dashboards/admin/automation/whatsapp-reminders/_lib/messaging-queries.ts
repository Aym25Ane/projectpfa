import { ProductStatus } from "@prisma/client"

import { db } from "@/lib/prisma"

// =============================================================================
// Types
// =============================================================================

export interface WhatsAppGroupForMessaging {
  id: string
  groupJid: string
  name: string
  participantCount: number
  isActive: boolean
}

// Variant types for matrix display
export type VariantType = "COLOR_SIZE" | "CUSTOM" | "NONE"

export interface StockMatrixCell {
  assignmentId: number
  available: number
}

export interface ProductForStock {
  id: number
  name: string
  code: string
  images: string[]
  totalStock: number
  variantType: VariantType
  // For COLOR_SIZE variants - matrix display
  colors: string[]
  sizes: string[]
  stockMatrix: Record<string, Record<string, StockMatrixCell>> // colors -> sizes -> stock
  // For CUSTOM or simple variants - list display
  variants: Array<{
    id: number
    name: string
    available: number
  }>
}

export interface MessageHistoryEntry {
  id: string
  groupId: string
  groupName: string
  messageType: "STOCK_UPDATE" | "CUSTOM" | "TEMPLATE"
  content: string
  sentAt: Date
  status: "SENT" | "DELIVERED" | "FAILED"
  productCount?: number
}

export interface MessagingPageData {
  groups: WhatsAppGroupForMessaging[]
  products: ProductForStock[]
  recentMessages: MessageHistoryEntry[]
  templates: MessageTemplate[]
}

export interface MessageTemplate {
  id: string
  name: string
  content: string
  type: "GREETING" | "STOCK" | "PROMO" | "CUSTOM"
}

// =============================================================================
// Queries
// =============================================================================

/**
 * Get all WhatsApp groups for messaging
 */
export async function getGroupsForMessaging(): Promise<
  WhatsAppGroupForMessaging[]
> {
  const groups = await db.whatsAppGroup.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: {
      id: true,
      groupJid: true,
      name: true,
      participantCount: true,
      isActive: true,
    },
  })

  return groups
}

/**
 * Get products with stock information for stock update messages
 * Returns data structured for matrix display (color x size)
 */
export async function getProductsForStock(): Promise<ProductForStock[]> {
  const products = await db.product.findMany({
    where: { status: ProductStatus.AVAILABLE },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      code: true,
      images: true,
      productVariantAssignments: {
        include: {
          productVariant: {
            include: {
              color: true,
              size: true,
              customType: true,
            },
          },
          mainStock: true,
          warehouseStocks: true,
        },
      },
    },
  })

  return products.map((product) => {
    // Collect unique colors and sizes
    const colorsSet = new Set<string>()
    const sizesSet = new Set<string>()
    const sizeOrderMap = new Map<string, number>()
    let hasColorSize = false
    let hasCustom = false

    // First pass: identify variant type and collect colors/sizes
    product.productVariantAssignments.forEach((assignment) => {
      const variant = assignment.productVariant
      if (variant.color && variant.size) {
        hasColorSize = true
        colorsSet.add(variant.color.name)
        sizesSet.add(variant.size.name)
        sizeOrderMap.set(variant.size.name, variant.size.sortOrder)
      } else if (variant.customType) {
        hasCustom = true
      }
    })

    // Determine variant type
    const variantType: VariantType = hasColorSize
      ? "COLOR_SIZE"
      : hasCustom
        ? "CUSTOM"
        : "NONE"

    // Sort sizes by sortOrder
    const sizes = Array.from(sizesSet).sort(
      (a, b) => (sizeOrderMap.get(a) ?? 0) - (sizeOrderMap.get(b) ?? 0)
    )
    const colors = Array.from(colorsSet).sort()

    // Build stock matrix and variants list
    const stockMatrix: Record<string, Record<string, StockMatrixCell>> = {}
    const variants: Array<{ id: number; name: string; available: number }> = []
    let totalStock = 0

    // Initialize matrix
    colors.forEach((color) => {
      stockMatrix[color] = {}
      sizes.forEach((size) => {
        stockMatrix[color][size] = { assignmentId: 0, available: 0 }
      })
    })

    // Second pass: populate data
    product.productVariantAssignments.forEach((assignment) => {
      const variant = assignment.productVariant
      const mainQty = assignment.mainStock?.quantity ?? 0
      const mainReserved = assignment.mainStock?.reservedQuantity ?? 0
      const warehouseQty = assignment.warehouseStocks.reduce(
        (sum: number, ws) => sum + ws.quantity,
        0
      )
      const warehouseReserved = assignment.warehouseStocks.reduce(
        (sum: number, ws) => sum + (ws.reservedQuantity ?? 0),
        0
      )
      const available = Math.max(
        0,
        mainQty + warehouseQty - mainReserved - warehouseReserved
      )

      totalStock += available

      if (variantType === "COLOR_SIZE" && variant.color && variant.size) {
        stockMatrix[variant.color.name][variant.size.name] = {
          assignmentId: assignment.id,
          available,
        }
      }

      // Build variant name for list display
      let variantName = variant.name
      if (variant.color && variant.size) {
        variantName = `${variant.color.name} - ${variant.size.name}`
      } else if (variant.color) {
        variantName = variant.color.name
      } else if (variant.size) {
        variantName = variant.size.name
      } else if (variant.customType && variant.customValue) {
        variantName = `${variant.customType.name}: ${variant.customValue}`
      }

      variants.push({
        id: assignment.id,
        name: variantName,
        available,
      })
    })

    return {
      id: product.id,
      name: product.name,
      code: product.code,
      images: product.images ?? [],
      totalStock,
      variantType,
      colors,
      sizes,
      stockMatrix,
      variants: variants.sort((a, b) => b.available - a.available),
    }
  })
}

/**
 * Get recent message history
 */
export async function getRecentMessages(): Promise<MessageHistoryEntry[]> {
  const messages = await db.whatsAppGroupMessage.findMany({
    orderBy: { sentAt: "desc" },
    take: 50,
    include: {
      group: {
        select: {
          name: true,
        },
      },
    },
  })

  return messages.map((msg) => ({
    id: msg.id,
    groupId: msg.groupId,
    groupName: msg.group.name,
    messageType: "CUSTOM" as const, // Default type since schema doesn't have messageType
    content: msg.text,
    sentAt: msg.sentAt,
    status: (msg.status.toUpperCase() === "SENT"
      ? "SENT"
      : msg.status.toUpperCase() === "DELIVERED"
        ? "DELIVERED"
        : "FAILED") as "SENT" | "DELIVERED" | "FAILED",
    productCount: undefined,
  }))
}

/**
 * Get predefined message templates
 */
export function getMessageTemplates(): MessageTemplate[] {
  return [
    {
      id: "greeting-morning",
      name: "صباح الخير",
      content: "صباح الخير 🌅\nنتمنى لكم يوما موفقا!",
      type: "GREETING",
    },
    {
      id: "stock-update",
      name: "تحديث المخزون",
      content:
        "📦 *تحديث المخزون*\n\nتم إضافة منتجات جديدة!\nتفقدوا المنتجات المتاحة.",
      type: "STOCK",
    },
    {
      id: "promo-weekend",
      name: "عروض نهاية الأسبوع",
      content:
        "🎉 *عروض خاصة*\n\nخصومات حصرية لنهاية الأسبوع!\nلا تفوتوا الفرصة.",
      type: "PROMO",
    },
    {
      id: "new-arrivals",
      name: "وصلات جديدة",
      content: "✨ *وصلات جديدة*\n\nمنتجات جديدة متوفرة الآن!\nسارعوا بالطلب.",
      type: "STOCK",
    },
  ]
}

/**
 * Get all data for messaging page
 */
export async function getMessagingPageData(): Promise<MessagingPageData> {
  const [groups, products, recentMessages] = await Promise.all([
    getGroupsForMessaging(),
    getProductsForStock(),
    getRecentMessages(),
  ])

  return {
    groups,
    products,
    recentMessages,
    templates: getMessageTemplates(),
  }
}
