import type { Prisma } from "@prisma/client"

import { db } from "@/lib/prisma"

// Simple in-memory cache scoped to process. Keyed by `${userId}:${sessionVersion}`
// This avoids stale permissions after role changes because version increments.
const PERMISSION_TTL_MS = 60 * 1000 // 60s ttl
const permissionCache = new Map<
  string,
  { perms: Set<string>; expiresAt: number }
>()

function makeCacheKey(userId: string, version: number) {
  return `${userId}:${version}`
}

export function invalidateUserPermissionCache(userId: string) {
  // Remove all cache entries for this user
  for (const key of permissionCache.keys()) {
    if (key.startsWith(`${userId}:`)) permissionCache.delete(key)
  }
}

/**
 * Returns a Set of permission names for a given user.
 * Joins: User -> UserRole -> Role -> RolePermission -> Permission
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

  // Not cached or expired: resolve permissions
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      userRoles: {
        select: {
          role: {
            select: {
              permissions: {
                select: { permission: { select: { name: true } } },
              },
            },
          },
        },
      },
    },
  })
  if (!user) return new Set()

  const names: string[] = []
  for (const ur of user.userRoles) {
    for (const rp of ur.role.permissions) {
      if (rp.permission?.name) names.push(rp.permission.name)
    }
  }
  const perms = new Set(names)

  permissionCache.set(key, { perms, expiresAt: now + PERMISSION_TTL_MS })
  return perms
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
 */
export async function hasRole(userId: string, roleName: string): Promise<boolean> {
  if (!userId) return false

  const userRole = await db.userRole.findFirst({
    where: {
      userId,
      role: {
        name: roleName
      }
    }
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
