import { cache } from "react"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

// =============================================================================
// Types
// =============================================================================

export interface WhatsAppConfigData {
  id: string
  provider: "wasender" | "meta"
  isActive: boolean

  // WasenderAPI
  wasenderApiKey: string | null
  wasenderDefaultDevice: string | null
  wasenderWebhookSecret: string | null
  wasenderApiBaseUrl: string | null

  // Meta Cloud API
  metaApiToken: string | null
  metaPhoneNumberId: string | null
  metaBusinessAccountId: string | null
  metaAppSecret: string | null
  metaVerifyToken: string | null

  // Rate limiting
  minDelayMs: number
  maxDelayMs: number
  rateLimitPerMinute: number

  // Compliance
  maxMessagesPerDay: number
  maxHoursPerDay: number
  maxConsecutiveDays: number
  targetResponseRate: number

  // Status
  webhookUrl: string | null
  inboundAllowedSellers: Record<string, string[]> | null
  lastHealthCheck: Date | null
  lastHealthStatus: string | null

  createdAt: Date
  updatedAt: Date
}

export interface WhatsAppStats {
  // Opt-out stats
  totalOptOuts: number
  recentOptOuts: number // Last 7 days

  // Message metrics
  messagesToday: number
  messagesThisWeek: number
  messagesThisMonth: number

  // Response rate
  averageResponseRate: number | null

  // Recent activity
  recentOptOutList: Array<{
    id: string
    phoneNumber: string
    optedOutAt: Date
    reason: string | null
  }>
}

// =============================================================================
// Queries
// =============================================================================

/**
 * Get WhatsApp configuration from database
 * Falls back to default values if no config exists
 */
export const getWhatsAppConfig = cache(
  async (): Promise<WhatsAppConfigData | null> => {
    await requirePermission("notifications:manage")

    const config = await db.whatsAppConfig.findFirst({
      orderBy: { createdAt: "desc" },
    })

    if (!config) {
      return null
    }

    return {
      id: config.id,
      provider: config.provider as "wasender" | "meta",
      isActive: config.isActive,

      wasenderApiKey: config.wasenderApiKey,
      wasenderDefaultDevice: config.wasenderDefaultDevice,
      wasenderWebhookSecret: config.wasenderWebhookSecret,
      wasenderApiBaseUrl: config.wasenderApiBaseUrl,

      metaApiToken: config.metaApiToken,
      metaPhoneNumberId: config.metaPhoneNumberId,
      metaBusinessAccountId: config.metaBusinessAccountId,
      metaAppSecret: config.metaAppSecret,
      metaVerifyToken: config.metaVerifyToken,

      minDelayMs: config.minDelayMs,
      maxDelayMs: config.maxDelayMs,
      rateLimitPerMinute: config.rateLimitPerMinute,

      maxMessagesPerDay: config.maxMessagesPerDay,
      maxHoursPerDay: config.maxHoursPerDay,
      maxConsecutiveDays: config.maxConsecutiveDays,
      targetResponseRate: config.targetResponseRate,

      webhookUrl: config.webhookUrl,
      inboundAllowedSellers:
        config.inboundAllowedSellers &&
        typeof config.inboundAllowedSellers === "object" &&
        !Array.isArray(config.inboundAllowedSellers)
          ? (config.inboundAllowedSellers as Record<string, string[]>)
          : null,
      lastHealthCheck: config.lastHealthCheck,
      lastHealthStatus: config.lastHealthStatus,

      createdAt: config.createdAt,
      updatedAt: config.updatedAt,
    }
  }
)

/**
 * Get WhatsApp statistics for the admin dashboard
 */
export const getWhatsAppStats = cache(async (): Promise<WhatsAppStats> => {
  await requirePermission("notifications:manage")

  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const weekAgo = new Date(today)
  weekAgo.setDate(weekAgo.getDate() - 7)
  const monthAgo = new Date(today)
  monthAgo.setDate(monthAgo.getDate() - 30)

  // Run queries in parallel
  const [
    totalOptOuts,
    recentOptOuts,
    recentOptOutList,
    todayMetrics,
    weekMetrics,
    monthMetrics,
  ] = await Promise.all([
    // Total opt-outs (where optedInAt is null)
    db.whatsAppOptOut.count({
      where: { optedInAt: null },
    }),

    // Recent opt-outs (last 7 days)
    db.whatsAppOptOut.count({
      where: {
        optedOutAt: { gte: weekAgo },
        optedInAt: null,
      },
    }),

    // Recent opt-out list for display
    db.whatsAppOptOut.findMany({
      where: { optedInAt: null },
      orderBy: { optedOutAt: "desc" },
      take: 10,
      select: {
        id: true,
        phoneNumber: true,
        optedOutAt: true,
        reason: true,
      },
    }),

    // Today's messages
    db.whatsAppMessageMetric.aggregate({
      where: { date: { gte: today } },
      _sum: { messagesSent: true },
    }),

    // This week's messages
    db.whatsAppMessageMetric.aggregate({
      where: { date: { gte: weekAgo } },
      _sum: { messagesSent: true },
    }),

    // This month's messages
    db.whatsAppMessageMetric.aggregate({
      where: { date: { gte: monthAgo } },
      _sum: { messagesSent: true },
      _avg: { responseRate: true },
    }),
  ])

  return {
    totalOptOuts,
    recentOptOuts,
    messagesToday: todayMetrics._sum.messagesSent ?? 0,
    messagesThisWeek: weekMetrics._sum.messagesSent ?? 0,
    messagesThisMonth: monthMetrics._sum.messagesSent ?? 0,
    averageResponseRate: monthMetrics._avg.responseRate ?? null,
    recentOptOutList,
  }
})

/**
 * Get paginated opt-out list
 */
export async function getOptOutList(
  page: number = 1,
  pageSize: number = 20,
  search?: string
) {
  await requirePermission("notifications:manage")

  const skip = (page - 1) * pageSize

  const where = search ? { phoneNumber: { contains: search } } : {}

  const [items, total] = await Promise.all([
    db.whatsAppOptOut.findMany({
      where,
      orderBy: { optedOutAt: "desc" },
      skip,
      take: pageSize,
    }),
    db.whatsAppOptOut.count({ where }),
  ])

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  }
}

/**
 * Get message metrics for a date range
 */
export async function getMessageMetrics(startDate: Date, endDate: Date) {
  await requirePermission("notifications:manage")

  return db.whatsAppMessageMetric.findMany({
    where: {
      date: {
        gte: startDate,
        lte: endDate,
      },
    },
    orderBy: { date: "asc" },
  })
}

// =============================================================================
// Group Management Types
// =============================================================================

export interface WhatsAppGroupData {
  id: string
  groupJid: string
  name: string
  description: string | null
  isActive: boolean
  isOwner: boolean
  participantCount: number
  createdAt: Date
  members: WhatsAppGroupMemberData[]
}

export interface WhatsAppGroupMemberData {
  id: string
  phoneNumber: string
  isAdmin: boolean
  seller: {
    id: string
    firstName: string
    lastName: string
  } | null
}

// =============================================================================
// Group Queries
// =============================================================================

/**
 * Get all WhatsApp groups with their members
 */
export const getWhatsAppGroups = cache(
  async (): Promise<WhatsAppGroupData[]> => {
    await requirePermission("notifications:manage")

    const groups = await db.whatsAppGroup.findMany({
      orderBy: { createdAt: "desc" },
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

    return groups.map((group) => ({
      id: group.id,
      groupJid: group.groupJid,
      name: group.name,
      description: group.description,
      isActive: group.isActive,
      isOwner: group.isOwner,
      participantCount: group.participantCount,
      createdAt: group.createdAt,
      members: group.members.map((m) => ({
        id: m.id,
        phoneNumber: m.phoneNumber,
        isAdmin: m.isAdmin,
        seller: m.seller,
      })),
    }))
  }
)

/**
 * Get a single WhatsApp group by ID
 */
export async function getWhatsAppGroup(
  groupId: string
): Promise<WhatsAppGroupData | null> {
  await requirePermission("notifications:manage")

  const group = await db.whatsAppGroup.findUnique({
    where: { id: groupId },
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

  if (!group) return null

  return {
    id: group.id,
    groupJid: group.groupJid,
    name: group.name,
    description: group.description,
    isActive: group.isActive,
    isOwner: group.isOwner,
    participantCount: group.participantCount,
    createdAt: group.createdAt,
    members: group.members.map((m) => ({
      id: m.id,
      phoneNumber: m.phoneNumber,
      isAdmin: m.isAdmin,
      seller: m.seller,
    })),
  }
}

/**
 * Get sellers with phone numbers (for adding to groups)
 * Returns all users with a non-empty phone number
 */
export async function getSellersWithPhones() {
  await requirePermission("notifications:manage")

  // Get users with phone numbers - more flexible query
  const users = await db.user.findMany({
    where: {
      phone: { not: "" },
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      phone: true,
      whatsappNumber: true,
      userRoles: {
        select: {
          role: {
            select: {
              name: true,
            },
          },
        },
      },
    },
    orderBy: { firstName: "asc" },
  })

  // Filter out users with null/undefined phones and return with roles
  return users
    .filter((u) => u.phone || u.whatsappNumber)
    .map((u) => ({
      id: u.id,
      firstName: u.firstName,
      lastName: u.lastName,
      phone: u.whatsappNumber || u.phone || "",
      roles: u.userRoles.map((ur: { role: { name: string } }) => ur.role.name),
    }))
}
