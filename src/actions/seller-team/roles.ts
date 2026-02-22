"use server"

import { revalidatePath } from "next/cache"
import { auth } from "@/auth"
import { z } from "zod"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import {
  getSellerDelegatablePermissionIds,
  getSellerDelegatablePermissions,
  invalidateTeamRoleMemberSessions,
  isTeamMember,
} from "@/lib/rbac"

// ============ Validation Schemas ============

const CreateTeamRoleSchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(50, "Name too long"),
  description: z
    .string()
    .max(200, "Description too long")
    .optional()
    .or(z.literal("")),
  permissionIds: z.array(z.string()).min(1, "Select at least one permission"),
})

const UpdateTeamRoleSchema = z.object({
  id: z.string().cuid(),
  name: z.string().min(2).max(50).optional(),
  description: z.string().max(200).optional().or(z.literal("")),
  permissionIds: z.array(z.string()).optional(),
})

// ============ Types ============

export type TeamRole = {
  id: string
  name: string
  description: string | null
  permissionIds: string[]
  isActive: boolean
  createdAt: Date
  updatedAt: Date
  _count: {
    members: number
  }
}

export type DelegatablePermission = {
  id: string
  name: string
  module: string
}

// ============ Queries ============

/**
 * Get all team roles for the current seller
 */
export async function getSellerTeamRoles(): Promise<{
  success: boolean
  data: TeamRole[]
  error?: string
}> {
  await requirePermission("team:manage")

  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, data: [], error: "Unauthorized" }
  }

  // Team members cannot access team management
  if (await isTeamMember(session.user.id)) {
    return {
      success: false,
      data: [],
      error: "Team members cannot manage team roles",
    }
  }

  const roles = await db.sellerTeamRole.findMany({
    where: { sellerId: session.user.id },
    orderBy: { name: "asc" },
    include: {
      _count: {
        select: { teamMembers: { where: { status: { not: "REMOVED" } } } },
      },
    },
  })

  // Transform _count to match the expected shape
  const transformedRoles = roles.map((r) => ({
    ...r,
    _count: { members: r._count.teamMembers },
  }))

  return { success: true, data: transformedRoles }
}

/**
 * Get seller's delegatable permissions for the role editor UI
 */
export async function getDelegatablePermissions(): Promise<{
  success: boolean
  data: DelegatablePermission[]
  error?: string
}> {
  await requirePermission("team:manage")

  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, data: [], error: "Unauthorized" }
  }

  // Team members cannot access team management
  if (await isTeamMember(session.user.id)) {
    return {
      success: false,
      data: [],
      error: "Team members cannot manage team roles",
    }
  }

  const permissions = await getSellerDelegatablePermissions(session.user.id)
  return { success: true, data: permissions }
}

/**
 * Get a single team role by ID
 */
export async function getTeamRole(roleId: string): Promise<{
  success: boolean
  data?: TeamRole
  error?: string
}> {
  await requirePermission("team:manage")

  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" }
  }

  const role = await db.sellerTeamRole.findUnique({
    where: { id: roleId, sellerId: session.user.id },
    include: {
      _count: {
        select: { teamMembers: { where: { status: { not: "REMOVED" } } } },
      },
    },
  })

  if (!role) {
    return { success: false, error: "Role not found" }
  }

  return {
    success: true,
    data: { ...role, _count: { members: role._count.teamMembers } },
  }
}

// ============ Mutations ============

/**
 * Create a new team role
 */
export async function createTeamRole(data: {
  name: string
  description?: string
  permissionIds: string[]
}): Promise<{ success: boolean; data?: TeamRole; error?: string }> {
  await requirePermission("team:manage")

  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" }
  }

  // Team members cannot create team roles
  if (await isTeamMember(session.user.id)) {
    return { success: false, error: "Team members cannot create team roles" }
  }

  // Validate input
  const parsed = CreateTeamRoleSchema.safeParse(data)
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.errors[0]?.message ?? "Invalid data",
    }
  }

  const { name, description, permissionIds } = parsed.data

  // Check if role name already exists for this seller
  const existing = await db.sellerTeamRole.findUnique({
    where: { sellerId_name: { sellerId: session.user.id, name } },
  })
  if (existing) {
    return { success: false, error: "A role with this name already exists" }
  }

  // Validate all permissionIds are within seller's permissions
  const validPermIds = await getSellerDelegatablePermissionIds(session.user.id)
  for (const pid of permissionIds) {
    if (!validPermIds.has(pid)) {
      return { success: false, error: "Cannot grant permission you don't have" }
    }
  }

  // Create the team role
  const role = await db.sellerTeamRole.create({
    data: {
      sellerId: session.user.id,
      name,
      description: description || null,
      permissionIds,
    },
    include: {
      _count: {
        select: { teamMembers: { where: { status: { not: "REMOVED" } } } },
      },
    },
  })

  revalidatePath("/dashboards/seller/team")
  return {
    success: true,
    data: { ...role, _count: { members: role._count.teamMembers } },
  }
}

/**
 * Update an existing team role
 */
export async function updateTeamRole(
  roleId: string,
  data: {
    name?: string
    description?: string
    permissionIds?: string[]
  }
): Promise<{ success: boolean; data?: TeamRole; error?: string }> {
  await requirePermission("team:manage")

  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" }
  }

  // Validate input
  const parsed = UpdateTeamRoleSchema.safeParse({ id: roleId, ...data })
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.errors[0]?.message ?? "Invalid data",
    }
  }

  const { id, name, description, permissionIds } = parsed.data

  // Verify role belongs to this seller
  const existing = await db.sellerTeamRole.findUnique({
    where: { id, sellerId: session.user.id },
  })
  if (!existing) {
    return { success: false, error: "Role not found" }
  }

  // Check for name conflicts if updating name
  if (name && name !== existing.name) {
    const nameConflict = await db.sellerTeamRole.findUnique({
      where: { sellerId_name: { sellerId: session.user.id, name } },
    })
    if (nameConflict) {
      return { success: false, error: "A role with this name already exists" }
    }
  }

  // If updating permissions, validate against seller's
  if (permissionIds) {
    const validPermIds = await getSellerDelegatablePermissionIds(
      session.user.id
    )
    for (const pid of permissionIds) {
      if (!validPermIds.has(pid)) {
        return {
          success: false,
          error: "Cannot grant permission you don't have",
        }
      }
    }
  }

  // Update role
  const role = await db.$transaction(async (tx) => {
    const updated = await tx.sellerTeamRole.update({
      where: { id },
      data: {
        name: name || undefined,
        description: description === "" ? null : description,
        permissionIds: permissionIds || undefined,
      },
      include: {
        _count: {
          select: { teamMembers: { where: { status: { not: "REMOVED" } } } },
        },
      },
    })

    // If permissions changed, invalidate sessions for all members with this role
    if (permissionIds) {
      await invalidateTeamRoleMemberSessions(id, tx)
    }

    return updated
  })

  revalidatePath("/dashboards/seller/team")
  return {
    success: true,
    data: { ...role, _count: { members: role._count.teamMembers } },
  }
}

/**
 * Delete a team role (only if no active members)
 */
export async function deleteTeamRole(
  roleId: string
): Promise<{ success: boolean; error?: string }> {
  await requirePermission("team:manage")

  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" }
  }

  // Verify role belongs to this seller
  const role = await db.sellerTeamRole.findUnique({
    where: { id: roleId, sellerId: session.user.id },
    include: {
      _count: {
        select: { teamMembers: { where: { status: { not: "REMOVED" } } } },
      },
    },
  })

  if (!role) {
    return { success: false, error: "Role not found" }
  }

  // Check if role has active members
  if (role._count.teamMembers > 0) {
    return {
      success: false,
      error: "Cannot delete role with active members. Remove members first.",
    }
  }

  await db.sellerTeamRole.delete({ where: { id: roleId } })

  revalidatePath("/dashboards/seller/team")
  return { success: true }
}

/**
 * Toggle role active status
 */
export async function toggleTeamRoleStatus(
  roleId: string
): Promise<{ success: boolean; data?: TeamRole; error?: string }> {
  const session = await auth()
  await requirePermission("team:manage")

  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" }
  }

  const existing = await db.sellerTeamRole.findUnique({
    where: { id: roleId, sellerId: session.user.id },
  })

  if (!existing) {
    return { success: false, error: "Role not found" }
  }

  const role = await db.$transaction(async (tx) => {
    const updated = await tx.sellerTeamRole.update({
      where: { id: roleId },
      data: { isActive: !existing.isActive },
      include: {
        _count: {
          select: { teamMembers: { where: { status: { not: "REMOVED" } } } },
        },
      },
    })

    // If deactivating role, invalidate sessions for members
    if (!updated.isActive) {
      await invalidateTeamRoleMemberSessions(roleId, tx)
    }

    return updated
  })

  revalidatePath("/dashboards/seller/team")
  return {
    success: true,
    data: { ...role, _count: { members: role._count.teamMembers } },
  }
}
