import { Resend } from "resend"

import type { LocaleType } from "@/types"
import type { ReactElement } from "react"

import { i18n } from "@/configs/i18n"

import { PasswordResetEmail } from "@/components/mail-templates/password-resent-email"
import { TwoFactorTokenEmail } from "@/components/mail-templates/two-factor-email-token"
import { VerificationEmail } from "@/components/mail-templates/verification-email"

const resendApiKey = process.env.RESEND_API_KEY?.trim()
const resendClient = resendApiKey ? new Resend(resendApiKey) : null

const productName =
  process.env.NEXT_PUBLIC_APP_NAME?.trim() || "Nour Hijab Affiliate"

const fromAddress = (() => {
  const email = process.env.RESEND_FROM_EMAIL?.trim()
  const name = process.env.RESEND_FROM_NAME?.trim()

  if (email && name) return `${name} <${email}>`
  if (email) return email
  return "onboarding@resend.dev"
})()

const replyToAddress = process.env.RESEND_REPLY_TO?.trim()

const resolveLocale = (locale?: string | null): LocaleType => {
  if (!locale) return i18n.defaultLocale as LocaleType
  const normalized = locale.toLowerCase()
  return (i18n.locales as readonly string[]).includes(normalized)
    ? (normalized as LocaleType)
    : (i18n.defaultLocale as LocaleType)
}

const defaultLocale = resolveLocale(process.env.NEXT_PUBLIC_DEFAULT_LOCALE)

const baseUrl = (() => {
  const fromEnv =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.APP_URL?.trim() ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined)

  return (fromEnv || "http://localhost:3000").replace(/\/?$/, "")
})()

const buildLocalizedPath = (pathname: string, locale?: string | null) => {
  const sanitizedPath = pathname.startsWith("/") ? pathname : `/${pathname}`
  const resolvedLocale = resolveLocale(locale ?? defaultLocale)
  return `/${resolvedLocale}${sanitizedPath}`
}

const buildAbsoluteUrl = (pathname: string) => {
  const sanitizedPath = pathname.startsWith("/") ? pathname : `/${pathname}`
  return `${baseUrl}${sanitizedPath}`
}

const sendEmail = async (options: {
  to: string
  subject: string
  react: ReactElement
}) => {
  if (!resendClient) {
    throw new Error(
      "Resend client is not configured. Set RESEND_API_KEY first."
    )
  }

  const payload: Parameters<typeof resendClient.emails.send>[0] = {
    from: fromAddress,
    to: options.to,
    subject: options.subject,
    react: options.react,
  }

  if (replyToAddress) {
    payload.replyTo = replyToAddress
  }

  await resendClient.emails.send(payload)
}

const VERIFICATION_TOKEN_EXPIRY_MINUTES = 60
const PASSWORD_RESET_TOKEN_EXPIRY_MINUTES = 60
const TWO_FACTOR_TOKEN_EXPIRY_MINUTES = 5

export const sendTwoFactorTokenEmail = async (params: {
  email: string
  token: string
  locale?: string | null
}) => {
  const { email, token, locale } = params
  const loginPath = buildLocalizedPath("/sign-in", locale)

  await sendEmail({
    to: email,
    subject: `${productName}: your security code`,
    react: TwoFactorTokenEmail({
      token,
      loginUrl: buildAbsoluteUrl(loginPath),
      expiresInMinutes: TWO_FACTOR_TOKEN_EXPIRY_MINUTES,
    }) as ReactElement,
  })
}

export const sendPasswordResetEmail = async (params: {
  email: string
  token: string
  locale?: string | null
}) => {
  const { email, token, locale } = params
  const resetPath = `${buildLocalizedPath("/new-password", locale)}?token=${token}`

  await sendEmail({
    to: email,
    subject: `${productName}: reset your password`,
    react: PasswordResetEmail({
      resetLink: buildAbsoluteUrl(resetPath),
      expiresInMinutes: PASSWORD_RESET_TOKEN_EXPIRY_MINUTES,
    }) as ReactElement,
  })
}

export const sendVerificationEmail = async (params: {
  email: string
  token: string
  displayName?: string | null
  locale?: string | null
}) => {
  const { email, token, displayName, locale } = params
  const verifyPath = `${buildLocalizedPath("/verify-email", locale)}?token=${token}`

  await sendEmail({
    to: email,
    subject: `${productName}: verify your email`,
    react: VerificationEmail({
      confirmLink: buildAbsoluteUrl(verifyPath),
      expiresInMinutes: VERIFICATION_TOKEN_EXPIRY_MINUTES,
      displayName: displayName ?? undefined,
    }) as ReactElement,
  })
}
