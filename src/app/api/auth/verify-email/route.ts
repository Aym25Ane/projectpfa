import { NextResponse } from "next/server"

import {
  getVerificationTokenByEmail,
  getVerificationTokenByToken,
} from "@/data/verification-token"

import { VerifyEmailSchema } from "@/schemas/verify-email-schema"

import { sendVerificationEmail } from "@/lib/mail"
import { db } from "@/lib/prisma"
import { generateVerificationToken } from "@/lib/tokens"

const VERIFICATION_TOKEN_TTL_MS = 60 * 60 * 1000
const RESEND_COOLDOWN_MS = 5 * 60 * 1000

const GENERIC_SUCCESS_MESSAGE =
  "If an account exists for that email address, we just sent a verification link."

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
    const parsed = VerifyEmailSchema.safeParse(payload)

    if (!parsed.success) {
      return NextResponse.json(
        { message: "Invalid email address." },
        { status: 400 }
      )
    }

    const { email } = parsed.data

    const user = await db.user.findUnique({
      where: { email },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        emailVerified: true,
        language: true,
      },
    })

    if (!user) {
      return NextResponse.json({ message: GENERIC_SUCCESS_MESSAGE })
    }

    if (user.emailVerified) {
      return NextResponse.json({
        message: "This email is already verified. You can sign in now.",
      })
    }

    const existingToken = await getVerificationTokenByEmail(email)
    if (existingToken) {
      const expiresIn = existingToken.expires.getTime() - Date.now()
      const timeSinceIssued = Math.max(0, VERIFICATION_TOKEN_TTL_MS - expiresIn)

      if (timeSinceIssued < RESEND_COOLDOWN_MS) {
        return NextResponse.json({
          message:
            "A verification email was sent recently. Please check your inbox or try again in a few minutes.",
        })
      }
    }

    const verificationToken = await generateVerificationToken(email)

    const baseUrlOverride = resolveRequestBaseUrl(req)

    await sendVerificationEmail({
      email: verificationToken.email,
      token: verificationToken.token,
      displayName: user.firstName,
      locale: user.language,
      baseUrlOverride,
    })

    return NextResponse.json({ message: GENERIC_SUCCESS_MESSAGE })
  } catch (error) {
    console.error("Verify email POST error:", error)
    return NextResponse.json(
      {
        message:
          "Unable to send the verification email. Please try again later.",
      },
      { status: 500 }
    )
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const token = searchParams.get("token")

    if (!token) {
      return NextResponse.json(
        { message: "Verification token is missing." },
        { status: 400 }
      )
    }

    const existingToken = await getVerificationTokenByToken(token)

    if (!existingToken) {
      return NextResponse.json(
        {
          message:
            "This verification link is invalid or has already been used.",
        },
        { status: 400 }
      )
    }

    if (existingToken.expires < new Date()) {
      await db.verificationToken.delete({ where: { id: existingToken.id } })

      return NextResponse.json(
        {
          message:
            "This verification link has expired. Request a new one to continue.",
        },
        { status: 400 }
      )
    }

    const user = await db.user.findUnique({
      where: { email: existingToken.email },
      select: { id: true, emailVerified: true },
    })

    if (!user) {
      await db.verificationToken.delete({ where: { id: existingToken.id } })

      return NextResponse.json(
        {
          message:
            "We could not find a matching user for this verification link.",
        },
        { status: 400 }
      )
    }

    await db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          emailVerified: user.emailVerified ?? new Date(),
          sessionVersion: { increment: 1 },
        },
      })

      await tx.verificationToken.delete({ where: { id: existingToken.id } })
    })

    return NextResponse.json({
      message:
        "Email verified successfully. You can sign in once an admin approves your account.",
    })
  } catch (error) {
    console.error("Verify email GET error:", error)
    return NextResponse.json(
      { message: "We could not verify this email. Please try again." },
      { status: 500 }
    )
  }
}
