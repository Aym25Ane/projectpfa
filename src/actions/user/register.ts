"use server"

import bcrypt from "bcryptjs"

import type { z } from "zod"

import { getUserByEmail } from "@/data/user"
import { getUserByPhone } from "@/data/user"

import { RegisterSchema } from "@/schemas/user-schema"

import { sendVerificationEmail } from "@/lib/mail"
import { db } from "@/lib/prisma"
import { generateVerificationToken } from "@/lib/tokens"

export const register = async (
  values: z.infer<typeof RegisterSchema>,
  role: string
) => {
  const validatedFields = RegisterSchema.safeParse(values)

  if (!validatedFields.success) {
    return JSON.parse(JSON.stringify({ error: "Invalid fields!" }))
  }

  const { email, password, firstName, lastName, phone } = validatedFields.data

  const hashedPassword = await bcrypt.hash(password, 10)

  const existingUser = await getUserByEmail(email)

  if (existingUser) {
    return JSON.parse(JSON.stringify({ error: "Email already in Used" }))
  }

  const existingPhoneUser = await getUserByPhone(phone)

  if (existingPhoneUser) {
    return JSON.parse(
      JSON.stringify({ error: "Phone number already in use" })
    )
  }

  if (
    (role !== "" || role === undefined) &&
    (role === "SELLER" || role === "PROVIDER" || role === "DELEVERY")
  ) {
    await db.user.create({
      data: {
        firstName: firstName,
        lastName: lastName,
        email,
        phone,
        password: hashedPassword,
      },
    })
  } else {
    return { error: "Something went wrong , try later !" }
  }

  const verificationToken = await generateVerificationToken(email)

  await sendVerificationEmail({
    email: verificationToken.email,
    token: verificationToken.token,
    displayName: firstName,
  })
  return JSON.parse(JSON.stringify({ success: "Confirmation email sent!" }))
}
