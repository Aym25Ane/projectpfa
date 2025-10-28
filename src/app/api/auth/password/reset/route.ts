import { NextResponse } from "next/server"

import type { LocaleType } from "@/types"

import { getPasswordResetTokenByEmail } from "@/data/password-reset-token"

import { ForgotPasswordSchema } from "@/schemas/forgot-passward-schema"

import { i18n } from "@/configs/i18n"
import { sendPasswordResetEmail, sendVerificationEmail } from "@/lib/mail"
import { db } from "@/lib/prisma"
import {
  generatePasswordResetToken,
  generateVerificationToken,
} from "@/lib/tokens"

const GENERIC_MESSAGE =
  "If an account exists with that email, you'll receive instructions shortly."
const PASSWORD_RESET_TOKEN_TTL_MS = 60 * 60 * 1000
const RESEND_COOLDOWN_MS = 5 * 60 * 1000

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
    const payload = await req.json()
    const parsed = ForgotPasswordSchema.safeParse(payload)

    if (!parsed.success) {
      return NextResponse.json(
        { message: "Invalid email address." },
        { status: 400 }
      )
    }

    const { email } = parsed.data

    const resolveLocale = (input?: string | null): LocaleType | undefined => {
      if (!input) return undefined
      const candidate = input.split("-")[0].toLowerCase()
      return (i18n.locales as readonly string[]).includes(candidate)
        ? (candidate as LocaleType)
        : undefined
    }

    const headerLocale = resolveLocale(
      req.headers.get("x-client-locale")?.trim() ||
        req.headers.get("accept-language")?.split(",")[0]?.trim()
    )

    const user = await db.user.findUnique({
      where: { email },
      select: {
        id: true,
        firstName: true,
        emailVerified: true,
        language: true,
      },
    })

    if (!user) {
      return NextResponse.json({ message: GENERIC_MESSAGE })
    }

    const userLocale = resolveLocale(user.language)
    const localeForEmail =
      headerLocale ?? userLocale ?? (i18n.defaultLocale as LocaleType)

    const existingToken = await getPasswordResetTokenByEmail(email)
    if (existingToken) {
      const expiresIn = existingToken.expires.getTime() - Date.now()
      const timeSinceIssued = Math.max(
        0,
        PASSWORD_RESET_TOKEN_TTL_MS - expiresIn
      )

      if (timeSinceIssued < RESEND_COOLDOWN_MS) {
        return NextResponse.json({
          message:
            "We've recently sent password reset instructions. Please check your inbox or try again in a few minutes.",
        })
      }
    }

    const passwordResetToken = await generatePasswordResetToken(email)
    const baseUrlOverride = resolveRequestBaseUrl(req)

    await sendPasswordResetEmail({
      email: passwordResetToken.email,
      token: passwordResetToken.token,
      locale: localeForEmail,
      baseUrlOverride,
    })

    if (!user.emailVerified) {
      try {
        const verificationToken = await generateVerificationToken(email)
        await sendVerificationEmail({
          email: verificationToken.email,
          token: verificationToken.token,
          displayName: user.firstName,
          locale: localeForEmail,
          baseUrlOverride,
        })
      } catch (verificationError) {
        console.warn(
          "Password reset: failed to send supplemental verification email",
          verificationError
        )
      }
    }

    return NextResponse.json({
      message:
        "Check your email for the next steps. If your account isn't verified yet, follow the verification link first.",
    })
  } catch (error) {
    console.error("Password reset request error:", error)
    return NextResponse.json(
      {
        message:
          "We couldn't start the password reset process. Try again later.",
      },
      { status: 500 }
    )
  }
}
