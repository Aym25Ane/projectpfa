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
