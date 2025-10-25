"use server"

import type { z } from "zod"

import { getUserByEmail } from "@/data/user"

import { ResetSchema } from "@/schemas/user-schema"

import { sendPasswordResetEmail } from "@/lib/mail"
import { generatePasswordResetToken } from "@/lib/tokens"

export const reset = async (values: z.infer<typeof ResetSchema>) => {
  const validatedFields = ResetSchema.safeParse(values)

  if (!validatedFields.success) {
    return { error: "Invalid email!" }
  }

  const { email } = validatedFields.data

  const existingUser = await getUserByEmail(email)

  if (!existingUser) {
    return { error: "Email not found" }
  }

  const passwordResetToken = await generatePasswordResetToken(email)

  await sendPasswordResetEmail({
    email: passwordResetToken.email,
    token: passwordResetToken.token,
    locale: existingUser.language,
  })

  return { success: "Rest email sent!" }
}
