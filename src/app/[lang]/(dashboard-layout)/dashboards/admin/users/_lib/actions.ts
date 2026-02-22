"use server"

import { revalidateTag, unstable_noStore } from "next/cache"
import {
  createUser as createUserAction,
  deleteUsers as deleteUsersAction,
  updateUserRoles as updateUserRolesAction,
  updateUsers as updateUsersAction,
} from "@/actions/user/user"

import type { CreateUserSchema, UpdateUserSchema } from "@/schemas/user-schema"

import { requirePermission } from "@/lib/authorize"
import { getErrorMessage } from "@/lib/handle-error"
import { db } from "@/lib/prisma"

export async function createUser(input: CreateUserSchema) {
  await requirePermission("users:manage")

  unstable_noStore()

  try {
    const result = await createUserAction(input)

    revalidateTag("users")
    revalidateTag("user-verification-counts")
    revalidateTag("user-role-counts")

    return result
  } catch (err) {
    return {
      data: null,
      error: getErrorMessage(err),
    }
  }
}

export async function updateUser(input: UpdateUserSchema & { id: string }) {
  await requirePermission("users:manage")

  unstable_noStore()
  try {
    const {
      id,
      firstName,
      lastName,
      email,
      phone,
      isVerifiedByAdmin,
      roleId,
      sellerType,
      storeName,
    } = input

    // Get existing user to check current state
    const existingUser = await db.user.findUnique({
      where: { id },
      include: {
        userRoles: true,
      },
    })

    if (!existingUser) {
      return {
        data: null,
        error: "User not found",
      }
    }

    // Check if store name is being changed and if it's already taken
    if (storeName && storeName !== existingUser.storeName) {
      const existingStoreName = await db.user.findFirst({
        where: {
          storeName,
          id: { not: id },
        },
      })

      if (existingStoreName) {
        return {
          data: null,
          error: "This store name is already taken by another user.",
        }
      }
    }

    // Update user basic info
    await db.user.update({
      where: { id },
      data: {
        firstName,
        lastName,
        email,
        phone,
        isVerifiedByAdmin,
        ...(sellerType ? { sellerType } : {}),
        ...(storeName !== undefined ? { storeName: storeName || null } : {}),
        ...(isVerifiedByAdmin && !existingUser.emailVerified
          ? { emailVerified: new Date() }
          : {}),
      },
    })

    // If roleId is provided, update the user's role
    if (roleId) {
      // First, remove all existing roles
      await db.userRole.deleteMany({
        where: { userId: id },
      })

      // Then, assign the new role
      await db.userRole.create({
        data: {
          userId: id,
          roleId: roleId,
        },
      })

      // Increment session version to invalidate existing sessions
      await db.user.update({
        where: { id },
        data: {
          sessionVersion: {
            increment: 1,
          },
        },
      })
    }

    revalidateTag("users")
    revalidateTag("user-verification-counts")
    revalidateTag("user-role-counts")

    return {
      data: null,
      error: null,
    }
  } catch (err) {
    return {
      data: null,
      error: getErrorMessage(err),
    }
  }
}

export async function updateUsers(input: {
  ids: string[]
  isVerifiedByAdmin?: boolean
}) {
  await requirePermission("users:manage")

  unstable_noStore()

  try {
    const result = await updateUsersAction(input)

    revalidateTag("users")
    revalidateTag("user-verification-counts")

    return result
  } catch (err) {
    return {
      data: null,
      error: getErrorMessage(err),
    }
  }
}

export async function deleteUsers(input: { ids: string[] }) {
  await requirePermission("users:manage")

  unstable_noStore()

  try {
    const result = await deleteUsersAction(input)

    revalidateTag("users")
    revalidateTag("user-verification-counts")
    revalidateTag("user-role-counts")

    return result
  } catch (err) {
    return {
      data: null,
      error: getErrorMessage(err),
    }
  }
}

export async function updateUserRoles(input: {
  userId: string
  roleIds: string[]
}) {
  await requirePermission("users:assign-role")

  unstable_noStore()

  try {
    const result = await updateUserRolesAction(input)

    revalidateTag("users")
    revalidateTag("user-role-counts")

    return result
  } catch (err) {
    return {
      data: null,
      error: getErrorMessage(err),
    }
  }
}
