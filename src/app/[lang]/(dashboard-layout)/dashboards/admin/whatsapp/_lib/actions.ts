"use server"

import { revalidatePath } from "next/cache"
import { auth } from "@/auth"
import { Prisma } from "@prisma/client"
import { z } from "zod"

import type { WasenderGroupsListResult } from "@/lib/whatsapp/providers/wasender.provider"
import type { WhatsAppGroupData } from "./queries"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { hasPermission } from "@/lib/rbac"
// =============================================================================
// Group Management Actions
// =============================================================================

import { WasenderProvider } from "@/lib/whatsapp/providers/wasender.provider"

// =============================================================================
// Schemas
// =============================================================================

const whatsAppConfigSchema = z.object({
  provider: z.enum(["wasender", "meta"]),
  isActive: z.boolean(),

  // WasenderAPI
  wasenderApiKey: z.string().optional().nullable(),
  wasenderDefaultDevice: z.string().optional().nullable(),
  wasenderWebhookSecret: z.string().optional().nullable(),
  wasenderApiBaseUrl: z.string().url().optional().nullable(),

  // Meta Cloud API
  metaApiToken: z.string().optional().nullable(),
  metaPhoneNumberId: z.string().optional().nullable(),
  metaBusinessAccountId: z.string().optional().nullable(),
  metaAppSecret: z.string().optional().nullable(),
  metaVerifyToken: z.string().optional().nullable(),

  // Rate limiting
  minDelayMs: z.number().min(1000).max(60000),
  maxDelayMs: z.number().min(1000).max(120000),
  rateLimitPerMinute: z.number().min(1).max(60),

  // Compliance
  maxMessagesPerDay: z.number().min(1).max(10000),
  maxHoursPerDay: z.number().min(1).max(24),
  maxConsecutiveDays: z.number().min(1).max(30),
  targetResponseRate: z.number().min(0).max(100),

  // Webhook
  webhookUrl: z.string().url().optional().nullable(),

  // Inbound seller authorization mapping
  inboundAllowedSellers: z.record(z.array(z.string())).optional().nullable(),
})

export type WhatsAppConfigInput = z.infer<typeof whatsAppConfigSchema>

function toNullableJsonInput(
  value: Record<string, string[]> | null | undefined
) {
  if (value === null) {
    return Prisma.JsonNull
  }

  return value
}

// =============================================================================
// Actions
// =============================================================================

export async function saveWhatsAppConfig(data: WhatsAppConfigInput) {
  await requirePermission("notifications:manage")

  const session = await auth()

  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" }
  }

  const hasAccess = await hasPermission(
    session.user.id,
    "dashboard:admin:access"
  )
  if (!hasAccess) {
    return { success: false, error: "Insufficient permissions" }
  }

  // Validate input
  const validated = whatsAppConfigSchema.safeParse(data)
  if (!validated.success) {
    return {
      success: false,
      error: "Invalid configuration",
      details: validated.error.flatten(),
    }
  }

  try {
    // Check if config exists
    const existing = await db.whatsAppConfig.findFirst()

    if (existing) {
      // Update existing config
      await db.whatsAppConfig.update({
        where: { id: existing.id },
        data: {
          ...validated.data,
          inboundAllowedSellers: toNullableJsonInput(
            validated.data.inboundAllowedSellers
          ),
          updatedBy: session.user.id,
        },
      })
    } else {
      // Create new config
      await db.whatsAppConfig.create({
        data: {
          ...validated.data,
          inboundAllowedSellers: toNullableJsonInput(
            validated.data.inboundAllowedSellers
          ),
          createdBy: session.user.id,
          updatedBy: session.user.id,
        },
      })
    }

    revalidatePath("/dashboards/admin/whatsapp")

    return { success: true }
  } catch (error) {
    console.error("[WhatsApp Config] Save error:", error)
    return {
      success: false,
      error: "Failed to save configuration",
    }
  }
}

export async function saveInboundAccessControl(
  mapping: Record<string, string[]>
) {
  await requirePermission("notifications:manage")

  const session = await auth()

  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" }
  }

  const hasAccess = await hasPermission(
    session.user.id,
    "dashboard:admin:access"
  )
  if (!hasAccess) {
    return { success: false, error: "Insufficient permissions" }
  }

  const parsed = z.record(z.array(z.string())).safeParse(mapping)
  if (!parsed.success) {
    return { success: false, error: "Invalid access mapping" }
  }

  const sanitized = Object.entries(parsed.data).reduce(
    (acc, [rawKey, values]) => {
      const key = rawKey.trim()
      if (!key) return acc

      const sellerIds = Array.from(
        new Set(values.map((value) => value.trim()).filter(Boolean))
      )

      if (sellerIds.length > 0) {
        acc[key] = sellerIds
      }

      return acc
    },
    {} as Record<string, string[]>
  )

  try {
    const existing = await db.whatsAppConfig.findFirst({
      orderBy: { createdAt: "desc" },
      select: { id: true },
    })

    if (existing) {
      await db.whatsAppConfig.update({
        where: { id: existing.id },
        data: {
          inboundAllowedSellers: toNullableJsonInput(
            Object.keys(sanitized).length > 0 ? sanitized : null
          ),
          updatedBy: session.user.id,
        },
      })
    } else {
      await db.whatsAppConfig.create({
        data: {
          provider: "wasender",
          isActive: false,
          inboundAllowedSellers: toNullableJsonInput(
            Object.keys(sanitized).length > 0 ? sanitized : null
          ),
          createdBy: session.user.id,
          updatedBy: session.user.id,
        },
      })
    }

    revalidatePath("/dashboards/admin/whatsapp")
    return { success: true }
  } catch (error) {
    console.error("[WhatsApp Config] Save inbound access error:", error)
    return {
      success: false,
      error: "Failed to save inbound access mapping",
    }
  }
}

const inboundEligibleSellersInputSchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(30),
  search: z.string().trim().max(120).optional().default(""),
  phoneFilter: z.enum(["all", "with-whatsapp-number"]).default("all"),
  excludeInboundKey: z.string().trim().max(120).optional(),
})

export async function getInboundEligibleSellersAction(input: {
  page?: number
  pageSize?: number
  search?: string
  phoneFilter?: "all" | "with-whatsapp-number"
  excludeInboundKey?: string
}) {
  await requirePermission("notifications:manage")

  const session = await auth()

  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" }
  }

  const hasAccess = await hasPermission(
    session.user.id,
    "dashboard:admin:access"
  )
  if (!hasAccess) {
    return { success: false, error: "Insufficient permissions" }
  }

  const parsedInput = inboundEligibleSellersInputSchema.safeParse(input ?? {})
  if (!parsedInput.success) {
    return { success: false, error: "Invalid request" }
  }

  const { page, pageSize, search, phoneFilter, excludeInboundKey } =
    parsedInput.data
  const normalizedSearch = search.trim()

  try {
    const config = await db.whatsAppConfig.findFirst({
      orderBy: { createdAt: "desc" },
      select: {
        inboundAllowedSellers: true,
      },
    })

    const rawInboundMap = config?.inboundAllowedSellers
    const inboundMap =
      rawInboundMap &&
      typeof rawInboundMap === "object" &&
      !Array.isArray(rawInboundMap)
        ? (rawInboundMap as Record<string, string[]>)
        : {}

    const assignedSellerIds = new Set<string>()

    for (const [inboundKey, sellerIds] of Object.entries(inboundMap)) {
      if (
        excludeInboundKey &&
        inboundKey.trim().toLowerCase() === excludeInboundKey.toLowerCase()
      ) {
        continue
      }

      for (const sellerId of sellerIds ?? []) {
        if (sellerId) {
          assignedSellerIds.add(sellerId)
        }
      }
    }

    const skip = (page - 1) * pageSize

    const where = {
      id:
        assignedSellerIds.size > 0
          ? { notIn: Array.from(assignedSellerIds) }
          : undefined,
      userRoles: {
        some: {
          role: {
            name: "seller",
          },
        },
      },
      OR: normalizedSearch
        ? [
            {
              firstName: {
                contains: normalizedSearch,
                mode: "insensitive" as const,
              },
            },
            {
              lastName: {
                contains: normalizedSearch,
                mode: "insensitive" as const,
              },
            },
            {
              phone: {
                contains: normalizedSearch,
                mode: "insensitive" as const,
              },
            },
            {
              whatsappNumber: {
                contains: normalizedSearch,
                mode: "insensitive" as const,
              },
            },
          ]
        : undefined,
      ...(phoneFilter === "with-whatsapp-number"
        ? { whatsappNumber: { not: "" } }
        : {}),
    }

    const [items, total] = await Promise.all([
      db.user.findMany({
        where,
        orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
        skip,
        take: pageSize,
        select: {
          id: true,
          firstName: true,
          lastName: true,
          phone: true,
          whatsappNumber: true,
        },
      }),
      db.user.count({ where }),
    ])

    const normalizedItems = items
      .map((seller) => ({
        id: seller.id,
        firstName: seller.firstName,
        lastName: seller.lastName,
        phone: (seller.whatsappNumber || seller.phone || "").trim(),
        hasWhatsAppNumber: Boolean(seller.whatsappNumber),
      }))
      .filter((seller) => Boolean(seller.phone))

    return {
      success: true,
      data: {
        items: normalizedItems,
        page,
        pageSize,
        total,
        hasMore: skip + items.length < total,
      },
    }
  } catch (error) {
    console.error("[WhatsApp Config] Fetch eligible sellers error:", error)
    return {
      success: false,
      error: "Failed to fetch sellers",
    }
  }
}

export async function testWhatsAppConnection() {
  await requirePermission("notifications:manage")

  const session = await auth()

  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" }
  }

  const hasAccess = await hasPermission(
    session.user.id,
    "dashboard:admin:access"
  )
  if (!hasAccess) {
    return { success: false, error: "Insufficient permissions" }
  }

  try {
    const config = await db.whatsAppConfig.findFirst()

    if (!config) {
      return { success: false, error: "No configuration found" }
    }

    if (!config.isActive) {
      return { success: false, error: "WhatsApp integration is disabled" }
    }

    // Test connection based on provider
    if (config.provider === "wasender") {
      if (!config.wasenderApiKey) {
        return { success: false, error: "WasenderAPI key not configured" }
      }

      // Test WasenderAPI connection
      const response = await fetch(
        `${config.wasenderApiBaseUrl || "https://api.wasenderapi.com/api/v1"}/getStatus`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${config.wasenderApiKey}`,
            "Content-Type": "application/json",
          },
        }
      )

      if (!response.ok) {
        const errorText = await response.text()
        return {
          success: false,
          error: `API returned ${response.status}: ${errorText}`,
        }
      }

      const data = await response.json()

      // Update health status
      await db.whatsAppConfig.update({
        where: { id: config.id },
        data: {
          lastHealthCheck: new Date(),
          lastHealthStatus: "healthy",
        },
      })

      return {
        success: true,
        data: {
          status: "connected",
          provider: "wasender",
          response: data,
        },
      }
    } else if (config.provider === "meta") {
      // TODO: Implement Meta Cloud API health check
      return {
        success: false,
        error: "Meta Cloud API health check not implemented yet",
      }
    }

    return { success: false, error: "Unknown provider" }
  } catch (error) {
    console.error("[WhatsApp Config] Test connection error:", error)

    // Update health status to unhealthy
    const config = await db.whatsAppConfig.findFirst()
    if (config) {
      await db.whatsAppConfig.update({
        where: { id: config.id },
        data: {
          lastHealthCheck: new Date(),
          lastHealthStatus: "unhealthy",
        },
      })
    }

    return {
      success: false,
      error: error instanceof Error ? error.message : "Connection test failed",
    }
  }
}

export async function removeOptOut(phoneNumber: string) {
  await requirePermission("notifications:manage")

  const session = await auth()

  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" }
  }

  const hasAccess = await hasPermission(
    session.user.id,
    "dashboard:admin:access"
  )
  if (!hasAccess) {
    return { success: false, error: "Insufficient permissions" }
  }

  try {
    await db.whatsAppOptOut.delete({
      where: { phoneNumber },
    })

    revalidatePath("/dashboards/admin/whatsapp")

    return { success: true }
  } catch (error) {
    console.error("[WhatsApp Config] Remove opt-out error:", error)
    return {
      success: false,
      error: "Failed to remove opt-out",
    }
  }
}

export async function addOptOut(phoneNumber: string, reason?: string) {
  await requirePermission("notifications:manage")

  const session = await auth()

  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" }
  }

  const hasAccess = await hasPermission(
    session.user.id,
    "dashboard:admin:access"
  )
  if (!hasAccess) {
    return { success: false, error: "Insufficient permissions" }
  }

  // Normalize phone number
  const normalized = phoneNumber.replace(/\D/g, "")

  if (!normalized || normalized.length < 9) {
    return { success: false, error: "Invalid phone number" }
  }

  try {
    await db.whatsAppOptOut.upsert({
      where: { phoneNumber: normalized },
      create: {
        phoneNumber: normalized,
        reason: reason || "ADMIN_BLOCK",
        optedOutAt: new Date(),
      },
      update: {
        reason: reason || "ADMIN_BLOCK",
        optedOutAt: new Date(),
        optedInAt: null,
      },
    })

    revalidatePath("/dashboards/admin/whatsapp")

    return { success: true }
  } catch (error) {
    console.error("[WhatsApp Config] Add opt-out error:", error)
    return {
      success: false,
      error: "Failed to block number",
    }
  }
}

async function getWasenderProvider(): Promise<WasenderProvider | null> {
  const config = await db.whatsAppConfig.findFirst()

  if (!config || config.provider !== "wasender" || !config.wasenderApiKey) {
    return null
  }

  return new WasenderProvider({
    apiKey: config.wasenderApiKey,
    baseUrl: config.wasenderApiBaseUrl || undefined,
    webhookSecret: config.wasenderWebhookSecret || undefined,
  })
}

/**
 * Create a new WhatsApp group
 */
export async function createGroupAction(
  name: string,
  phoneNumbers: string[] = []
): Promise<{ success: boolean; error?: string; groupId?: string }> {
  await requirePermission("notifications:manage")

  const session = await auth()

  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" }
  }

  const hasAccess = await hasPermission(
    session.user.id,
    "dashboard:admin:access"
  )
  if (!hasAccess) {
    return { success: false, error: "Insufficient permissions" }
  }

  try {
    const provider = await getWasenderProvider()
    if (!provider) {
      return { success: false, error: "WhatsApp provider not configured" }
    }

    // Create group via WasenderAPI
    const result = await provider.createGroup(name, phoneNumbers)

    if (!result.ok || !result.groupJid) {
      return { success: false, error: result.error || "Failed to create group" }
    }

    // Save group to database
    const group = await db.whatsAppGroup.create({
      data: {
        groupJid: result.groupJid,
        name: result.name || name,
        isActive: true,
        isOwner: true,
        participantCount: result.participants?.length || 0,
        createdOnWhatsApp: result.createdAt,
        createdBy: session.user.id,
        updatedBy: session.user.id,
      },
    })

    // Save members if any
    if (result.participants && result.participants.length > 0) {
      await db.whatsAppGroupMember.createMany({
        data: result.participants.map((p) => ({
          groupId: group.id,
          phoneNumber: p.jid.replace(/@s\.whatsapp\.net$/, ""),
          participantJid: p.jid,
          isAdmin: p.isAdmin,
        })),
      })
    }

    revalidatePath("/dashboards/admin/whatsapp")

    return { success: true, groupId: group.id }
  } catch (error) {
    console.error("[WhatsApp Groups] Create error:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to create group",
    }
  }
}

/**
 * Sync groups from WhatsApp
 */
export async function syncGroupsFromWhatsApp(): Promise<{
  success: boolean
  error?: string
  groups?: WhatsAppGroupData[]
}> {
  await requirePermission("notifications:manage")

  const session = await auth()

  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" }
  }

  const hasAccess = await hasPermission(
    session.user.id,
    "dashboard:admin:access"
  )
  if (!hasAccess) {
    return { success: false, error: "Insufficient permissions" }
  }

  try {
    const provider = await getWasenderProvider()
    if (!provider) {
      return { success: false, error: "WhatsApp provider not configured" }
    }

    // Get groups from WasenderAPI
    const result: WasenderGroupsListResult = await provider.getGroups()

    if (!result.ok) {
      return { success: false, error: result.error || "Failed to fetch groups" }
    }

    // Sync each group to database
    const syncedGroups: WhatsAppGroupData[] = []

    for (const group of result.groups) {
      // Upsert group
      const dbGroup = await db.whatsAppGroup.upsert({
        where: { groupJid: group.groupJid },
        create: {
          groupJid: group.groupJid,
          name: group.name,
          isActive: true,
          isOwner: group.isAdmin,
          participantCount: group.participantCount,
          createdBy: session.user.id,
          updatedBy: session.user.id,
        },
        update: {
          name: group.name,
          participantCount: group.participantCount,
          isOwner: group.isAdmin,
          updatedBy: session.user.id,
        },
        include: {
          members: {
            where: { removedAt: null },
            include: {
              seller: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                },
              },
            },
          },
        },
      })

      syncedGroups.push({
        id: dbGroup.id,
        groupJid: dbGroup.groupJid,
        name: dbGroup.name,
        description: dbGroup.description,
        isActive: dbGroup.isActive,
        isOwner: dbGroup.isOwner,
        participantCount: dbGroup.participantCount,
        createdAt: dbGroup.createdAt,
        members: dbGroup.members.map((m) => ({
          id: m.id,
          phoneNumber: m.phoneNumber,
          isAdmin: m.isAdmin,
          seller: m.seller,
        })),
      })
    }

    revalidatePath("/dashboards/admin/whatsapp")

    return { success: true, groups: syncedGroups }
  } catch (error) {
    console.error("[WhatsApp Groups] Sync error:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to sync groups",
    }
  }
}

/**
 * Add members to a group
 */
export async function addMembersToGroup(
  groupId: string,
  phoneNumbers: string[]
): Promise<{ success: boolean; error?: string; addedCount?: number }> {
  await requirePermission("notifications:manage")

  const session = await auth()

  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" }
  }

  const hasAccess = await hasPermission(
    session.user.id,
    "dashboard:admin:access"
  )
  if (!hasAccess) {
    return { success: false, error: "Insufficient permissions" }
  }

  try {
    // Get group from database
    const group = await db.whatsAppGroup.findUnique({
      where: { id: groupId },
    })

    if (!group) {
      return { success: false, error: "Group not found" }
    }

    const provider = await getWasenderProvider()
    if (!provider) {
      return { success: false, error: "WhatsApp provider not configured" }
    }

    // Add participants via WasenderAPI
    const result = await provider.addGroupParticipants(
      group.groupJid,
      phoneNumbers
    )

    if (!result.ok) {
      return { success: false, error: result.error || "Failed to add members" }
    }

    // Save successful additions to database
    const addedPhones = result.results
      .filter((r) => r.status === "added")
      .map((r) => r.phoneNumber)

    if (addedPhones.length > 0) {
      // Try to find matching sellers
      const sellers = await db.user.findMany({
        where: {
          phone: { in: addedPhones.map((p) => p.replace(/\D/g, "")) },
        },
        select: { id: true, phone: true },
      })

      const sellerMap = new Map(sellers.map((s) => [s.phone, s.id]))

      await db.whatsAppGroupMember.createMany({
        data: addedPhones.map((phone) => ({
          groupId: group.id,
          phoneNumber: phone.replace(/\D/g, ""),
          sellerId: sellerMap.get(phone.replace(/\D/g, "")) || null,
          addStatus: "added",
        })),
        skipDuplicates: true,
      })

      // Update participant count
      await db.whatsAppGroup.update({
        where: { id: groupId },
        data: {
          participantCount: { increment: addedPhones.length },
          updatedBy: session.user.id,
        },
      })
    }

    revalidatePath("/dashboards/admin/whatsapp")

    return { success: true, addedCount: addedPhones.length }
  } catch (error) {
    console.error("[WhatsApp Groups] Add members error:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to add members",
    }
  }
}

/**
 * Remove a member from a group
 */
export async function removeMemberFromGroup(
  groupId: string,
  phoneNumber: string
): Promise<{ success: boolean; error?: string }> {
  await requirePermission("notifications:manage")

  const session = await auth()

  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" }
  }

  const hasAccess = await hasPermission(
    session.user.id,
    "dashboard:admin:access"
  )
  if (!hasAccess) {
    return { success: false, error: "Insufficient permissions" }
  }

  try {
    const group = await db.whatsAppGroup.findUnique({
      where: { id: groupId },
    })

    if (!group) {
      return { success: false, error: "Group not found" }
    }

    const provider = await getWasenderProvider()
    if (!provider) {
      return { success: false, error: "WhatsApp provider not configured" }
    }

    // Remove participant via WasenderAPI
    const result = await provider.removeGroupParticipants(group.groupJid, [
      phoneNumber,
    ])

    if (!result.ok) {
      return {
        success: false,
        error: result.error || "Failed to remove member",
      }
    }

    // Mark as removed in database
    await db.whatsAppGroupMember.updateMany({
      where: {
        groupId: group.id,
        phoneNumber: phoneNumber.replace(/\D/g, ""),
      },
      data: {
        removedAt: new Date(),
      },
    })

    // Update participant count
    await db.whatsAppGroup.update({
      where: { id: groupId },
      data: {
        participantCount: { decrement: 1 },
        updatedBy: session.user.id,
      },
    })

    revalidatePath("/dashboards/admin/whatsapp")

    return { success: true }
  } catch (error) {
    console.error("[WhatsApp Groups] Remove member error:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to remove member",
    }
  }
}

/**
 * Send a message to a group
 */
export async function sendGroupMessageAction(
  groupId: string,
  message: string
): Promise<{ success: boolean; error?: string }> {
  await requirePermission("notifications:manage")

  const session = await auth()

  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" }
  }

  const hasAccess = await hasPermission(
    session.user.id,
    "dashboard:admin:access"
  )
  if (!hasAccess) {
    return { success: false, error: "Insufficient permissions" }
  }

  try {
    const group = await db.whatsAppGroup.findUnique({
      where: { id: groupId },
    })

    if (!group) {
      return { success: false, error: "Group not found" }
    }

    const provider = await getWasenderProvider()
    if (!provider) {
      return { success: false, error: "WhatsApp provider not configured" }
    }

    // Send message via WasenderAPI
    const result = await provider.sendGroupMessage(group.groupJid, message)

    if (!result.ok) {
      // Log failed message
      await db.whatsAppGroupMessage.create({
        data: {
          groupId: group.id,
          text: message,
          status: "failed",
          errorMessage: result.error,
          sentBy: session.user.id,
        },
      })
      return { success: false, error: result.error || "Failed to send message" }
    }

    // Log successful message
    await db.whatsAppGroupMessage.create({
      data: {
        groupId: group.id,
        messageId: result.messageId || null,
        text: message,
        status: "sent",
        sentBy: session.user.id,
      },
    })

    return { success: true }
  } catch (error) {
    console.error("[WhatsApp Groups] Send message error:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to send message",
    }
  }
}

/**
 * Delete a group from tracking (doesn't delete from WhatsApp)
 */
export async function deleteGroupAction(
  groupId: string
): Promise<{ success: boolean; error?: string }> {
  await requirePermission("notifications:manage")

  const session = await auth()

  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" }
  }

  const hasAccess = await hasPermission(
    session.user.id,
    "dashboard:admin:access"
  )
  if (!hasAccess) {
    return { success: false, error: "Insufficient permissions" }
  }

  try {
    await db.whatsAppGroup.delete({
      where: { id: groupId },
    })

    revalidatePath("/dashboards/admin/whatsapp")

    return { success: true }
  } catch (error) {
    console.error("[WhatsApp Groups] Delete error:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to delete group",
    }
  }
}
