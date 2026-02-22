"use server"

import { revalidatePath } from "next/cache"
import { auth } from "@/auth"

import type { ProductForStock } from "./messaging-queries"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { hasPermission } from "@/lib/rbac"
import { getWhatsAppConfigFromDB } from "@/lib/whatsapp/config-service"
import { WasenderProvider } from "@/lib/whatsapp/providers/wasender.provider"

import { getProductsForStock } from "./messaging-queries"

// =============================================================================
// Types
// =============================================================================

interface SendStockUpdateResult {
  success: boolean
  error?: string
  sentCount: number
  failedCount: number
  details?: Array<{
    groupId: string
    groupName: string
    success: boolean
    error?: string
  }>
}

interface FetchProductsResult {
  success: boolean
  products: ProductForStock[]
  total: number
  error?: string
}

// =============================================================================
// Helper Functions
// =============================================================================

async function getWasenderProvider(): Promise<WasenderProvider | null> {
  const config = await getWhatsAppConfigFromDB()

  if (!config || config.provider !== "wasender" || !config.wasenderApiKey) {
    return null
  }

  return new WasenderProvider({
    apiKey: config.wasenderApiKey,
    baseUrl: config.wasenderApiBaseUrl || undefined,
    webhookSecret: config.wasenderWebhookSecret || undefined,
  })
}

// =============================================================================
// Server Action: Fetch Products with Filters
// =============================================================================

export async function fetchProductsForMessaging(options: {
  warehouseId?: number
  page?: number
  pageSize?: number
  search?: string
}): Promise<FetchProductsResult> {
  await requirePermission("notifications:manage")

  const session = await auth()

  if (!session?.user?.id) {
    return { success: false, products: [], total: 0, error: "Unauthorized" }
  }

  const hasAccess = await hasPermission(
    session.user.id,
    "dashboard:admin:access"
  )
  if (!hasAccess) {
    return {
      success: false,
      products: [],
      total: 0,
      error: "Insufficient permissions",
    }
  }

  try {
    const result = await getProductsForStock(options)
    return { success: true, products: result.products, total: result.total }
  } catch (error) {
    console.error("Failed to fetch products:", error)
    return {
      success: false,
      products: [],
      total: 0,
      error: "Failed to fetch products",
    }
  }
}

// Type for matrix-based stock message
interface ProductStockData {
  name: string
  code: string
  variantType: "COLOR_SIZE" | "CUSTOM" | "NONE"
  colors: string[]
  sizes: string[]
  stockMatrix: Record<string, Record<string, number>> // color -> size -> available
  variants: Array<{ name: string; available: number }>
}

/**
 * Build stock update message from products
 * Uses code blocks (```) to render matrix in monospace font on WhatsApp
 * Messages are in Arabic
 */
function buildStockMessage(
  products: ProductStockData[],
  introText?: string,
  warehouseName?: string
): string {
  const lines: string[] = []

  // Add intro if provided
  if (introText) {
    lines.push(introText)
    lines.push("")
  }

  // Add header with warehouse name if provided
  lines.push("📦 *تحديث المخزون*")
  if (warehouseName) {
    lines.push(`🏭 المستودع: ${warehouseName}`)
  }
  lines.push("─".repeat(20))
  lines.push("")

  // Add each product
  products.forEach((product, index) => {
    lines.push(`*${index + 1}. ${product.name}*`)
    lines.push(`📌 ${product.code}`)
    lines.push("")

    // For color/size products, show matrix in code block for monospace rendering
    if (product.variantType === "COLOR_SIZE" && product.colors.length > 0) {
      const sizes = product.sizes
      const colors = product.colors

      // Calculate column widths
      const colorColWidth = Math.max(10, ...colors.map((c) => c.length))
      // Each size column width = max of size name length and max stock value length for that size
      const sizeColWidths = sizes.map((size) => {
        const maxStockLen = Math.max(
          ...colors.map(
            (color) => String(product.stockMatrix[color]?.[size] ?? 0).length
          )
        )
        return Math.max(size.length, maxStockLen)
      })

      // Start code block for monospace font
      lines.push("```")

      // Header row: Variant   | S | M | L | XL | XXL
      const headerRow =
        "Variant".padEnd(colorColWidth) +
        " | " +
        sizes.map((s, i) => s.padStart(sizeColWidths[i])).join(" | ")
      lines.push(headerRow)

      // Separator row must match exact column widths
      const separatorRow =
        "-".repeat(colorColWidth) +
        "-+-" +
        sizeColWidths.map((w) => "-".repeat(w)).join("-+-")
      lines.push(separatorRow)

      // Data rows
      colors.forEach((color) => {
        const stockCells = sizes.map((size, i) => {
          const stock = product.stockMatrix[color]?.[size] ?? 0
          return String(stock).padStart(sizeColWidths[i])
        })
        const dataRow =
          color.padEnd(colorColWidth) + " | " + stockCells.join(" | ")
        lines.push(dataRow)
      })

      // End code block
      lines.push("```")
    } else {
      // For other variants, show list format
      const availableVariants = product.variants.filter((v) => v.available > 0)
      if (availableVariants.length > 0) {
        availableVariants.forEach((variant) => {
          lines.push(`   • ${variant.name}: *${variant.available}*`)
        })
      } else {
        lines.push("   ⚠️ غير متوفر حالياً")
      }
    }

    lines.push("")
  })

  // Add footer
  lines.push("─".repeat(20))
  lines.push("📱 للطلب تواصلوا معنا")

  return lines.join("\n")
}

// =============================================================================
// Actions
// =============================================================================

/**
 * Send a custom message to selected groups
 */
export async function sendMessageToGroups(
  groupIds: string[],
  message: string
): Promise<SendStockUpdateResult> {
  await requirePermission("notifications:manage")

  const session = await auth()

  if (!session?.user?.id) {
    return {
      success: false,
      error: "Unauthorized",
      sentCount: 0,
      failedCount: 0,
    }
  }

  const hasAccess = await hasPermission(
    session.user.id,
    "dashboard:admin:access"
  )
  if (!hasAccess) {
    return {
      success: false,
      error: "Insufficient permissions",
      sentCount: 0,
      failedCount: 0,
    }
  }

  if (!message.trim()) {
    return {
      success: false,
      error: "Message cannot be empty",
      sentCount: 0,
      failedCount: 0,
    }
  }

  if (groupIds.length === 0) {
    return {
      success: false,
      error: "Please select at least one group",
      sentCount: 0,
      failedCount: 0,
    }
  }

  try {
    const provider = await getWasenderProvider()
    if (!provider) {
      return {
        success: false,
        error: "WhatsApp provider not configured",
        sentCount: 0,
        failedCount: 0,
      }
    }

    // Get groups
    const groups = await db.whatsAppGroup.findMany({
      where: { id: { in: groupIds } },
      select: { id: true, groupJid: true, name: true },
    })

    const details: Array<{
      groupId: string
      groupName: string
      success: boolean
      error?: string
    }> = []

    let sentCount = 0
    let failedCount = 0

    // Send to each group
    for (const group of groups) {
      try {
        const result = await provider.sendGroupMessage(group.groupJid, message)

        if (result.ok) {
          sentCount++
          details.push({
            groupId: group.id,
            groupName: group.name,
            success: true,
          })

          // Record message in database
          await db.whatsAppGroupMessage.create({
            data: {
              groupId: group.id,
              text: message.substring(0, 500),
              sentAt: new Date(),
              status: "sent",
              sentBy: session.user.id,
            },
          })
        } else {
          failedCount++
          details.push({
            groupId: group.id,
            groupName: group.name,
            success: false,
            error: result.error,
          })
        }

        // Add small delay between messages
        await new Promise((resolve) => setTimeout(resolve, 1000))
      } catch (error) {
        failedCount++
        details.push({
          groupId: group.id,
          groupName: group.name,
          success: false,
          error: error instanceof Error ? error.message : "Unknown error",
        })
      }
    }

    revalidatePath("/dashboards/admin/automation/whatsapp-reminders")

    return {
      success: sentCount > 0,
      sentCount,
      failedCount,
      details,
      error:
        failedCount > 0
          ? `Failed to send to ${failedCount} group(s)`
          : undefined,
    }
  } catch (error) {
    console.error("[WhatsApp Messaging] Send error:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to send messages",
      sentCount: 0,
      failedCount: groupIds.length,
    }
  }
}

/**
 * Send stock update to selected groups
 */
export async function sendStockUpdateToGroups(
  groupIds: string[],
  productIds: number[],
  introText?: string,
  imageUrl?: string,
  warehouseId?: number,
  warehouseName?: string
): Promise<SendStockUpdateResult> {
  await requirePermission("notifications:manage")

  const session = await auth()

  if (!session?.user?.id) {
    return {
      success: false,
      error: "Unauthorized",
      sentCount: 0,
      failedCount: 0,
    }
  }

  const hasAccess = await hasPermission(
    session.user.id,
    "dashboard:admin:access"
  )
  if (!hasAccess) {
    return {
      success: false,
      error: "Insufficient permissions",
      sentCount: 0,
      failedCount: 0,
    }
  }

  if (productIds.length === 0) {
    return {
      success: false,
      error: "Please select at least one product",
      sentCount: 0,
      failedCount: 0,
    }
  }

  if (groupIds.length === 0) {
    return {
      success: false,
      error: "Please select at least one group",
      sentCount: 0,
      failedCount: 0,
    }
  }

  try {
    const provider = await getWasenderProvider()
    if (!provider) {
      return {
        success: false,
        error: "WhatsApp provider not configured",
        sentCount: 0,
        failedCount: 0,
      }
    }

    // Get products with stock info (filtered by warehouse if provided)
    const products = await db.product.findMany({
      where: { id: { in: productIds } },
      select: {
        id: true,
        name: true,
        code: true,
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
            warehouseStocks: warehouseId ? { where: { warehouseId } } : true,
          },
        },
      },
    })

    // Build product data for message with matrix structure
    const productData: ProductStockData[] = products.map((product) => {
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
      const variantType: "COLOR_SIZE" | "CUSTOM" | "NONE" = hasColorSize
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
      const stockMatrix: Record<string, Record<string, number>> = {}
      const variants: Array<{ name: string; available: number }> = []

      // Initialize matrix
      colors.forEach((color) => {
        stockMatrix[color] = {}
        sizes.forEach((size) => {
          stockMatrix[color][size] = 0
        })
      })

      // Second pass: populate data
      product.productVariantAssignments.forEach((assignment) => {
        const variant = assignment.productVariant
        const mainQty = assignment.mainStock?.quantity ?? 0
        const mainReserved = assignment.mainStock?.reservedQuantity ?? 0
        const warehouseQty = assignment.warehouseStocks.reduce(
          (sum, ws) => sum + ws.quantity,
          0
        )
        const warehouseReserved = assignment.warehouseStocks.reduce(
          (sum, ws) => sum + (ws.reservedQuantity ?? 0),
          0
        )
        // When warehouse is selected, only use warehouse stock
        const available = warehouseId
          ? Math.max(0, warehouseQty - warehouseReserved)
          : Math.max(
              0,
              mainQty + warehouseQty - mainReserved - warehouseReserved
            )

        if (variantType === "COLOR_SIZE" && variant.color && variant.size) {
          stockMatrix[variant.color.name][variant.size.name] = available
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

        variants.push({ name: variantName, available })
      })

      return {
        name: product.name,
        code: product.code,
        variantType,
        colors,
        sizes,
        stockMatrix,
        variants: variants.sort((a, b) => b.available - a.available),
      }
    })

    // Build message with warehouse name if provided
    const message = buildStockMessage(productData, introText, warehouseName)

    // Get groups
    const groups = await db.whatsAppGroup.findMany({
      where: { id: { in: groupIds } },
      select: { id: true, groupJid: true, name: true },
    })

    const details: Array<{
      groupId: string
      groupName: string
      success: boolean
      error?: string
    }> = []

    let sentCount = 0
    let failedCount = 0

    // Send to each group
    for (const group of groups) {
      try {
        // If image is provided, send image with message as caption
        const result = imageUrl
          ? await provider.sendGroupImage(group.groupJid, imageUrl, message)
          : await provider.sendGroupMessage(group.groupJid, message)

        if (result.ok) {
          sentCount++
          details.push({
            groupId: group.id,
            groupName: group.name,
            success: true,
          })

          // Record message in database
          await db.whatsAppGroupMessage.create({
            data: {
              groupId: group.id,
              text: message.substring(0, 500),
              sentAt: new Date(),
              status: "sent",
              sentBy: session.user.id,
            },
          })
        } else {
          failedCount++
          details.push({
            groupId: group.id,
            groupName: group.name,
            success: false,
            error: result.error,
          })
        }

        // Add delay between messages
        await new Promise((resolve) => setTimeout(resolve, 1000))
      } catch (error) {
        failedCount++
        details.push({
          groupId: group.id,
          groupName: group.name,
          success: false,
          error: error instanceof Error ? error.message : "Unknown error",
        })
      }
    }

    revalidatePath("/dashboards/admin/automation/whatsapp-reminders")

    return {
      success: sentCount > 0,
      sentCount,
      failedCount,
      details,
      error:
        failedCount > 0
          ? `Failed to send to ${failedCount} group(s)`
          : undefined,
    }
  } catch (error) {
    console.error("[WhatsApp Messaging] Stock update error:", error)
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to send stock update",
      sentCount: 0,
      failedCount: groupIds.length,
    }
  }
}

/**
 * Send a template message to selected groups
 */
export async function sendTemplateToGroups(
  groupIds: string[],
  templateContent: string,
  templateName: string
): Promise<SendStockUpdateResult> {
  await requirePermission("notifications:manage")

  const session = await auth()

  if (!session?.user?.id) {
    return {
      success: false,
      error: "Unauthorized",
      sentCount: 0,
      failedCount: 0,
    }
  }

  const hasAccess = await hasPermission(
    session.user.id,
    "dashboard:admin:access"
  )
  if (!hasAccess) {
    return {
      success: false,
      error: "Insufficient permissions",
      sentCount: 0,
      failedCount: 0,
    }
  }

  try {
    const provider = await getWasenderProvider()
    if (!provider) {
      return {
        success: false,
        error: "WhatsApp provider not configured",
        sentCount: 0,
        failedCount: 0,
      }
    }

    // Get groups
    const groups = await db.whatsAppGroup.findMany({
      where: { id: { in: groupIds } },
      select: { id: true, groupJid: true, name: true },
    })

    const details: Array<{
      groupId: string
      groupName: string
      success: boolean
      error?: string
    }> = []

    let sentCount = 0
    let failedCount = 0

    for (const group of groups) {
      try {
        const result = await provider.sendGroupMessage(
          group.groupJid,
          templateContent
        )

        if (result.ok) {
          sentCount++
          details.push({
            groupId: group.id,
            groupName: group.name,
            success: true,
          })

          await db.whatsAppGroupMessage.create({
            data: {
              groupId: group.id,
              text: `[${templateName}] ${templateContent.substring(0, 400)}`,
              sentAt: new Date(),
              status: "sent",
              sentBy: session.user.id,
            },
          })
        } else {
          failedCount++
          details.push({
            groupId: group.id,
            groupName: group.name,
            success: false,
            error: result.error,
          })
        }

        await new Promise((resolve) => setTimeout(resolve, 1000))
      } catch (error) {
        failedCount++
        details.push({
          groupId: group.id,
          groupName: group.name,
          success: false,
          error: error instanceof Error ? error.message : "Unknown error",
        })
      }
    }

    revalidatePath("/dashboards/admin/automation/whatsapp-reminders")

    return {
      success: sentCount > 0,
      sentCount,
      failedCount,
      details,
    }
  } catch (error) {
    console.error("[WhatsApp Messaging] Template error:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to send template",
      sentCount: 0,
      failedCount: groupIds.length,
    }
  }
}
