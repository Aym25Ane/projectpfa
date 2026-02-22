"use server"

import { revalidatePath } from "next/cache"
import { auth } from "@/auth"
import bcrypt from "bcryptjs"
import { z } from "zod"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { bumpUserSessionVersion, isTeamMember } from "@/lib/rbac"

// ============ Validation Schemas ============

const CreateTeamMemberSchema = z.object({
  firstName: z
    .string()
    .min(2, "First name must be at least 2 characters")
    .max(50),
  lastName: z
    .string()
    .min(2, "Last name must be at least 2 characters")
    .max(50),
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  phone: z.string().min(8, "Phone number must be at least 8 characters"),
  teamRoleId: z.string().cuid("Invalid role"),
  displayName: z.string().max(50).optional().or(z.literal("")),
  notes: z.string().max(500).optional().or(z.literal("")),
})

const UpdateTeamMemberSchema = z.object({
  id: z.string().cuid(),
  teamRoleId: z.string().cuid().optional(),
  displayName: z.string().max(50).optional().or(z.literal("")),
  notes: z.string().max(500).optional().or(z.literal("")),
})

// ============ Types ============

export type TeamMember = {
  id: string
  sellerId: string
  userId: string
  teamRoleId: string
  status: "PENDING" | "ACTIVE" | "SUSPENDED" | "REMOVED"
  displayName: string | null
  notes: string | null
  joinedAt: Date
  suspendedAt: Date | null
  removedAt: Date | null
  createdAt: Date
  updatedAt: Date
  user: {
    id: string
    firstName: string
    lastName: string
    email: string
    image: string | null
    mustChangePassword?: boolean
  }
  teamRole: {
    id: string
    name: string
  }
}

// ============ Queries ============

/**
 * Get all team members for the current seller
 */
export async function getSellerTeamMembers(): Promise<{
  success: boolean
  data?: TeamMember[]
  error?: string
}> {
  await requirePermission("team:manage")

  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" }
  }

  // Team members cannot access team management
  if (await isTeamMember(session.user.id)) {
    return { success: false, error: "Team members cannot manage team" }
  }

  const members = await db.sellerTeamMember.findMany({
    where: {
      sellerId: session.user.id,
      status: { not: "REMOVED" },
    },
    orderBy: { createdAt: "desc" },
    include: {
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          image: true,
          mustChangePassword: true,
        },
      },
      teamRole: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  })

  return { success: true, data: members as TeamMember[] }
}

/**
 * Get a single team member by ID
 */
export async function getTeamMember(memberId: string): Promise<{
  success: boolean
  data?: TeamMember
  error?: string
}> {
  await requirePermission("team:manage")

  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" }
  }

  const member = await db.sellerTeamMember.findUnique({
    where: { id: memberId, sellerId: session.user.id },
    include: {
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          image: true,
          mustChangePassword: true,
        },
      },
      teamRole: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  })

  if (!member) {
    return { success: false, error: "Team member not found" }
  }

  return { success: true, data: member as TeamMember }
}

/**
 * Get team member activity logs
 */
export async function getTeamMemberActivityLogs(
  memberId: string,
  options?: { limit?: number; offset?: number }
): Promise<{
  success: boolean
  data?: Array<{
    id: string
    action: string
    resourceType: string | null
    resourceId: string | null
    metadata: unknown
    createdAt: Date
  }>
  total?: number
  error?: string
}> {
  await requirePermission("team:manage")

  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" }
  }

  // Verify member belongs to this seller
  const member = await db.sellerTeamMember.findUnique({
    where: { id: memberId, sellerId: session.user.id },
  })
  if (!member) {
    return { success: false, error: "Team member not found" }
  }

  const { limit = 50, offset = 0 } = options ?? {}

  const [logs, total] = await Promise.all([
    db.teamMemberActivityLog.findMany({
      where: { teamMemberId: memberId },
      orderBy: { createdAt: "desc" },
      take: limit,
      skip: offset,
    }),
    db.teamMemberActivityLog.count({
      where: { teamMemberId: memberId },
    }),
  ])

  return { success: true, data: logs, total }
}

// ============ Mutations ============

/**
 * Create a new team member account
 * The seller creates the account with credentials, then shares them with the team member
 * The team member can log in immediately without email verification
 */
export async function createTeamMember(data: {
  firstName: string
  lastName: string
  email: string
  password: string
  phone: string
  teamRoleId: string
  displayName?: string
  notes?: string
}): Promise<{
  success: boolean
  data?: TeamMember & { tempPassword?: string }
  error?: string
}> {
  await requirePermission("team:manage")

  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" }
  }

  // Team members cannot create other team members
  if (await isTeamMember(session.user.id)) {
    return { success: false, error: "Team members cannot add other members" }
  }

  // Validate input
  const parsed = CreateTeamMemberSchema.safeParse(data)
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.errors[0]?.message ?? "Invalid data",
    }
  }

  const {
    firstName,
    lastName,
    email,
    password,
    phone,
    teamRoleId,
    displayName,
    notes,
  } = parsed.data

  // Verify team role belongs to seller
  const role = await db.sellerTeamRole.findUnique({
    where: { id: teamRoleId, sellerId: session.user.id, isActive: true },
  })
  if (!role) {
    return { success: false, error: "Team role not found" }
  }

  // Check if email is the seller's own email
  const seller = await db.user.findUnique({
    where: { id: session.user.id },
    select: { email: true },
  })
  if (seller?.email.toLowerCase() === email.toLowerCase()) {
    return { success: false, error: "You cannot add yourself as a team member" }
  }

  // Check if email is already taken
  const existingUser = await db.user.findUnique({
    where: { email: email.toLowerCase() },
  })
  if (existingUser) {
    return {
      success: false,
      error: "An account with this email already exists on the platform",
    }
  }

  // Hash the password
  const hashedPassword = await bcrypt.hash(password, 10)

  // Create user and membership in a transaction
  const result = await db.$transaction(async (tx) => {
    // Create the user account (team member specific settings)
    const newUser = await tx.user.create({
      data: {
        firstName,
        lastName,
        email: email.toLowerCase(),
        password: hashedPassword,
        phone,
        // Team member accounts have special flags
        isTeamMemberAccount: true,
        mustChangePassword: true, // Force password change on first login
        // Skip email and admin verification for team members
        emailVerified: new Date(), // Mark as verified
        isVerifiedByAdmin: true, // Mark as admin verified
      },
    })

    // Create the team membership
    const membership = await tx.sellerTeamMember.create({
      data: {
        sellerId: session.user.id,
        userId: newUser.id,
        teamRoleId,
        displayName: displayName || null,
        notes: notes || null,
        status: "ACTIVE", // Immediately active
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            image: true,
            mustChangePassword: true,
          },
        },
        teamRole: { select: { id: true, name: true } },
      },
    })

    return membership
  })

  revalidatePath("/dashboards/seller/team")

  // Return with the original password so seller can share it
  return {
    success: true,
    data: {
      ...(result as TeamMember),
      tempPassword: password, // Return original password for seller to share
    },
  }
}

/**
 * @deprecated Use createTeamMember instead
 * Invite a team member (legacy - now redirects to createTeamMember)
 */
export async function inviteTeamMember(_data: {
  email: string
  teamRoleId: string
  displayName?: string
  notes?: string
}): Promise<{ success: boolean; data?: TeamMember; error?: string }> {
  await requirePermission("team:manage")

  return {
    success: false,
    error:
      "Invitation flow is deprecated. Please use 'Add Team Member' to create accounts directly.",
  }
}

/**
 * Update a team member
 */
export async function updateTeamMember(data: {
  id: string
  teamRoleId?: string
  displayName?: string
  notes?: string
}): Promise<{ success: boolean; data?: TeamMember; error?: string }> {
  await requirePermission("team:manage")

  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" }
  }

  // Validate input
  const parsed = UpdateTeamMemberSchema.safeParse(data)
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.errors[0]?.message ?? "Invalid data",
    }
  }

  const { id, teamRoleId, displayName, notes } = parsed.data

  // Verify member belongs to seller
  const existing = await db.sellerTeamMember.findUnique({
    where: { id, sellerId: session.user.id },
  })
  if (!existing) {
    return { success: false, error: "Team member not found" }
  }

  // If updating role, verify new role belongs to seller
  if (teamRoleId && teamRoleId !== existing.teamRoleId) {
    const role = await db.sellerTeamRole.findUnique({
      where: { id: teamRoleId, sellerId: session.user.id, isActive: true },
    })
    if (!role) {
      return { success: false, error: "Team role not found" }
    }
  }

  const member = await db.$transaction(async (tx) => {
    const updated = await tx.sellerTeamMember.update({
      where: { id },
      data: {
        teamRoleId: teamRoleId || undefined,
        displayName: displayName === "" ? null : displayName,
        notes: notes === "" ? null : notes,
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            image: true,
          },
        },
        teamRole: { select: { id: true, name: true } },
      },
    })

    // If role changed, invalidate session
    if (teamRoleId && teamRoleId !== existing.teamRoleId) {
      await bumpUserSessionVersion(existing.userId, tx)
    }

    return updated
  })

  revalidatePath("/dashboards/seller/team")
  return { success: true, data: member as TeamMember }
}

/**
 * Suspend a team member
 */
export async function suspendTeamMember(
  memberId: string
): Promise<{ success: boolean; data?: TeamMember; error?: string }> {
  await requirePermission("team:manage")

  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" }
  }

  const existing = await db.sellerTeamMember.findUnique({
    where: { id: memberId, sellerId: session.user.id },
  })
  if (!existing) {
    return { success: false, error: "Team member not found" }
  }

  if (existing.status !== "ACTIVE") {
    return { success: false, error: "Can only suspend active members" }
  }

  const member = await db.$transaction(async (tx) => {
    const updated = await tx.sellerTeamMember.update({
      where: { id: memberId },
      data: {
        status: "SUSPENDED",
        suspendedAt: new Date(),
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            image: true,
          },
        },
        teamRole: { select: { id: true, name: true } },
      },
    })

    // Invalidate session to lock them out
    await bumpUserSessionVersion(existing.userId, tx)

    return updated
  })

  revalidatePath("/dashboards/seller/team")
  return { success: true, data: member as TeamMember }
}

/**
 * Reactivate a suspended team member
 */
export async function reactivateTeamMember(
  memberId: string
): Promise<{ success: boolean; data?: TeamMember; error?: string }> {
  await requirePermission("team:manage")

  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" }
  }

  const existing = await db.sellerTeamMember.findUnique({
    where: { id: memberId, sellerId: session.user.id },
  })
  if (!existing) {
    return { success: false, error: "Team member not found" }
  }

  if (existing.status !== "SUSPENDED") {
    return { success: false, error: "Can only reactivate suspended members" }
  }

  const member = await db.$transaction(async (tx) => {
    const updated = await tx.sellerTeamMember.update({
      where: { id: memberId },
      data: {
        status: "ACTIVE",
        suspendedAt: null,
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            image: true,
          },
        },
        teamRole: { select: { id: true, name: true } },
      },
    })

    // Bump session to grant access again
    await bumpUserSessionVersion(existing.userId, tx)

    return updated
  })

  revalidatePath("/dashboards/seller/team")
  return { success: true, data: member as TeamMember }
}

/**
 * Remove a team member (soft delete)
 */
export async function removeTeamMember(
  memberId: string
): Promise<{ success: boolean; error?: string }> {
  await requirePermission("team:manage")

  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" }
  }

  const existing = await db.sellerTeamMember.findUnique({
    where: { id: memberId, sellerId: session.user.id },
  })
  if (!existing) {
    return { success: false, error: "Team member not found" }
  }

  if (existing.status === "REMOVED") {
    return { success: false, error: "Member already removed" }
  }

  await db.$transaction(async (tx) => {
    await tx.sellerTeamMember.update({
      where: { id: memberId },
      data: {
        status: "REMOVED",
        removedAt: new Date(),
      },
    })

    // Invalidate session to lock them out
    await bumpUserSessionVersion(existing.userId, tx)
  })

  revalidatePath("/dashboards/seller/team")
  return { success: true }
}

/**
 * Reset a team member's password (seller action)
 * Sets a new password and marks mustChangePassword = true
 */
export async function resetTeamMemberPassword(
  memberId: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  await requirePermission("team:manage")

  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" }
  }

  if (newPassword.length < 6) {
    return { success: false, error: "Password must be at least 6 characters" }
  }

  const existing = await db.sellerTeamMember.findUnique({
    where: { id: memberId, sellerId: session.user.id },
  })
  if (!existing) {
    return { success: false, error: "Team member not found" }
  }

  const hashedPassword = await bcrypt.hash(newPassword, 10)

  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: existing.userId },
      data: {
        password: hashedPassword,
        mustChangePassword: true,
      },
    })

    // Invalidate session to force re-login
    await bumpUserSessionVersion(existing.userId, tx)
  })

  revalidatePath("/dashboards/seller/team")
  return { success: true }
}

/**
 * Change own password (team member action)
 * Clears the mustChangePassword flag after successful change
 */
export async function changeOwnPassword(data: {
  currentPassword: string
  newPassword: string
}): Promise<{ success: boolean; error?: string }> {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" }
  }

  if (data.newPassword.length < 6) {
    return { success: false, error: "Password must be at least 6 characters" }
  }

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { password: true, isTeamMemberAccount: true },
  })

  if (!user) {
    return { success: false, error: "User not found" }
  }

  // Verify current password
  const isValid = await bcrypt.compare(data.currentPassword, user.password)
  if (!isValid) {
    return { success: false, error: "Current password is incorrect" }
  }

  const hashedPassword = await bcrypt.hash(data.newPassword, 10)

  await db.user.update({
    where: { id: session.user.id },
    data: {
      password: hashedPassword,
      mustChangePassword: false, // Clear the flag
    },
  })

  return { success: true }
}

/**
 * Check if current user must change password
 */
export async function checkMustChangePassword(): Promise<{
  success: boolean
  mustChange?: boolean
  error?: string
}> {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" }
  }

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { mustChangePassword: true },
  })

  return { success: true, mustChange: user?.mustChangePassword ?? false }
}
