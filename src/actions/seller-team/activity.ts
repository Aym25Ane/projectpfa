"use server"

import { headers } from "next/headers"
import { auth } from "@/auth"

import { db } from "@/lib/prisma"
import { getTeamMemberContext } from "@/lib/rbac"

/**
 * Log an activity for the current team member
 * This is called automatically by other actions when team members perform actions
 */
export async function logTeamMemberActivity(data: {
  action: string
  resourceType?: string
  resourceId?: string
  metadata?: Record<string, unknown>
}): Promise<void> {
  const session = await auth()
  if (!session?.user?.id) return

  // Check if user is a team member
  const context = await getTeamMemberContext(session.user.id)
  if (!context.isTeamMember) return

  // Get the team membership
  const membership = await db.sellerTeamMember.findUnique({
    where: { userId: session.user.id, status: "ACTIVE" },
    select: { id: true },
  })
  if (!membership) return

  // Get request headers for IP and user agent
  const headersList = await headers()
  const ipAddress =
    headersList.get("x-forwarded-for")?.split(",")[0] ??
    headersList.get("x-real-ip") ??
    undefined
  const userAgent = headersList.get("user-agent") ?? undefined

  await db.teamMemberActivityLog.create({
    data: {
      teamMemberId: membership.id,
      action: data.action,
      resourceType: data.resourceType,
      resourceId: data.resourceId,
      metadata: data.metadata
        ? JSON.parse(JSON.stringify(data.metadata))
        : undefined,
      ipAddress,
      userAgent,
    },
  })
}

/**
 * Helper to wrap actions with automatic activity logging
 * Use this to add logging to existing actions
 */
export function withActivityLog<TArgs extends unknown[], TResult>(
  action: string,
  fn: (...args: TArgs) => Promise<TResult>,
  getContext?: (
    result: TResult,
    ...args: TArgs
  ) => {
    resourceType?: string
    resourceId?: string
    metadata?: Record<string, unknown>
  }
): (...args: TArgs) => Promise<TResult> {
  return async (...args: TArgs): Promise<TResult> => {
    const result = await fn(...args)

    // Log the activity in the background
    const context = getContext?.(result, ...args) ?? {}
    logTeamMemberActivity({
      action,
      ...context,
    }).catch(console.error) // Don't fail the action if logging fails

    return result
  }
}

/**
 * Common activity types for reference
 */
export const ActivityTypes = {
  // Authentication
  LOGIN: "auth:login",
  LOGOUT: "auth:logout",

  // Orders
  ORDER_CREATED: "order:created",
  ORDER_UPDATED: "order:updated",
  ORDER_CANCELLED: "order:cancelled",
  ORDER_VIEWED: "order:viewed",

  // Products
  PRODUCT_VIEWED: "product:viewed",

  // Customers
  CUSTOMER_VIEWED: "customer:viewed",
  CUSTOMER_CONTACTED: "customer:contacted",
} as const

export type ActivityType = (typeof ActivityTypes)[keyof typeof ActivityTypes]
