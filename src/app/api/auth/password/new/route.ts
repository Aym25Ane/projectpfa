import { NextResponse } from "next/server"
import bcrypt from "bcryptjs"
import { z } from "zod"

import { getPasswordResetTokenByToken } from "@/data/password-reset-token"

import { db } from "@/lib/prisma"

const NewPasswordRequestSchema = z
  .object({
    password: z.string().min(8, {
      message: "Password must contain at least 8 characters",
    }),
    confirmPassword: z.string().min(8, {
      message: "Confirm password must contain at least 8 characters",
    }),
    token: z.string().min(1, { message: "Reset token is required." }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords must match",
    path: ["confirmPassword"],
  })

export async function POST(req: Request) {
  try {
    const payload = await req.json()
    const parsed = NewPasswordRequestSchema.safeParse(payload)

    if (!parsed.success) {
      return NextResponse.json(
        { message: "Invalid password or token." },
        { status: 400 }
      )
    }

    const { token, password } = parsed.data

    const existingToken = await getPasswordResetTokenByToken(token)

    if (!existingToken) {
      return NextResponse.json(
        {
          message:
            "This password reset link is invalid or has already been used.",
        },
        { status: 400 }
      )
    }

    if (existingToken.expires < new Date()) {
      await db.passwordResetToken.delete({ where: { id: existingToken.id } })

      return NextResponse.json(
        {
          message:
            "This password reset link has expired. Request a new one to continue.",
        },
        { status: 400 }
      )
    }

    const user = await db.user.findUnique({
      where: { email: existingToken.email },
      select: { id: true },
    })

    if (!user) {
      await db.passwordResetToken.delete({ where: { id: existingToken.id } })

      return NextResponse.json(
        { message: "We couldn't find a user associated with this link." },
        { status: 400 }
      )
    }

    const hashedPassword = await bcrypt.hash(password, 12)

    await db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          password: hashedPassword,
          sessionVersion: { increment: 1 },
        },
      })

      await tx.passwordResetToken.delete({ where: { id: existingToken.id } })
    })

    return NextResponse.json({
      message:
        "Your password has been updated. You can now sign in with the new credentials.",
    })
  } catch (error) {
    console.error("Password update error:", error)
    return NextResponse.json(
      { message: "We couldn't reset your password. Please try again." },
      { status: 500 }
    )
  }
}
