import { NextResponse } from "next/server"
import bcrypt from "bcryptjs"

import type { LocaleType, RegisterFormType } from "@/types"

import { RegisterSchema } from "@/schemas/register-schema"

import { i18n } from "@/configs/i18n"
import { sendVerificationEmail } from "@/lib/mail"
import { db } from "@/lib/prisma"
import { generateVerificationToken } from "@/lib/tokens"

type FieldError = {
  path: (keyof RegisterFormType)[]
  message: string
}

const resolveRequestBaseUrl = (request: Request) => {
  const origin = request.headers.get("origin")?.trim()
  if (origin) {
    return origin
  }

  const forwardedHost =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    request.headers.get("host")?.split(",")[0]?.trim()

  if (!forwardedHost) {
    return undefined
  }

  const forwardedProto =
    request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https"

  return `${forwardedProto}://${forwardedHost}`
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

    const { email, password, firstName, lastName, phone, storeName } =
      parsed.data

    const localeHeader =
      req.headers.get("x-client-locale")?.trim() ||
      req.headers.get("accept-language")?.split(",")[0]?.trim()

    const normalizedLocale = (() => {
      if (!localeHeader) {
        return undefined
      }

      const candidate = localeHeader.split("-")[0].toLowerCase()
      return (i18n.locales as readonly string[]).includes(candidate)
        ? (candidate as LocaleType)
        : undefined
    })()

    const localeForUser = normalizedLocale ?? (i18n.defaultLocale as LocaleType)

    // Check if email already exists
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

    // Check if phone number already exists
    const existingPhone = await db.user.findUnique({
      where: { phone: phone },
    })

    if (existingPhone) {
      const issues: FieldError[] = [
        {
          path: ["phone"],
          message:
            "An account with this phone number already exists.",
        },
      ]

      return NextResponse.json({ issues }, { status: 400 })
    }

    // Check if store name already exists
    const existingStoreName = await db.user.findUnique({ where: { storeName } })

    if (existingStoreName) {
      const issues: FieldError[] = [
        {
          path: ["storeName"],
          message:
            "This store name is already taken. Please choose a different one.",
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
          storeName,
          email,
          password: hashedPassword,
          phone: phone,
          isVerifiedByAdmin: false,
          language: localeForUser,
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

    const baseUrlOverride = resolveRequestBaseUrl(req)

    try {
      await sendVerificationEmail({
        email: verificationToken.email,
        token: verificationToken.token,
        displayName: firstName,
        locale: localeForUser,
        baseUrlOverride,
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
        const meta = (error as { meta?: { target?: string[] } }).meta
        const target = meta?.target?.join(", ") ?? ""
        const isPhone = target.includes("phone")
        const issues: FieldError[] = [
          {
            path: [isPhone ? "phone" : "email"],
            message: isPhone
              ? "An account with this phone number already exists."
              : "An account with this email already exists.",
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
