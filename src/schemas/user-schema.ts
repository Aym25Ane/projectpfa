import { SellerType, VehicleType } from "@prisma/client"
import { z } from "zod"

import { moroccanPhoneSchema } from "@/schemas/register-schema"

export const ChangePasswordSchema = z
  .object({
    password: z.optional(z.string()),
    newPassword: z.optional(z.string().min(6)),
  })
  .refine(
    (data) => {
      if (data.password && !data.newPassword) {
        return false
      }

      return true
    },
    {
      message: "New password is required!",
      path: ["newPassword"],
    }
  )
  .refine(
    (data) => {
      if (data.newPassword && !data.password) {
        return false
      }

      return true
    },
    {
      message: "Password is required!",
      path: ["password"],
    }
  )
export const AccountSettingsSchema = z.object({
  firstname: z.optional(z.string()),
  lastname: z.optional(z.string()),
  isTwoFactorEnable: z.optional(z.boolean()),
  email: z.optional(z.string().email()),
  // role: z.enum([UserRole.ADMIN, UserRole.SELLER, UserRole.PROVIDER , UserRole.DELEVERY , UserRole.SUBADMIN]),
  // password: z.optional(z.string()),
  // newPassword: z.optional(z.string().min(6)),
})
// .refine(
//   (data) =>
//      {
//     if (data.password && !data.newPassword) {
//       return false;
//     }

//     return true;
//   },
//   {
//     message: "New password is required!",
//     path: ["newPassword"],
//   }
// )
// .refine(
//   (data) => {
//     if (data.newPassword && !data.password) {
//       return false;
//     }

//     return true;
//   },
//   {
//     message: "Password is required!",
//     path: ["password"],
//   }
// );
export const NewPasswordSchema = z.object({
  password: z.string().min(6, {
    message: "Minimum of 6 characters required",
  }),
})
export const ResetSchema = z.object({
  email: z.string().email({
    message: "Email is required",
  }),
})

export const LoginSchema = z.object({
  email: z.string().email({
    message: "Email is required",
  }),
  password: z.string().min(1, {
    message: "Password is required",
  }),
  code: z.optional(z.string()),
})

export const RegisterSchema = z.object({
  email: z.string().email({
    message: "Email is required",
  }),
  password: z.string().min(6, {
    message: "Minimun 6 characters required",
  }),
  firstName: z.string().min(1, {
    message: "first name is require",
  }),
  lastName: z.string().min(1, {
    message: "lastname is require",
  }),
  phone: moroccanPhoneSchema,
})

// User creation schema
export const createUserSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email("Invalid email address"),
  password: z
    .string()
    .min(8, {
      message: "Password must contain at least 8 characters",
    })
    .max(250, {
      message: "Password must contain at most 250 characters",
    })
    .regex(/(?=.*[a-zA-Z])/, {
      message: "Password must contain at least one letter.",
    })
    .regex(/(?=.*[0-9])/, {
      message: "Password must contain at least one number.",
    }),
  phone: moroccanPhoneSchema,
  roleId: z.string().min(1, "Role is required"),
  affiliateId: z.string().optional().nullable(),
  commissionRate: z.number().min(0).max(100).optional().nullable(),
  isVerifiedByAdmin: z.boolean().default(true),
  sellerType: z.nativeEnum(SellerType).default(SellerType.NORMAL),
  storeName: z.string().optional().nullable(),
  // Delivery Personnel fields
  warehouseId: z.number().optional().nullable(),
  warehouseIds: z.array(z.number()).optional(),
  vehicleType: z.nativeEnum(VehicleType).optional().nullable(),
  vehiclePlate: z.string().optional().nullable(),
})

export type CreateUserSchema = z.infer<typeof createUserSchema>

// User update schema
export const updateUserSchema = z.object({
  id: z.string().min(1, "User ID is required"),
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email("Invalid email address"),
  phone: moroccanPhoneSchema,
  roleId: z.string().optional(),
  affiliateId: z.string().optional().nullable(),
  commissionRate: z.number().min(0).max(100).optional().nullable(),
  isVerifiedByAdmin: z.boolean().optional(),
  emailVerified: z.boolean().optional(),
  sellerType: z.nativeEnum(SellerType).optional(),
  storeName: z.string().optional().nullable(),
  warehouseId: z.number().optional().nullable(),
  warehouseIds: z.array(z.number()).optional(),
  vehicleType: z.nativeEnum(VehicleType).optional().nullable(),
  vehiclePlate: z.string().optional().nullable(),
})

export type UpdateUserSchema = z.infer<typeof updateUserSchema>

// Search params schema for user listing
export const searchParamsSchema = z.object({
  perPage: z.coerce.number().default(10),
  page: z.coerce.number().default(1),
  sort: z.string().optional(),
  email: z.string().optional(),
  // Combined search for first name, last name, and phone
  search: z.string().optional(),
  role: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((val) => {
      if (!val) return undefined
      if (typeof val === "string") {
        // Handle comma-separated string like "admin,subadmin"
        return val
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean)
      }
      return val
    }),
  isVerifiedByAdmin: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((val) => {
      if (!val) return undefined
      if (typeof val === "string") {
        return val
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean)
      }
      return val
    }),
  emailVerified: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((val) => {
      if (!val) return undefined
      if (typeof val === "string") {
        return val
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean)
      }
      return val
    }),
  sellerType: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((val) => {
      if (!val) return undefined
      if (typeof val === "string") {
        return val
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean)
      }
      return val
    }),
  from: z.string().optional(),
  to: z.string().optional(),
})

// Update user roles schema
export const updateUserRolesSchema = z.object({
  userId: z.string().min(1, "User ID is required"),
  roleIds: z
    .array(z.string().min(1, "Role ID is required"))
    .min(1, "At least one role is required"),
})

export type UpdateUserRolesSchema = z.infer<typeof updateUserRolesSchema>
