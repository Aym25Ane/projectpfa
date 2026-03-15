import type { Prisma } from "@prisma/client"

import { db } from "@/lib/prisma"

// Simple in-memory cache scoped to process. Keyed by `${userId}:${sessionVersion}`
// This avoids stale permissions after role changes because version increments.
const PERMISSION_TTL_MS = 60 * 1000 // 60s ttl
const permissionCache = new Map<
  string,
  { perms: Set<string>; expiresAt: number }
>()

// Cache for team member context
const TEAM_CONTEXT_TTL_MS = 5 * 60 * 1000 // 5 minutes
const teamContextCache = new Map<
  string,
  {
    context: {
      isTeamMember: boolean
      parentSellerId: string | null
      teamRoleId: string | null
    }
    expiresAt: number
  }
>()

function makeCacheKey(userId: string, version: number) {
  return `${userId}:${version}`
}

export function invalidateUserPermissionCache(userId: string) {
  // Remove all cache entries for this user
  for (const key of permissionCache.keys()) {
    if (key.startsWith(`${userId}:`)) permissionCache.delete(key)
  }
  // Also invalidate team context cache
  teamContextCache.delete(userId)
}

/**
 * Check if user is a team member and get their parent seller context
 */
export async function getTeamMemberContext(userId: string): Promise<{
  isTeamMember: boolean
  parentSellerId: string | null
  teamRoleId: string | null
}> {
  if (!userId) {
    return { isTeamMember: false, parentSellerId: null, teamRoleId: null }
  }

  // Check cache first
  const cached = teamContextCache.get(userId)
  const now = Date.now()
  if (cached && cached.expiresAt > now) {
    return cached.context
  }

  // Query database
  const membership = await db.sellerTeamMember.findUnique({
    where: { userId, status: "ACTIVE" },
    select: { sellerId: true, teamRoleId: true },
  })

  const context = membership
    ? {
        isTeamMember: true,
        parentSellerId: membership.sellerId,
        teamRoleId: membership.teamRoleId,
      }
    : { isTeamMember: false, parentSellerId: null, teamRoleId: null }

  // Cache the result
  teamContextCache.set(userId, {
    context,
    expiresAt: now + TEAM_CONTEXT_TTL_MS,
  })

  return context
}

/**
 * Get a user's own permissions from admin-assigned roles (not team role)
 * This is the "ceiling" for what they can delegate to team members
 */
async function getUserOwnPermissions(userId: string): Promise<Set<string>> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      userRoles: {
        select: {
          role: {
            select: {
              permissions: {
                select: { permission: { select: { name: true, id: true } } },
              },
            },
          },
        },
      },
    },
  })

  if (!user) return new Set()

  const permissions = new Set<string>()
  for (const ur of user.userRoles) {
    for (const rp of ur.role.permissions) {
      if (rp.permission) permissions.add(rp.permission.name)
    }
  }

  return permissions
}

/**
 * Returns a Set of permission names for a given user.
 * For sellers: Returns permissions from their admin-assigned roles
 * For team members: Returns permissions from their team role (validated against seller's)
 */
export async function getUserPermissions(userId: string): Promise<Set<string>> {
  if (!userId) return new Set()

  // Fetch sessionVersion once to build a cache key
  const base = await db.user.findUnique({
    where: { id: userId },
    select: { sessionVersion: true },
  })
  if (!base) return new Set()

  const key = makeCacheKey(userId, base.sessionVersion)
  const cached = permissionCache.get(key)
  const now = Date.now()
  if (cached && cached.expiresAt > now) return cached.perms

  // Check if user is a team member
  const teamContext = await getTeamMemberContext(userId)

  let perms: Set<string>

  if (
    teamContext.isTeamMember &&
    teamContext.parentSellerId &&
    teamContext.teamRoleId
  ) {
    // User is a team member - get permissions from team role
    // AND validate they're still within seller's permissions
    perms = await getTeamMemberEffectivePermissions(
      teamContext.parentSellerId,
      teamContext.teamRoleId
    )
  } else {
    // User is NOT a team member - use standard admin-assigned roles
    perms = await getUserOwnPermissions(userId)
  }

  permissionCache.set(key, { perms, expiresAt: now + PERMISSION_TTL_MS })
  return perms
}

/**
 * Get effective permissions for a team member
 * Returns only permissions that are:
 * 1. Assigned to their team role
 * 2. Still held by their parent seller (the ceiling)
 *
 * Also automatically grants dashboard:seller:access since team members
 * inherently need access to the seller dashboard
 */
async function getTeamMemberEffectivePermissions(
  sellerId: string,
  teamRoleId: string
): Promise<Set<string>> {
  // Get seller's current permissions (the ceiling)
  const sellerPermissions = await getUserOwnPermissions(sellerId)

  // Get team role's assigned permission IDs
  const teamRole = await db.sellerTeamRole.findUnique({
    where: { id: teamRoleId, isActive: true },
    select: { permissionIds: true },
  })

  if (!teamRole) return new Set()

  // Get permission names for the team role's permission IDs
  const permissions = await db.permission.findMany({
    where: { id: { in: teamRole.permissionIds } },
    select: { name: true },
  })

  // Return only permissions that the seller still has
  const effectivePerms = new Set<string>()
  for (const perm of permissions) {
    if (sellerPermissions.has(perm.name)) {
      effectivePerms.add(perm.name)
    }
  }

  // Team members automatically get seller dashboard access
  // This is not delegatable but inherent to being a team member
  if (sellerPermissions.has("dashboard:seller:access")) {
    effectivePerms.add("dashboard:seller:access")
  }

  return effectivePerms
}

/**
 * Get seller's delegatable permissions with full details
 * Returns permissions with ID, name, module for the team role editor UI
 * Excludes system-level permissions that shouldn't be delegated to team members
 */
export async function getSellerDelegatablePermissions(
  sellerId: string
): Promise<{ id: string; name: string; module: string }[]> {
  // System permissions that should NOT be delegatable to team members
  const NON_DELEGATABLE_PERMISSIONS = [
    "dashboard:admin:access",
    "dashboard:seller:access",
    "dashboard:warehouse:access",
    "dashboard:provider:access",
    "team:manage", // Team members shouldn't be able to manage other team members
  ]

  const user = await db.user.findUnique({
    where: { id: sellerId },
    select: {
      userRoles: {
        select: {
          role: {
            select: {
              permissions: {
                select: {
                  permission: {
                    select: { id: true, name: true, module: true },
                  },
                },
              },
            },
          },
        },
      },
    },
  })

  if (!user) return []

  // Deduplicate, flatten, and filter out non-delegatable permissions
  const permMap = new Map<
    string,
    { id: string; name: string; module: string }
  >()
  for (const ur of user.userRoles) {
    for (const rp of ur.role.permissions) {
      if (
        rp.permission &&
        !NON_DELEGATABLE_PERMISSIONS.includes(rp.permission.name)
      ) {
        permMap.set(rp.permission.id, rp.permission)
      }
    }
  }

  return Array.from(permMap.values()).sort(
    (a, b) => a.module.localeCompare(b.module) || a.name.localeCompare(b.name)
  )
}

/**
 * Get seller's delegatable permission IDs as a Set
 * Used for validation when creating/updating team roles
 */
export async function getSellerDelegatablePermissionIds(
  sellerId: string
): Promise<Set<string>> {
  const permissions = await getSellerDelegatablePermissions(sellerId)
  return new Set(permissions.map((p) => p.id))
}

/**
 * Checks whether a user has a specific permission by name.
 */
export async function hasPermission(userId: string, permission: string) {
  if (!permission) return false
  const perms = await getUserPermissions(userId)
  return perms.has(permission)
}

/**
 * Convenience: get role ids assigned to the user.
 */
export async function getUserRoleIds(userId: string): Promise<string[]> {
  if (!userId) return []
  const rows = await db.userRole.findMany({
    where: { userId },
    select: { roleId: true },
  })
  return rows.map((r) => r.roleId)
}

/**
 * Check if a user has a specific role by role name.
 * @deprecated Use `hasPermission(userId, "dashboard:xxx:access")` or a specific permission instead.
 * This function checks by hardcoded role name which breaks if roles are renamed.
 */
export async function hasRole(
  userId: string,
  roleName: string
): Promise<boolean> {
  if (!userId) return false

  const userRole = await db.userRole.findFirst({
    where: {
      userId,
      role: {
        name: roleName,
      },
    },
  })

  return !!userRole
}

/**
 * Increment a user's sessionVersion and record a UserRoleUpdate.
 * Use when changing roles/permissions that affect this user.
 */
export async function bumpUserSessionVersion(
  userId: string,
  tx?: Prisma.TransactionClient
): Promise<number> {
  const client = tx ?? db

  const updated = await client.user.update({
    where: { id: userId },
    data: { sessionVersion: { increment: 1 } },
    select: { sessionVersion: true },
  })

  await client.userRoleUpdate.create({
    data: { userId, version: updated.sessionVersion },
  })

  // Invalidate any cached permissions for this user
  invalidateUserPermissionCache(userId)

  return updated.sessionVersion
}

/**
 * Increment sessionVersion for multiple users in bulk and record UserRoleUpdate rows.
 * Prefer this when invalidating many users to keep transactions short.
 */
export async function bumpUsersSessionVersion(
  userIds: string[],
  tx?: Prisma.TransactionClient
): Promise<void> {
  const uniqueUserIds = Array.from(new Set(userIds.filter(Boolean)))
  if (!uniqueUserIds.length) return

  const client = tx ?? db

  await client.user.updateMany({
    where: { id: { in: uniqueUserIds } },
    data: { sessionVersion: { increment: 1 } },
  })

  const updatedUsers = await client.user.findMany({
    where: { id: { in: uniqueUserIds } },
    select: { id: true, sessionVersion: true },
  })

  if (updatedUsers.length) {
    await client.userRoleUpdate.createMany({
      data: updatedUsers.map((user) => ({
        userId: user.id,
        version: user.sessionVersion,
      })),
    })
  }

  for (const userId of uniqueUserIds) {
    invalidateUserPermissionCache(userId)
  }
}

/**
 * Invalidate sessions for all active team members of a seller
 * Use when seller's permissions change (admin action)
 */
export async function invalidateSellerTeamMemberSessions(
  sellerId: string,
  tx?: Prisma.TransactionClient
): Promise<void> {
  const client = tx ?? db

  const teamMembers = await client.sellerTeamMember.findMany({
    where: { sellerId, status: "ACTIVE" },
    select: { userId: true },
  })

  await bumpUsersSessionVersion(
    teamMembers.map((member) => member.userId),
    tx
  )
}

/**
 * Invalidate sessions for all team members assigned to a specific team role
 * Use when team role permissions are changed
 */
export async function invalidateTeamRoleMemberSessions(
  teamRoleId: string,
  tx?: Prisma.TransactionClient
): Promise<void> {
  const client = tx ?? db

  const members = await client.sellerTeamMember.findMany({
    where: { teamRoleId, status: "ACTIVE" },
    select: { userId: true },
  })

  await bumpUsersSessionVersion(
    members.map((member) => member.userId),
    tx
  )
}

/**
 * Check if a user is a team member (cannot create team roles/members themselves)
 */
export async function isTeamMember(userId: string): Promise<boolean> {
  const context = await getTeamMemberContext(userId)
  return context.isTeamMember
}
