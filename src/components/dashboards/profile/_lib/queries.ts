"use server"

import type { ProfileStats, UserProfile } from "../types"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

export async function getUserProfile(
  userId: string
): Promise<UserProfile | null> {
  await requirePermission("profile:view")

  return await unstable_cache(
    async () => {
      const user = await db.user.findUnique({
        where: { id: userId },
        include: {
          _count: {
            select: {
              userRoles: true,
              Order: true,
            },
          },
          managedWarehouse: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      })

      if (!user) return null

      return {
        ...user,
        _count: {
          userRoles: user._count.userRoles,
          orders: user._count.Order,
          managedWarehouse: user.managedWarehouse ? 1 : 0,
        },
      } as UserProfile
    },
    [`user-profile-${userId}`],
    {
      tags: [`user-${userId}`, "user-profiles"],
      revalidate: 300, // 5 minutes
    }
  )()
}

export async function getProfileStats(userId: string): Promise<ProfileStats> {
  await requirePermission("profile:view")

  return await unstable_cache(
    async () => {
      const user = await db.user.findUnique({
        where: { id: userId },
        select: {
          createdAt: true,
          updatedAt: true,
          profileCompleteness: true,
          // All profile fields for calculation
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          image: true,
          secondaryPhone: true,
          whatsappNumber: true,
          address: true,
          city: true,
          postalCode: true,
          country: true,
          dateOfBirth: true,
          gender: true,
          bankName: true,
          bankAccountNumber: true,
          bankAccountHolderName: true,
          iban: true,
          language: true,
          timezone: true,
          notifications: true,
        },
      })

      if (!user) {
        throw new Error("User not found")
      }

      // Calculate profile completeness
      const profileFields = [
        // Basic info (required)
        user.firstName,
        user.lastName,
        user.email,
        user.phone,

        // Optional but valuable fields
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
      ]

      const completedFields = profileFields.filter(
        (field) => field !== null && field !== undefined && field !== ""
      ).length

      const totalFields = profileFields.length
      const calculatedCompleteness = (completedFields / totalFields) * 100

      // Count completed sections
      const sections = [
        {
          // Basic Information
          fields: [user.firstName, user.lastName, user.email, user.phone],
          required: 4,
        },
        {
          // Contact & Communication
          fields: [user.phone, user.secondaryPhone, user.whatsappNumber],
          required: 1,
        },
        {
          // Address Information
          fields: [user.address, user.city, user.country],
          required: 2,
        },
        {
          // Personal Details
          fields: [user.dateOfBirth, user.gender],
          required: 1,
        },
        {
          // Banking Information
          fields: [
            user.bankName,
            user.bankAccountNumber,
            user.bankAccountHolderName,
          ],
          required: 2,
        },
        {
          // Preferences
          fields: [user.language, user.timezone],
          required: 1,
        },
      ]

      const completedSections = sections.filter((section) => {
        const filledFields = section.fields.filter(
          (field) => field !== null && field !== undefined && field !== ""
        ).length
        return filledFields >= section.required
      }).length

      return {
        completeness: Math.round(calculatedCompleteness),
        lastUpdated: user.updatedAt,
        joinedDate: user.createdAt,
        totalSections: sections.length,
        completedSections,
      }
    },
    [`user-profile-stats-${userId}`],
    {
      tags: [`user-${userId}`, "user-profile-stats"],
      revalidate: 300, // 5 minutes
    }
  )()
}

export async function getAllBanks() {
  await requirePermission("profile:view")

  return await unstable_cache(
    async () => {
      return await db.bank.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
      })
    },
    ["active-banks"],
    {
      tags: ["banks"],
      revalidate: 3600, // 1 hour
    }
  )()
}
