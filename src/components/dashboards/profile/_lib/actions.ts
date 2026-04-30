"use server"

import { revalidateTag } from "next/cache"
import { auth } from "@/auth"
import bcrypt from "bcryptjs"

import type {
  ChangePasswordSchema,
  CreateBankSchema,
  ToggleTwoFactorSchema,
  UpdateAddressInfoSchema,
  UpdateBankSchema,
  UpdateBankingInfoSchema,
  UpdateBasicInfoSchema,
  UpdateContactInfoSchema,
  UpdatePersonalInfoSchema,
  UpdatePreferencesSchema,
  UpdateProfileSchema,
  UpdateSettingsSchema,
} from "./validations"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

import {
  changePasswordSchema,
  createBankSchema,
  toggleTwoFactorSchema,
  updateAddressInfoSchema,
  updateBankSchema,
  updateBankingInfoSchema,
  updateBasicInfoSchema,
  updateContactInfoSchema,
  updatePersonalInfoSchema,
  updatePreferencesSchema,
  updateProfileSchema,
  updateSettingsSchema,
} from "./validations"

// Helper function to calculate profile completeness
async function calculateProfileCompleteness(userId: string): Promise<number> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      image: true,
      secondaryPhone: true,
      whatsappNumber: true,
      address: true,
      city: true,
      country: true,
      dateOfBirth: true,
      gender: true,
      bankAccountNumber: true,
      bankName: true,
      language: true,
      timezone: true,
    },
  })

  if (!user) return 0

  const profileFields = [
    user.firstName,
    user.lastName,
    user.email,
    user.phone,
    user.image,
    user.secondaryPhone,
    user.whatsappNumber,
    user.address,
    user.city,
    user.country,
    user.dateOfBirth,
    user.gender,
    user.bankAccountNumber,
    user.bankName,
    user.language,
    user.timezone,
  ]

  const completedFields = profileFields.filter(
    (field) => field !== null && field !== undefined && field !== ""
  ).length

  return Math.round((completedFields / profileFields.length) * 100)
}

// Update complete profile
export async function updateProfile(input: UpdateProfileSchema) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new Error("Unauthorized")
    }
    await requirePermission("profile:view")

    const validatedInput = updateProfileSchema.parse(input)

    // Calculate new completeness
    const completeness = await calculateProfileCompleteness(session.user.id)

    const updatedUser = await db.user.update({
      where: { id: session.user.id },
      data: {
        ...validatedInput,
        profileCompleteness: completeness,
        updatedAt: new Date(),
        sessionVersion: { increment: 1 },
      },
    })

    // Revalidate cache
    revalidateTag(`user-${session.user.id}`)
    revalidateTag("user-profiles")
    revalidateTag(`user-profile-stats-${session.user.id}`)

    return {
      success: true,
      data: updatedUser,
      message: "Profile updated successfully",
    }
  } catch (error) {
    console.error("Profile update error:", error)
    return {
      success: false,
      message:
        error instanceof Error ? error.message : "Failed to update profile",
    }
  }
}

// Section-specific updates
export async function updateBasicInfo(input: UpdateBasicInfoSchema) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new Error("Unauthorized")
    }
    await requirePermission("profile:view")

    const validatedInput = updateBasicInfoSchema.parse(input)

    const updatedUser = await db.user.update({
      where: { id: session.user.id },
      data: {
        ...validatedInput,
        updatedAt: new Date(),
        sessionVersion: { increment: 1 },
      },
    })

    const completeness = await calculateProfileCompleteness(session.user.id)
    await db.user.update({
      where: { id: session.user.id },
      data: { profileCompleteness: completeness },
    })

    // Revalidate cache
    revalidateTag(`user-${session.user.id}`)
    revalidateTag("user-profiles")
    revalidateTag(`user-profile-stats-${session.user.id}`)

    return {
      success: true,
      data: updatedUser,
      message: "Basic information updated successfully",
    }
  } catch (error) {
    console.error("Basic info update error:", error)
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Failed to update basic information",
    }
  }
}

export async function updateContactInfo(input: UpdateContactInfoSchema) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new Error("Unauthorized")
    }
    await requirePermission("profile:view")

    const validatedInput = updateContactInfoSchema.parse(input)

    const updatedUser = await db.user.update({
      where: { id: session.user.id },
      data: {
        ...validatedInput,
        updatedAt: new Date(),
        sessionVersion: { increment: 1 },
      },
    })

    const completeness = await calculateProfileCompleteness(session.user.id)
    await db.user.update({
      where: { id: session.user.id },
      data: { profileCompleteness: completeness },
    })

    revalidateTag(`user-${session.user.id}`)
    revalidateTag("user-profiles")
    revalidateTag(`user-profile-stats-${session.user.id}`)

    return {
      success: true,
      data: updatedUser,
      message: "Contact information updated successfully",
    }
  } catch (error) {
    console.error("Contact info update error:", error)
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Failed to update contact information",
    }
  }
}

export async function updateAddressInfo(input: UpdateAddressInfoSchema) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new Error("Unauthorized")
    }
    await requirePermission("profile:view")

    const validatedInput = updateAddressInfoSchema.parse(input)

    const updatedUser = await db.user.update({
      where: { id: session.user.id },
      data: {
        ...validatedInput,
        updatedAt: new Date(),
        sessionVersion: { increment: 1 },
      },
    })

    const completeness = await calculateProfileCompleteness(session.user.id)
    await db.user.update({
      where: { id: session.user.id },
      data: { profileCompleteness: completeness },
    })

    revalidateTag(`user-${session.user.id}`)
    revalidateTag("user-profiles")
    revalidateTag(`user-profile-stats-${session.user.id}`)

    return {
      success: true,
      data: updatedUser,
      message: "Address information updated successfully",
    }
  } catch (error) {
    console.error("Address info update error:", error)
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Failed to update address information",
    }
  }
}

export async function updatePersonalInfo(input: UpdatePersonalInfoSchema) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new Error("Unauthorized")
    }
    await requirePermission("profile:view")

    const validatedInput = updatePersonalInfoSchema.parse(input)

    const updatedUser = await db.user.update({
      where: { id: session.user.id },
      data: {
        ...validatedInput,
        updatedAt: new Date(),
        sessionVersion: { increment: 1 },
      },
    })

    const completeness = await calculateProfileCompleteness(session.user.id)
    await db.user.update({
      where: { id: session.user.id },
      data: { profileCompleteness: completeness },
    })

    revalidateTag(`user-${session.user.id}`)
    revalidateTag("user-profiles")
    revalidateTag(`user-profile-stats-${session.user.id}`)

    return {
      success: true,
      data: updatedUser,
      message: "Personal information updated successfully",
    }
  } catch (error) {
    console.error("Personal info update error:", error)
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Failed to update personal information",
    }
  }
}

export async function updateBankingInfo(input: UpdateBankingInfoSchema) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new Error("Unauthorized")
    }
    await requirePermission("profile:view")

    const validatedInput = updateBankingInfoSchema.parse(input)

    const updatedUser = await db.user.update({
      where: { id: session.user.id },
      data: {
        ...validatedInput,
        updatedAt: new Date(),
        sessionVersion: { increment: 1 },
      },
    })

    const completeness = await calculateProfileCompleteness(session.user.id)
    await db.user.update({
      where: { id: session.user.id },
      data: { profileCompleteness: completeness },
    })

    revalidateTag(`user-${session.user.id}`)
    revalidateTag("user-profiles")
    revalidateTag(`user-profile-stats-${session.user.id}`)

    return {
      success: true,
      data: updatedUser,
      message: "Banking information updated successfully",
    }
  } catch (error) {
    console.error("Banking info update error:", error)
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Failed to update banking information",
    }
  }
}

export async function updatePreferences(input: UpdatePreferencesSchema) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new Error("Unauthorized")
    }
    await requirePermission("profile:view")

    const validatedInput = updatePreferencesSchema.parse(input)

    const updatedUser = await db.user.update({
      where: { id: session.user.id },
      data: {
        ...validatedInput,
        updatedAt: new Date(),
        sessionVersion: { increment: 1 },
      },
    })

    const completeness = await calculateProfileCompleteness(session.user.id)
    await db.user.update({
      where: { id: session.user.id },
      data: { profileCompleteness: completeness },
    })

    revalidateTag(`user-${session.user.id}`)
    revalidateTag("user-profiles")
    revalidateTag(`user-profile-stats-${session.user.id}`)

    return {
      success: true,
      data: updatedUser,
      message: "Preferences updated successfully",
    }
  } catch (error) {
    console.error("Preferences update error:", error)
    return {
      success: false,
      message:
        error instanceof Error ? error.message : "Failed to update preferences",
    }
  }
}

// Bank management actions (for admin)
export async function createBank(input: CreateBankSchema) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new Error("Unauthorized")
    }
    await requirePermission("profile:view")

    // TODO: Add admin permission check here
    // const hasPermission = await hasPermission(session.user.id, "manage:banks")
    // if (!hasPermission) {
    //   throw new Error("Insufficient permissions")
    // }

    const validatedInput = createBankSchema.parse(input)

    const bank = await db.bank.create({
      data: validatedInput,
    })

    revalidateTag("banks")

    return {
      success: true,
      data: bank,
      message: "Bank created successfully",
    }
  } catch (error) {
    console.error("Bank creation error:", error)
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to create bank",
    }
  }
}

export async function updateBank(input: UpdateBankSchema) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new Error("Unauthorized")
    }
    await requirePermission("profile:view")

    // TODO: Add admin permission check here

    const validatedInput = updateBankSchema.parse(input)

    const bank = await db.bank.update({
      where: { id: validatedInput.id },
      data: {
        name: validatedInput.name,
        code: validatedInput.code,
        country: validatedInput.country,
        isActive: validatedInput.isActive,
        updatedAt: new Date(),
      },
    })

    revalidateTag("banks")

    return {
      success: true,
      data: bank,
      message: "Bank updated successfully",
    }
  } catch (error) {
    console.error("Bank update error:", error)
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to update bank",
    }
  }
}

// Security Actions
export async function changePassword(input: ChangePasswordSchema) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, message: "Authentication required" }
    }
    await requirePermission("profile:view")

    const validatedInput = changePasswordSchema.parse(input)

    // Get the current user with password
    const currentUser = await db.user.findUnique({
      where: { id: session.user.id },
      select: { password: true },
    })

    if (!currentUser) {
      return { success: false, message: "User not found" }
    }

    // Verify current password
    const isCurrentPasswordValid = await bcrypt.compare(
      validatedInput.currentPassword,
      currentUser.password
    )

    if (!isCurrentPasswordValid) {
      return { success: false, message: "Current password is incorrect" }
    }

    // Hash new password
    const hashedNewPassword = await bcrypt.hash(validatedInput.newPassword, 12)

    // Update password and increment session version to force re-login
    await db.user.update({
      where: { id: session.user.id },
      data: {
        password: hashedNewPassword,
        sessionVersion: { increment: 1 },
        updatedAt: new Date(),
      },
    })

    return {
      success: true,
      message: "Password updated successfully",
    }
  } catch (error) {
    console.error("Change password error:", error)
    return {
      success: false,
      message:
        error instanceof Error ? error.message : "Failed to change password",
    }
  }
}

export async function toggleTwoFactor(input: ToggleTwoFactorSchema) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, message: "Authentication required" }
    }
    await requirePermission("profile:view")

    const validatedInput = toggleTwoFactorSchema.parse(input)

    // For now, we'll implement a simple toggle
    // In a production app, you'd want to:
    // 1. Generate and send a QR code for setup
    // 2. Verify the TOTP code before enabling
    // 3. Generate backup codes

    await db.user.update({
      where: { id: session.user.id },
      data: {
        isTwoFactorEnable: validatedInput.enabled,
        sessionVersion: { increment: 1 }, // Force session refresh
        updatedAt: new Date(),
      },
    })

    // If disabling 2FA, clean up any existing confirmation
    if (!validatedInput.enabled) {
      await db.twoFactorConfirmation.deleteMany({
        where: { userId: session.user.id },
      })
    }

    // Revalidate cache to ensure UI reflects the changes
    revalidateTag(`user-${session.user.id}`)
    revalidateTag("user-profiles")
    revalidateTag(`user-profile-stats-${session.user.id}`)

    return {
      success: true,
      message: validatedInput.enabled
        ? "Two-factor authentication enabled successfully"
        : "Two-factor authentication disabled successfully",
    }
  } catch (error) {
    console.error("Toggle 2FA error:", error)
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Failed to update two-factor authentication",
    }
  }
}

// Separate action for updating just the image (used by upload/delete operations)
export async function updateUserImage(imageUrl: string | null) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, message: "Authentication required" }
    }
    await requirePermission("profile:view")

    const updatedUser = await db.user.update({
      where: { id: session.user.id },
      data: {
        image: imageUrl,
        updatedAt: new Date(),
        sessionVersion: { increment: 1 },
      },
    })

    const completeness = await calculateProfileCompleteness(session.user.id)
    await db.user.update({
      where: { id: session.user.id },
      data: { profileCompleteness: completeness },
    })

    revalidateTag(`user-${session.user.id}`)
    revalidateTag("user-profiles")
    revalidateTag(`user-profile-stats-${session.user.id}`)

    return {
      success: true,
      data: updatedUser,
      message: imageUrl
        ? "Profile image updated successfully"
        : "Profile image removed successfully",
    }
  } catch (error) {
    console.error("Image update error:", error)
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Failed to update profile image",
    }
  }
}

export async function updateSettings(input: UpdateSettingsSchema) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, message: "Authentication required" }
    }
    await requirePermission("profile:view")

    const validatedInput = updateSettingsSchema.parse(input)

    // Check phone uniqueness if phone is being changed
    const currentUser = await db.user.findUnique({
      where: { id: session.user.id },
      select: { phone: true },
    })

    if (
      validatedInput.phone &&
      currentUser &&
      validatedInput.phone !== currentUser.phone
    ) {
      const existingPhoneUser = await db.user.findUnique({
        where: { phone: validatedInput.phone },
      })

      if (existingPhoneUser) {
        return {
          success: false,
          message: "This phone number is already taken by another user.",
        }
      }
    }

    const updatedUser = await db.user.update({
      where: { id: session.user.id },
      data: {
        ...validatedInput,
        updatedAt: new Date(),
        sessionVersion: { increment: 1 },
      },
    })

    const completeness = await calculateProfileCompleteness(session.user.id)
    await db.user.update({
      where: { id: session.user.id },
      data: { profileCompleteness: completeness },
    })

    revalidateTag(`user-${session.user.id}`)
    revalidateTag("user-profiles")
    revalidateTag(`user-profile-stats-${session.user.id}`)

    return {
      success: true,
      data: updatedUser,
      message: "Settings updated successfully",
    }
  } catch (error) {
    console.error("Settings update error:", error)
    return {
      success: false,
      message:
        error instanceof Error ? error.message : "Failed to update settings",
    }
  }
}
