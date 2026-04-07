import { Gender } from "@prisma/client"
import { z } from "zod"

// Profile update schema
export const updateProfileSchema = z.object({
  // Basic Information
  firstName: z
    .string()
    .min(1, "First name is required")
    .max(50, "First name too long"),
  lastName: z
    .string()
    .min(1, "Last name is required")
    .max(50, "Last name too long"),
  email: z.string().email("Invalid email address"),
  phone: z.string().min(1, "Phone number is required"),
  image: z.string().url("Invalid image URL").optional().or(z.literal("")),

  // Contact Information
  secondaryPhone: z.string().optional().or(z.literal("")),
  whatsappNumber: z.string().optional().or(z.literal("")),

  // Address Information
  address: z.string().optional().or(z.literal("")),
  city: z.string().optional().or(z.literal("")),
  postalCode: z.string().optional().or(z.literal("")),
  country: z.string().optional().or(z.literal("")),

  // Personal Information
  dateOfBirth: z.coerce.date().optional().nullable(),
  gender: z.nativeEnum(Gender).optional().nullable(),

  // Banking Information
  bankName: z.string().optional().or(z.literal("")),
  bankAccountNumber: z.string().optional().or(z.literal("")),
  bankAccountHolderName: z.string().optional().or(z.literal("")),
  iban: z.string().optional().or(z.literal("")),

  // Preferences
  language: z.string().min(2, "Language is required").default("en"),
  timezone: z.string().optional().or(z.literal("")),
  notifications: z.any().optional(),
})

// Section-specific schemas for partial updates
export const updateBasicInfoSchema = z.object({
  firstName: z
    .string()
    .min(1, "First name is required")
    .max(50, "First name too long"),
  lastName: z
    .string()
    .min(1, "Last name is required")
    .max(50, "Last name too long"),
  email: z.string().email("Invalid email address"),
  phone: z.string().min(1, "Phone number is required"),
  image: z.string().url("Invalid image URL").optional().or(z.literal("")),
})

export const updateContactInfoSchema = z.object({
  phone: z.string().min(1, "Primary phone is required"),
  secondaryPhone: z.string().optional().or(z.literal("")),
  whatsappNumber: z.string().optional().or(z.literal("")),
})

export const updateAddressInfoSchema = z.object({
  address: z.string().optional().or(z.literal("")),
  city: z.string().optional().or(z.literal("")),
  postalCode: z.string().optional().or(z.literal("")),
  country: z.string().optional().or(z.literal("")),
})

export const updatePersonalInfoSchema = z.object({
  dateOfBirth: z.coerce.date().optional().nullable(),
  gender: z.nativeEnum(Gender).optional().nullable(),
})

export const updateBankingInfoSchema = z
  .object({
    bankName: z.string().optional().or(z.literal("")),
    bankAccountNumber: z.string().optional().or(z.literal("")),
    bankAccountHolderName: z.string().optional().or(z.literal("")),
    iban: z.string().optional().or(z.literal("")),
  })
  .refine(
    (data) => {
      // If any banking field is provided, require bank name and account number
      const hasBankingInfo =
        data.bankName ||
        data.bankAccountNumber ||
        data.bankAccountHolderName ||
        data.iban
      if (hasBankingInfo) {
        return (
          data.bankName && data.bankAccountNumber && data.bankAccountHolderName
        )
      }
      return true
    },
    {
      message:
        "Bank name, account number, and account holder name are required when providing banking information",
      path: ["bankName"],
    }
  )

export const updatePreferencesSchema = z.object({
  language: z.string().min(2, "Language is required").default("en"),
  timezone: z.string().optional().or(z.literal("")),
  notifications: z.any().optional(),
})

// Bank management schemas (for admin)
export const createBankSchema = z.object({
  name: z
    .string()
    .min(1, "Bank name is required")
    .max(100, "Bank name too long"),
  code: z.string().optional().or(z.literal("")),
  country: z.string().min(1, "Country is required").default("Morocco"),
})

export const updateBankSchema = z.object({
  id: z.number(),
  name: z.string().min(1, "Bank name is required"),
  code: z.string().optional().or(z.literal("")),
  country: z.string().min(1, "Country is required"),
  isActive: z.boolean(),
})

// Security schemas
export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
        "Password must contain at least one uppercase letter, one lowercase letter, and one number"
      ),
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  })

export const toggleTwoFactorSchema = z.object({
  enabled: z.boolean(),
  code: z.string().optional(), // For verification when enabling
})

// Comprehensive settings schema (combines basic, address, personal info, and preferences)
export const updateSettingsSchema = z.object({
  firstName: z
    .string()
    .min(1, "First name is required")
    .max(50, "First name too long"),
  lastName: z
    .string()
    .min(1, "Last name is required")
    .max(50, "Last name too long"),
  email: z.string().email("Invalid email address"),
  phone: z.string().min(1, "Phone number is required"),
  image: z
    .string()
    .url("Invalid image URL")
    .optional()
    .nullable()
    .or(z.literal("")),

  // Personal Information (optional)
  dateOfBirth: z.coerce.date().optional().nullable(),
  gender: z.nativeEnum(Gender).optional().nullable(),
  secondaryPhone: z.string().optional().or(z.literal("")),
  whatsappNumber: z.string().optional().or(z.literal("")),

  // Address Information (optional)
  address: z.string().optional().or(z.literal("")),
  city: z.string().optional().or(z.literal("")),
  postalCode: z.string().optional().or(z.literal("")),
  country: z.string().optional().or(z.literal("")),

  // Preferences
  language: z.string().min(2, "Language is required").default("en"),
  timezone: z.string().optional().or(z.literal("")),
})

// Type exports

// Type exports
export type UpdateProfileSchema = z.infer<typeof updateProfileSchema>
export type UpdateBasicInfoSchema = z.infer<typeof updateBasicInfoSchema>
export type UpdateContactInfoSchema = z.infer<typeof updateContactInfoSchema>
export type UpdateAddressInfoSchema = z.infer<typeof updateAddressInfoSchema>
export type UpdatePersonalInfoSchema = z.infer<typeof updatePersonalInfoSchema>
export type UpdateBankingInfoSchema = z.infer<typeof updateBankingInfoSchema>
export type UpdatePreferencesSchema = z.infer<typeof updatePreferencesSchema>
export type CreateBankSchema = z.infer<typeof createBankSchema>
export type UpdateBankSchema = z.infer<typeof updateBankSchema>
export type ChangePasswordSchema = z.infer<typeof changePasswordSchema>
export type ToggleTwoFactorSchema = z.infer<typeof toggleTwoFactorSchema>
export type UpdateSettingsSchema = z.infer<typeof updateSettingsSchema>
