/**
 * Data Scoping Utilities for Seller Team Management
 *
 * These utilities ensure team members only see and interact with
 * their parent seller's data.
 */

import { db } from "@/lib/prisma"
import { getTeamMemberContext } from "@/lib/rbac"

/**
 * Get the effective seller ID for data queries
 * - If user is a seller: returns their own ID
 * - If user is a team member: returns their parent seller's ID
 *
 * This should be used for ALL seller-scoped queries (orders, products, etc.)
 */
export async function getEffectiveSellerId(userId: string): Promise<string> {
  const context = await getTeamMemberContext(userId)

  if (context.isTeamMember && context.parentSellerId) {
    return context.parentSellerId
  }

  return userId // User is the seller themselves
}

/**
 * Get the actor ID for audit/logging purposes
 * Always returns the actual user ID (not the parent seller)
 * This is used to track WHO performed an action
 */
export function getActorId(userId: string): string {
  return userId
}

/**
 * Get full seller context including team info
 * Useful for displaying the correct store name in UI
 */
export async function getSellerContext(userId: string): Promise<{
  effectiveSellerId: string
  actorId: string
  isTeamMember: boolean
  parentSellerInfo: {
    id: string
    storeName: string | null
    firstName: string
    lastName: string
  } | null
  teamMemberInfo: {
    displayName: string | null
    teamRoleName: string | null
  } | null
}> {
  const context = await getTeamMemberContext(userId)

  if (context.isTeamMember && context.parentSellerId) {
    // Get parent seller info
    const [parentSeller, teamMember] = await Promise.all([
      db.user.findUnique({
        where: { id: context.parentSellerId },
        select: {
          id: true,
          storeName: true,
          firstName: true,
          lastName: true,
        },
      }),
      db.sellerTeamMember.findUnique({
        where: { userId },
        select: {
          displayName: true,
          teamRole: { select: { name: true } },
        },
      }),
    ])

    return {
      effectiveSellerId: context.parentSellerId,
      actorId: userId,
      isTeamMember: true,
      parentSellerInfo: parentSeller,
      teamMemberInfo: teamMember
        ? {
            displayName: teamMember.displayName,
            teamRoleName: teamMember.teamRole?.name ?? null,
          }
        : null,
    }
  }

  // User is a seller, not a team member
  return {
    effectiveSellerId: userId,
    actorId: userId,
    isTeamMember: false,
    parentSellerInfo: null,
    teamMemberInfo: null,
  }
}

/**
 * Validate that a user can access a specific resource owned by a seller
 * Returns true if:
 * - User is the seller who owns the resource
 * - User is an active team member of the seller who owns the resource
 */
export async function canAccessSellerResource(
  userId: string,
  resourceSellerId: string
): Promise<boolean> {
  const effectiveSellerId = await getEffectiveSellerId(userId)
  return effectiveSellerId === resourceSellerId
}

/**
 * Build a where clause for seller-scoped queries
 * This helper ensures consistent scoping across all data access
 */
export async function buildSellerWhereClause(
  userId: string,
  sellerIdField: string = "sellerId"
): Promise<Record<string, string>> {
  const effectiveSellerId = await getEffectiveSellerId(userId)
  return { [sellerIdField]: effectiveSellerId }
}
