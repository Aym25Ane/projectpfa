import { z } from "zod"

import { isValidMoroccanPhone } from "@/lib/phone-validation"

export type RegisterSchemaMessages = {
  firstNameMin: string
  firstNameMax: string
  lastNameMin: string
  lastNameMax: string
  storeNameMin: string
  storeNameMax: string
  storeNameInvalidChars: string
  emailInvalid: string
  phoneInvalid: string
  passwordMin: string
  passwordLetter: string
  passwordNumber: string
}

const defaultMessages: RegisterSchemaMessages = {
  firstNameMin: "First Name must contain at least 2 characters.",
  firstNameMax: "First Name must contain at most 50 characters.",
  lastNameMin: "Last Name must contain at least 2 characters.",
  lastNameMax: "Last Name must contain at most 50 characters.",
  storeNameMin: "Store Name must contain at least 3 characters.",
  storeNameMax: "Store Name must contain at most 50 characters.",
  storeNameInvalidChars:
    "Store Name can only contain letters, numbers, spaces, hyphens, and underscores.",
  emailInvalid: "Invalid email address",
  phoneInvalid:
    "Phone number must be a valid Moroccan number starting with 0 and exactly 10 digits",
  passwordMin: "Password must contain at least 8 characters",
  passwordLetter: "Password must contain at least one letter.",
  passwordNumber: "Password must contain at least one number.",
}

export function createMoroccanPhoneSchema(message: string) {
  return z.string().trim().refine(isValidMoroccanPhone, { message })
}

export function createRegisterSchema(
  messages: Partial<RegisterSchemaMessages> = {}
) {
  const m = { ...defaultMessages, ...messages }

  return z.object({
    firstName: z
      .string()
      .trim()
      .min(2, { message: m.firstNameMin })
      .max(50, { message: m.firstNameMax }),
    lastName: z
      .string()
      .trim()
      .min(2, { message: m.lastNameMin })
      .max(50, { message: m.lastNameMax }),
    storeName: z
      .string()
      .trim()
      .min(3, { message: m.storeNameMin })
      .max(50, { message: m.storeNameMax })
      .regex(/^[a-zA-Z0-9\s\-_]+$/, {
        message: m.storeNameInvalidChars,
      }),
    email: z
      .string()
      .email({ message: m.emailInvalid })
      .toLowerCase()
      .trim(),
    phone: createMoroccanPhoneSchema(m.phoneInvalid),
    password: z
      .string()
      .min(8, { message: m.passwordMin })
      .regex(/(?=.*[a-zA-Z])/, { message: m.passwordLetter })
      .regex(/(?=.*[0-9])/, { message: m.passwordNumber }),
  })
}

export const moroccanPhoneSchema = createMoroccanPhoneSchema(
  defaultMessages.phoneInvalid
)

export const RegisterSchema = createRegisterSchema()
