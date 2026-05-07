"use server"

import { revalidatePath } from "next/cache"
import bcrypt from "bcryptjs"

import type { CreateUserSchema, UpdateUserSchema } from "@/schemas/user-schema"
import type { Prisma } from "@prisma/client"
import type { z } from "zod"

import { getUserByEmail } from "@/data/user"
import { getUserByPhone } from "@/data/user"

import {
  createUserSchema,
  updateUserRolesSchema,
  updateUserSchema,
} from "@/schemas/user-schema"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

// Helper function to assign a role to a user
export async function assignRoleToUser(userId: string, roleId: string) {
  try {
    await requirePermission("users:assign-role")

    // Check if the user already has this role
    const existingRole = await db.userRole.findFirst({
      where: {
        userId,
        roleId,
      },
    })

    if (existingRole) {
      return { success: true, message: "User already has this role" }
    }

    // Create the user role
    await db.userRole.create({
      data: {
        userId,
        roleId,
      },
    })

    // Increment the session version to invalidate existing sessions
    await db.user.update({
      where: { id: userId },
      data: {
        sessionVersion: {
          increment: 1,
        },
      },
    })

    // Create a record of this role update
    await db.userRoleUpdate.create({
      data: {
        userId,
        version:
          (await db.user.findUnique({ where: { id: userId } }))
            ?.sessionVersion || 1,
      },
    })

    return { success: true }
  } catch (error) {
    console.error("Error assigning role to user:", error)
    return { success: false, error: "Failed to assign role to user" }
  }
}

// Fetch all roles (for UI pickers)
export async function getRoles() {
  try {
    await requirePermission("users:view")

    const roles = await db.role.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, description: true, isSystem: true },
    })
    return { success: true, data: roles } as const
  } catch (error) {
    console.error("Error fetching roles:", error)
    return { success: false, error: "Failed to fetch roles" } as const
  }
}

// Replace all user roles with provided list
export async function updateUserRoles(
  input: z.infer<typeof updateUserRolesSchema>
) {
  try {
    await requirePermission("users:assign-role")

    const parsed = updateUserRolesSchema.safeParse(input)
    if (!parsed.success) {
      return { success: false, error: "Invalid fields" } as const
    }

    const { userId, roleIds } = parsed.data

    // Validate roles exist
    const roles = await db.role.findMany({
      where: { id: { in: roleIds } },
      select: { id: true },
    })
    if (roles.length !== roleIds.length) {
      return { success: false, error: "One or more roles are invalid" } as const
    }

    // Remove existing roles
    await db.userRole.deleteMany({ where: { userId } })

    // Assign new roles
    if (roleIds.length > 0) {
      await db.userRole.createMany({
        data: roleIds.map((roleId) => ({ userId, roleId })),
        skipDuplicates: true,
      })
    }

    // Invalidate sessions by bumping sessionVersion
    await db.user.update({
      where: { id: userId },
      data: { sessionVersion: { increment: 1 } },
    })

    await db.userRoleUpdate.create({
      data: {
        userId,
        version:
          (await db.user.findUnique({ where: { id: userId } }))
            ?.sessionVersion || 1,
      },
    })

    revalidatePath("/admin/users")
    return { success: true } as const
  } catch (error) {
    console.error("Error updating user roles:", error)
    return { success: false, error: "Failed to update user roles" } as const
  }
}

export const updateUsers = async ({
  ids,
  isVerifiedByAdmin,
}: {
  ids: string[]
  isVerifiedByAdmin?: boolean
}) => {
  try {
    await requirePermission("users:manage")

    // Only update fields that exist on the User schema.
    const data: Prisma.UserUpdateManyMutationInput = {}
    if (typeof isVerifiedByAdmin === "boolean") {
      data.isVerifiedByAdmin = isVerifiedByAdmin
      if (isVerifiedByAdmin) {
        // Optionally set emailVerified when verifying admin-side
        data.emailVerified = new Date()
      }
    }

    // Update users in bulk
    const result = await db.user.updateMany({
      where: {
        id: {
          in: ids,
        },
      },
      data,
    })

    revalidatePath("/admin/users")
    return { success: true, updatedCount: result.count }
  } catch (error) {
    console.error("Error updating users:", error)
    return { success: false, error: "Something went wrong, try later!" }
  }
}

export const deleteUsers = async ({ ids }: { ids: string[] }) => {
  try {
    await requirePermission("users:manage")

    // Delete users in bulk
    const result = await db.user.deleteMany({
      where: {
        id: {
          in: ids,
        },
      },
    })

    revalidatePath("/admin/users")
    return { success: true, deletedCount: result.count }
  } catch (error) {
    console.error("Error deleting users:", error)
    return { success: false, error: "Something went wrong, try later!" }
  }
}

export const updateUser = async (input: UpdateUserSchema) => {
  try {
    await requirePermission("users:manage")

    const parsed = updateUserSchema.safeParse(input)
    if (!parsed.success) {
      return { success: false, error: "Invalid fields!" } as const
    }
    const {
      id,
      firstName,
      lastName,
      email,
      roleId,
      phone,
      isVerifiedByAdmin,
      affiliateId,
      commissionRate: _commissionRate,
      sellerType,
    } = parsed.data

    const existingUser = await db.user.findUnique({
      where: { id },
      include: {
        userRoles: true,
      },
    })

    if (!existingUser) {
      return { success: false, error: "User not found" }
    }

    // Check if phone number is being changed and if it's already taken
    if (phone && phone !== existingUser.phone) {
      const existingPhoneUser = await db.user.findUnique({
        where: { phone },
      })

      if (existingPhoneUser) {
        return {
          success: false,
          error: "This phone number is already taken by another user.",
        }
      }
    }

    // Start a transaction to update user and roles
    const updatedUser = await db.user.update({
      where: { id },
      data: {
        firstName,
        lastName,
        email,
        phone,
        isVerifiedByAdmin,
        affiliateId,
        sellerType,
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
      await assignRoleToUser(id, roleId)
    }

    revalidatePath("/admin/users")

    return { success: true, user: updatedUser }
  } catch (error) {
    console.error("Error updating user:", error)
    return {
      success: false,
      error: "Something went wrong, please try again later",
    }
  }
}

export const createUser = async (input: CreateUserSchema) => {
  try {
    await requirePermission("users:manage")

    const validatedFields = createUserSchema.safeParse(input)

    if (!validatedFields.success) {
      return { success: false, error: "Invalid fields!" }
    }

    const {
      email,
      password,
      firstName,
      lastName,
      phone,
      roleId,
      affiliateId,
      commissionRate: _commissionRate,
      sellerType,
      warehouseId,
      warehouseIds,
      vehicleType,
      vehiclePlate,
    } = validatedFields.data

    const existingUser = await getUserByEmail(email)

    if (existingUser) {
      return { success: false, error: "Email already in use" }
    }

    const existingPhoneUser = await getUserByPhone(phone)

    if (existingPhoneUser) {
      return { success: false, error: "Phone number already in use" }
    }

    const hashedPassword = await bcrypt.hash(password, 10)

    // Check if the role exists and get its permissions
    const role = await db.role.findUnique({
      where: { id: roleId },
      include: {
        permissions: {
          include: { permission: true },
        },
      },
    })

    if (!role) {
      return { success: false, error: "Invalid role specified" }
    }

    // Check if this role has delivery dashboard access (delivery personnel)
    const isDeliveryPersonnel = role.permissions.some(
      (rp) => rp.permission.name === "dashboard:delivery:access"
    )

    const selectedWarehouseIds = Array.from(
      new Set(
        (warehouseIds && warehouseIds.length > 0
          ? warehouseIds
          : warehouseId
            ? [warehouseId]
            : []
        ).filter((value): value is number => typeof value === "number")
      )
    )

    // Validate delivery personnel fields if required
    if (isDeliveryPersonnel) {
      if (selectedWarehouseIds.length === 0) {
        return {
          success: false,
          error: "At least one warehouse is required for delivery personnel",
        }
      }
      if (!vehicleType) {
        return {
          success: false,
          error: "Vehicle type is required for delivery personnel",
        }
      }

      // Verify warehouses exist
      const warehouses = await db.warehouse.findMany({
        where: {
          id: { in: selectedWarehouseIds },
          isActive: true,
        },
        select: { id: true },
      })
      if (warehouses.length !== selectedWarehouseIds.length) {
        return { success: false, error: "One or more warehouses are invalid" }
      }
    }

    // If affiliateId is provided, check if the affiliate exists
    if (affiliateId) {
      const affiliate = await db.user.findUnique({
        where: { id: affiliateId },
      })

      if (!affiliate) {
        return { success: false, error: "Invalid affiliate specified" }
      }
    }

    // Create the user
    const newUser = await db.user.create({
      data: {
        firstName,
        lastName,
        email,
        phone,
        password: hashedPassword,
        isVerifiedByAdmin: true,
        emailVerified: new Date(), // Set to current date as admin is creating the user
        affiliateId,
        sellerType,
      },
    })

    // Assign the role to the user
    await assignRoleToUser(newUser.id, roleId)

    // If delivery personnel, create the DeliveryPersonnel record
    if (isDeliveryPersonnel && selectedWarehouseIds.length > 0 && vehicleType) {
      const primaryWarehouseId = selectedWarehouseIds[0]

      const personnel = await db.deliveryPersonnel.create({
        data: {
          userId: newUser.id,
          warehouseId: primaryWarehouseId,
          vehicleType: vehicleType,
          vehiclePlate: vehiclePlate ?? null,
          phoneNumber: phone,
          isActive: true,
          isOnDuty: false,
          isAvailable: true,
        },
      })

      await db.deliveryPersonnelWarehouse.createMany({
        data: selectedWarehouseIds.map((selectedWarehouseId) => ({
          deliveryPersonnelId: personnel.id,
          warehouseId: selectedWarehouseId,
        })),
        skipDuplicates: true,
      })
    }

    revalidatePath("/admin/users")
    return {
      success: true,
      message: "User created successfully",
      user: newUser,
    }
  } catch (error) {
    console.error("Error creating user:", error)
    return {
      success: false,
      error: "Something went wrong, please try again later",
    }
  }
}

export async function getProviders() {
  try {
    await requirePermission("users:view")

    // Find users with the Provider role
    const providers = await db.user.findMany({
      where: {
        userRoles: {
          some: {
            role: {
              name: "Provider",
            },
          },
        },
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
      },
    })

    return providers
  } catch (error) {
    console.error("Failed to fetch providers:", error)
    return []
  }
}

export async function getAffiliates() {
  try {
    await requirePermission("users:view")

    // Find users with affiliate role (users who have seller access and are affiliates)
    const affiliates = await db.user.findMany({
      where: {
        userRoles: {
          some: {
            role: {
              name: { contains: "affiliate", mode: "insensitive" },
            },
          },
        },
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
      },
    })

    return { success: true, data: affiliates }
  } catch (error) {
    console.error("Failed to fetch affiliates:", error)
    return { success: false, error: "Failed to fetch affiliates" }
  }
}

export async function getUserWithRoles(id: string) {
  try {
    await requirePermission("users:view")

    const user = await db.user.findUnique({
      where: { id },
      include: {
        userRoles: {
          include: {
            role: true,
          },
        },
        affiliate: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        sellers: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    })

    if (!user) {
      return { success: false, error: "User not found" }
    }

    // Transform the data to make it easier to work with
    const transformedUser = {
      ...user,
      roles: user.userRoles.map((ur) => ur.role),
      roleIds: user.userRoles.map((ur) => ur.roleId),
      userRoles: undefined,
    }

    return { success: true, data: transformedUser }
  } catch (error) {
    console.error("Error fetching user:", error)
    return { success: false, error: "Failed to fetch user" }
  }
}

// Get warehouses for delivery personnel selection
export async function getWarehousesForDeliveryPersonnel() {
  try {
    await requirePermission("users:view")

    const warehouses = await db.warehouse.findMany({
      where: {
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        city: true,
      },
      orderBy: {
        name: "asc",
      },
    })

    return { success: true, data: warehouses }
  } catch (error) {
    console.error("Error fetching warehouses:", error)
    return { success: false, error: "Failed to fetch warehouses" }
  }
}
