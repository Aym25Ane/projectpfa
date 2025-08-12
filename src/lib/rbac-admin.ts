import { db } from "@/lib/prisma"
import { bumpUserSessionVersion } from "@/lib/rbac"

export async function createRole(
  name: string,
  description?: string,
  isSystem = false
) {
  return db.role.create({ data: { name, description, isSystem } })
}

export async function upsertPermission(
  name: string,
  module: string,
  description?: string
) {
  return db.permission.upsert({
    where: { name },
    update: { module, description },
    create: { name, module, description },
  })
}

export async function assignPermissionsToRole(
  roleId: string,
  permissionNames: string[]
) {
  const perms = await db.permission.findMany({
    where: { name: { in: permissionNames } },
    select: { id: true },
  })
  await db.rolePermission.deleteMany({ where: { roleId } })
  if (!perms.length) return { count: 0 }
  const data = perms.map((p) => ({ roleId, permissionId: p.id }))
  await db.rolePermission.createMany({ data, skipDuplicates: true })
  return { count: data.length }
}

export async function assignRoleToUser(userId: string, roleId: string) {
  await db.userRole.upsert({
    where: { userId_roleId: { userId, roleId } },
    update: {},
    create: { userId, roleId },
  })
  await bumpUserSessionVersion(userId)
}

export async function revokeRoleFromUser(userId: string, roleId: string) {
  await db.userRole.deleteMany({ where: { userId, roleId } })
  await bumpUserSessionVersion(userId)
}

export async function grantPermissionDirectlyToUser(
  _userId: string,
  _permissionName: string
) {
  // Optional: If you want per-user overrides, consider a UserPermission table.
  // For now, recommended approach is role-based only.
  throw new Error(
    "Not implemented: consider a UserPermission model for direct grants"
  )
}
