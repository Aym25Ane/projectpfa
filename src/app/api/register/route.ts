import { NextResponse } from "next/server"
import bcrypt from "bcryptjs"

import type { LocaleType, RegisterFormType } from "@/types"

import { createRegisterSchema } from "@/schemas/register-schema"

import { i18n } from "@/configs/i18n"
import { getDictionary } from "@/lib/get-dictionary"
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

function resolveLocale(req: Request): LocaleType {
  const localeHeader =
    req.headers.get("x-client-locale")?.trim() ||
    req.headers.get("accept-language")?.split(",")[0]?.trim()

  if (localeHeader) {
    const candidate = localeHeader.split("-")[0].toLowerCase()
    if ((i18n.locales as readonly string[]).includes(candidate)) {
      return candidate as LocaleType
    }
  }

  return i18n.defaultLocale as LocaleType
}

export async function POST(req: Request) {
  const locale = resolveLocale(req)
  const dictionary = await getDictionary(locale)
  const signUpDict = dictionary.auth?.signUp ?? {}
  const dbErrors = signUpDict.dbErrors ?? {}
  const schemaErrors = signUpDict.schemaErrors ?? {}

  try {
    const body = await req.json()
    const LocalizedRegisterSchema = createRegisterSchema(schemaErrors)
    const parsed = LocalizedRegisterSchema.safeParse(body)

    if (!parsed.success) {
      const issues: FieldError[] = parsed.error.issues.map((issue) => ({
        path: [(issue.path[0] as keyof RegisterFormType) ?? "firstName"],
        message: issue.message,
      }))

      return NextResponse.json({ issues }, { status: 400 })
    }

    const { email, password, firstName, lastName, phone, storeName } =
      parsed.data

    const existingUser = await db.user.findUnique({ where: { email } })

    if (existingUser) {
      const issues: FieldError[] = [
        {
          path: ["email"],
          message:
            dbErrors.emailAlreadyExists ??
            "An account with this email already exists.",
        },
      ]

      return NextResponse.json({ issues }, { status: 400 })
    }

    const existingPhone = await db.user.findUnique({
      where: { phone: phone },
    })

    if (existingPhone) {
      const issues: FieldError[] = [
        {
          path: ["phone"],
          message:
            dbErrors.phoneAlreadyExists ??
            "An account with this phone number already exists.",
        },
      ]

      return NextResponse.json({ issues }, { status: 400 })
    }

    const existingStoreName = await db.user.findUnique({ where: { storeName } })

    if (existingStoreName) {
      const issues: FieldError[] = [
        {
          path: ["storeName"],
          message:
            dbErrors.storeNameAlreadyTaken ??
            "This store name is already taken. Please choose a different one.",
        },
      ]

      return NextResponse.json({ issues }, { status: 400 })
    }

    const sellerRole = await db.role.findUnique({ where: { name: "seller" } })

    if (!sellerRole) {
      console.error("Register API: seller role not found")
      return NextResponse.json(
        {
          message:
            dbErrors.registrationUnavailable ??
            "Registration is temporarily unavailable.",
        },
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
          language: locale,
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
        locale: locale,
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
        dbErrors.unableToCreate ??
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
              ? (dbErrors.phoneAlreadyExists ??
                "An account with this phone number already exists.")
              : (dbErrors.emailAlreadyExists ??
                "An account with this email already exists."),
          },
        ]

        return NextResponse.json({ issues }, { status: 400 })
      }
    }

    return NextResponse.json(
      {
        message:
          dbErrors.unableToCreate ??
          "Unable to create account at this time.",
      },
      { status: 500 }
    )
  }
}
