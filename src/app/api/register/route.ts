import { NextResponse } from "next/server"
import bcrypt from "bcryptjs"

import type { RegisterFormType } from "@/types"

import { RegisterSchema } from "@/schemas/register-schema"

import { sendVerificationEmail } from "@/lib/mail"
import { db } from "@/lib/prisma"
import { generateVerificationToken } from "@/lib/tokens"

type FieldError = {
  path: (keyof RegisterFormType)[]
  message: string
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const parsed = RegisterSchema.safeParse(body)

    if (!parsed.success) {
      const issues: FieldError[] = parsed.error.issues.map((issue) => ({
        path: [(issue.path[0] as keyof RegisterFormType) ?? "firstName"],
        message: issue.message,
      }))

      return NextResponse.json({ issues }, { status: 400 })
    }

    const { email, password, firstName, lastName } = parsed.data

    const existingUser = await db.user.findUnique({ where: { email } })

    if (existingUser) {
      const issues: FieldError[] = [
        {
          path: ["email"],
          message: "An account with this email already exists.",
        },
      ]

      return NextResponse.json({ issues }, { status: 400 })
    }

    const sellerRole = await db.role.findUnique({ where: { name: "seller" } })

    if (!sellerRole) {
      console.error("Register API: seller role not found")
      return NextResponse.json(
        { message: "Registration is temporarily unavailable." },
        { status: 500 }
      )
    }

    const hashedPassword = await bcrypt.hash(password, 12)

    await db.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          firstName,
          lastName,
          email,
          password: hashedPassword,
          phone: "",
          isVerifiedByAdmin: false,
        },
      })

      await tx.userRole.create({
        data: {
          userId: user.id,
          roleId: sellerRole.id,
        },
      })
    })

    const verificationToken = await generateVerificationToken(email)

    try {
      await sendVerificationEmail({
        email: verificationToken.email,
        token: verificationToken.token,
        displayName: firstName,
      })
    } catch (emailError) {
      console.error(
        "Register API: failed to send verification email",
        emailError
      )
    }

    return NextResponse.json({
      message:
        "Account created. Please verify your email address and wait for admin approval.",
    })
  } catch (error) {
    console.error("Register API error:", error)

    if (typeof error === "object" && error !== null && "code" in error) {
      const prismaCode = (error as { code?: string }).code
      if (prismaCode === "P2002") {
        const issues: FieldError[] = [
          {
            path: ["email"],
            message: "An account with this email already exists.",
          },
        ]

        return NextResponse.json({ issues }, { status: 400 })
      }
    }

    return NextResponse.json(
      { message: "Unable to create account at this time." },
      { status: 500 }
    )
  }
}
