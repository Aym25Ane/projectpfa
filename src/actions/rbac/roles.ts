"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { bumpUserSessionVersion } from "@/lib/rbac"

const CreateRoleSchema = z.object({
  name: z.string().min(2).max(50),
  description: z.string().max(200).optional().or(z.literal("")),
})

const UpdateRoleSchema = z.object({
  id: z.string().cuid(),
  name: z.string().min(2).max(50).optional(),
  description: z.string().max(200).optional().or(z.literal("")),
})

export async function listRoles() {
  await requirePermission("roles:manage")
  const [roles, perms] = await Promise.all([
    db.role.findMany({
      orderBy: { name: "asc" },
      include: {
        permissions: { include: { permission: true } },
        users: true,
      },
    }),
    db.permission.findMany({ orderBy: { name: "asc" } }),
  ])
  return { roles, permissions: perms }
}

export async function createRole(formData: FormData) {
  await requirePermission("roles:manage")
  const parsed = CreateRoleSchema.safeParse({
    name: formData.get("name") ?? "",
    description: formData.get("description") ?? "",
  })
  if (!parsed.success) {
    return { ok: false, error: "Invalid data" }
  }
  const { name, description } = parsed.data
  const exists = await db.role.findUnique({ where: { name } })
  if (exists) return { ok: false, error: "Role name already exists" }

  const created = await db.role.create({
    data: { name, description: description || undefined, isSystem: false },
  })
  const role = await db.role.findUnique({
    where: { id: created.id },
    include: { permissions: { include: { permission: true } }, users: true },
  })
  revalidatePath("/", "layout")
  return { ok: true, role }
}

export async function updateRole(formData: FormData) {
  await requirePermission("roles:manage")
  const parsed = UpdateRoleSchema.safeParse({
    id: formData.get("id") ?? "",
    name: formData.get("name") ?? undefined,
    description: formData.get("description") ?? undefined,
  })
  if (!parsed.success) return { ok: false, error: "Invalid data" }
  const { id, name, description } = parsed.data

  const role = await db.role.findUnique({ where: { id } })
  if (!role) return { ok: false, error: "Role not found" }
  if (role.isSystem && name && name !== role.name) {
    return { ok: false, error: "Cannot rename system role" }
  }
  const updated = await db.role.update({
    where: { id },
    data: {
      name: name && !role.isSystem ? name : undefined,
      description: description === "" ? null : description,
    },
  })
  const hydrated = await db.role.findUnique({
    where: { id: updated.id },
    include: { permissions: { include: { permission: true } }, users: true },
  })
  revalidatePath("/", "layout")
  return { ok: true, role: hydrated }
}

export async function deleteRole(roleId: string) {
  await requirePermission("roles:manage")
  const role = await db.role.findUnique({
    where: { id: roleId },
    include: { users: true },
  })
  if (!role) return { ok: false, error: "Role not found" }
  if (role.isSystem) return { ok: false, error: "Cannot delete system role" }
  if (role.users.length > 0)
    return { ok: false, error: "Role assigned to users" }

  await db.role.delete({ where: { id: roleId } })
  revalidatePath("/", "layout")
  return { ok: true }
}

export async function setRolePermissions(
  roleId: string,
  permissionIds: string[]
) {
  await requirePermission("roles:manage")
  const role = await db.role.findUnique({ where: { id: roleId } })
  if (!role) return { ok: false, error: "Role not found" }

  await db.$transaction(
    async (tx) => {
      await tx.rolePermission.deleteMany({ where: { roleId } })
      if (permissionIds.length) {
        await tx.rolePermission.createMany({
          data: permissionIds.map((pid) => ({ roleId, permissionId: pid })),
        })
      }
      // bump sessionVersion for all users with this role
      const userRoles = await tx.userRole.findMany({
        where: { roleId },
        select: { userId: true },
      })
      const uniqueUserIds = Array.from(new Set(userRoles.map((u) => u.userId)))
      for (const uid of uniqueUserIds) {
        await bumpUserSessionVersion(uid, tx)
      }
    },
    { timeout: 30000 }
  )

  const roleOut = await db.role.findUnique({
    where: { id: roleId },
    include: { permissions: { include: { permission: true } }, users: true },
  })
  revalidatePath("/", "layout")
  return { ok: true, role: roleOut }
}

export async function assignRoleToUser(userId: string, roleId: string) {
  await requirePermission("users:assign-role")
  const role = await db.role.findUnique({ where: { id: roleId } })
  if (!role) return { ok: false, error: "Role not found" }
  await db.userRole.upsert({
    where: { userId_roleId: { userId, roleId } },
    update: {},
    create: { userId, roleId },
  })
  await bumpUserSessionVersion(userId)
  revalidatePath("/", "layout")
  return { ok: true }
}

export async function revokeRoleFromUser(userId: string, roleId: string) {
  await requirePermission("users:assign-role")
  await db.userRole.deleteMany({ where: { userId, roleId } })
  await bumpUserSessionVersion(userId)
  revalidatePath("/", "layout")
  return { ok: true }
}
