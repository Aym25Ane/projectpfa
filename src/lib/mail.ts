import { Resend } from "resend"

import type { LocaleType } from "@/types"
import type { ReactElement } from "react"

import { i18n } from "@/configs/i18n"
import { getDictionary } from "@/lib/get-dictionary"

import { PasswordResetEmail } from "@/components/mail-templates/password-resent-email"
import { TwoFactorTokenEmail } from "@/components/mail-templates/two-factor-email-token"
import { VerificationEmail } from "@/components/mail-templates/verification-email"

const resendApiKey = process.env.RESEND_API_KEY?.trim()
const resendClient = resendApiKey ? new Resend(resendApiKey) : null

const productName =
  process.env.NEXT_PUBLIC_APP_NAME?.trim() || "Maroc Affiliate"

const defaultButtonHelpText =
  "If the button is not working, copy and paste this link into your browser:"
const defaultAutoEmailNote =
  "This email was sent automatically. Replies are not monitored."
const defaultFooterNote =
  "If you did not request this email, you can safely ignore it."

const fallbackEmailCopy = {
  base: {
    buttonHelpText: defaultButtonHelpText,
    autoEmailNote: defaultAutoEmailNote,
    footerNote: defaultFooterNote,
  },
  passwordReset: {
    subject: "{productName}: reset your password",
    title: "Reset your password",
    previewText: "Use the link below to reset your {productName} password.",
    intro:
      "We received a request to reset the password for your {productName} account. Use the button below to choose a new password.",
    expiryNotice:
      "For security reasons this link is valid for {minutes} minutes. If it expires, you can submit a new password reset request.",
    buttonText: "Set new password",
    footerNote:
      "If you didn't ask to reset your password, you can ignore this email.",
    buttonHelpText: defaultButtonHelpText,
    autoEmailNote: defaultAutoEmailNote,
  },
  verification: {
    subject: "{productName}: verify your email",
    title: "Verify your email address",
    previewText: "Finish setting up your {productName} account.",
    greetingGeneric: "Hi there,",
    greetingNamed: "Hi {name},",
    intro:
      "Thanks for creating an account with {productName}. Confirm your email to access the dashboards and get notified when an admin approves your profile.",
    expiryNotice:
      "This link expires in {minutes} minutes. If it expires, you can request a new verification email from the sign-in screen.",
    buttonText: "Confirm email",
    footerNote:
      "If you did not create an account, you can safely ignore this message.",
    buttonHelpText: defaultButtonHelpText,
    autoEmailNote: defaultAutoEmailNote,
  },
  twoFactor: {
    subject: "{productName}: your security code",
    title: "Your security code",
    previewText: "Use this code to finish signing in to {productName}.",
    intro:
      "Enter the code below to finish signing in to {productName}. The code expires in {minutes} minutes.",
    buttonText: "Continue signing in",
    footerNote:
      "If you did not try to sign in, your password may be compromised. Reset it immediately from the sign-in page.",
    buttonHelpText: defaultButtonHelpText,
    autoEmailNote: defaultAutoEmailNote,
  },
} as const

const fromAddress = (() => {
  const email = process.env.RESEND_FROM_EMAIL?.trim()
  const name = process.env.RESEND_FROM_NAME?.trim()

  if (email && name) return `${name} <${email}>`
  if (email) return email
  return "Maroc Affiliate Auth <no-reply@auth.marocaffiliate.com>"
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

const sanitizeBaseUrl = (raw?: string | null) => {
  if (!raw) return undefined

  const trimmed = raw.trim()
  if (!trimmed) return undefined

  try {
    const prepared = trimmed.includes("://") ? trimmed : `https://${trimmed}`
    const { protocol, host } = new URL(prepared)
    if (!protocol || !host) return undefined
    return `${protocol}//${host}`
  } catch {
    return undefined
  }
}

const resolvePreviewRuntimeBaseUrl = () => {
  const isPreviewRuntime =
    process.env.VERCEL_ENV === "preview" ||
    process.env.VERCEL_TARGET_ENV === "preview"

  if (!isPreviewRuntime) {
    return undefined
  }

  return (
    sanitizeBaseUrl(process.env.NEXT_PUBLIC_VERCEL_URL) ||
    sanitizeBaseUrl(process.env.VERCEL_BRANCH_URL) ||
    sanitizeBaseUrl(process.env.VERCEL_URL)
  )
}

const defaultBaseUrl =
  resolvePreviewRuntimeBaseUrl() ||
  sanitizeBaseUrl(process.env.NEXT_PUBLIC_APP_URL) ||
  sanitizeBaseUrl(process.env.APP_URL) ||
  sanitizeBaseUrl(process.env.VERCEL_PROJECT_PRODUCTION_URL) ||
  sanitizeBaseUrl(process.env.NEXT_PUBLIC_VERCEL_URL) ||
  sanitizeBaseUrl(process.env.VERCEL_URL) ||
  "http://localhost:3000"

const ensureLeadingSlash = (value: string) =>
  value.startsWith("/") ? value : `/${value}`

const buildLocalizedPath = (pathname: string, locale?: string | null) => {
  const sanitizedPath = pathname.startsWith("/") ? pathname : `/${pathname}`
  const resolvedLocale = resolveLocale(locale ?? defaultLocale)
  return `/${resolvedLocale}${sanitizedPath}`
}

const buildAbsoluteUrl = (pathname: string, baseOverride?: string) => {
  const sanitizedPath = ensureLeadingSlash(pathname)
  const resolvedBase =
    sanitizeBaseUrl(baseOverride) ??
    sanitizeBaseUrl(defaultBaseUrl) ??
    defaultBaseUrl
  const baseWithSlash = resolvedBase.endsWith("/")
    ? resolvedBase
    : `${resolvedBase}/`

  return new URL(sanitizedPath, baseWithSlash).toString()
}

const formatTemplate = (
  template: string | undefined,
  fallback: string,
  values: Record<string, string | number> = {}
) => {
  const source = template ?? fallback

  return Object.entries(values).reduce((accumulator, [key, value]) => {
    return accumulator.replace(new RegExp(`\\{${key}\\}`, "g"), String(value))
  }, source)
}

const resolveEmailStrings = async (locale?: string | null) => {
  const resolvedLocale = resolveLocale(locale ?? defaultLocale)
  const dictionary = await getDictionary(resolvedLocale)
  const emails = dictionary.emails as
    | {
        base?: Partial<typeof fallbackEmailCopy.base>
        passwordReset?: Partial<typeof fallbackEmailCopy.passwordReset>
        verification?: Partial<typeof fallbackEmailCopy.verification>
        twoFactor?: Partial<typeof fallbackEmailCopy.twoFactor>
      }
    | undefined

  return { resolvedLocale, emails }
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
  baseUrlOverride?: string
}) => {
  const { email, token, locale, baseUrlOverride } = params
  const loginPath = buildLocalizedPath("/sign-in", locale)
  const { emails } = await resolveEmailStrings(locale)

  const subject = formatTemplate(
    emails?.twoFactor?.subject,
    fallbackEmailCopy.twoFactor.subject,
    { productName }
  )

  const title = formatTemplate(
    emails?.twoFactor?.title,
    fallbackEmailCopy.twoFactor.title,
    { productName }
  )

  const previewText = formatTemplate(
    emails?.twoFactor?.previewText,
    fallbackEmailCopy.twoFactor.previewText,
    { productName }
  )

  const intro = formatTemplate(
    emails?.twoFactor?.intro,
    fallbackEmailCopy.twoFactor.intro,
    {
      productName,
      minutes: TWO_FACTOR_TOKEN_EXPIRY_MINUTES.toString(),
    }
  )

  const buttonText =
    emails?.twoFactor?.buttonText ?? fallbackEmailCopy.twoFactor.buttonText

  const footerNote = formatTemplate(
    emails?.twoFactor?.footerNote,
    fallbackEmailCopy.twoFactor.footerNote,
    { productName }
  )

  const buttonHelpText = formatTemplate(
    emails?.twoFactor?.buttonHelpText ?? emails?.base?.buttonHelpText,
    fallbackEmailCopy.twoFactor.buttonHelpText,
    { productName }
  )

  const autoEmailNote = formatTemplate(
    emails?.twoFactor?.autoEmailNote ?? emails?.base?.autoEmailNote,
    fallbackEmailCopy.twoFactor.autoEmailNote,
    { productName }
  )

  const fallbackFooterNote = formatTemplate(
    emails?.base?.footerNote,
    fallbackEmailCopy.base.footerNote,
    { productName }
  )

  await sendEmail({
    to: email,
    subject,
    react: TwoFactorTokenEmail({
      token,
      loginUrl: buildAbsoluteUrl(loginPath, baseUrlOverride),
      copy: {
        title,
        previewText,
        intro,
        buttonText,
        footerNote,
        buttonHelpText,
        autoEmailNote,
        fallbackFooterNote,
      },
    }) as ReactElement,
  })
}

export const sendPasswordResetEmail = async (params: {
  email: string
  token: string
  locale?: string | null
  baseUrlOverride?: string
}) => {
  const { email, token, locale, baseUrlOverride } = params
  const resetPath = `${buildLocalizedPath("/new-password", locale)}?token=${token}`
  const { emails } = await resolveEmailStrings(locale)

  const subject = formatTemplate(
    emails?.passwordReset?.subject,
    fallbackEmailCopy.passwordReset.subject,
    { productName }
  )

  const title = formatTemplate(
    emails?.passwordReset?.title,
    fallbackEmailCopy.passwordReset.title,
    { productName }
  )

  const previewText = formatTemplate(
    emails?.passwordReset?.previewText,
    fallbackEmailCopy.passwordReset.previewText,
    { productName }
  )

  const intro = formatTemplate(
    emails?.passwordReset?.intro,
    fallbackEmailCopy.passwordReset.intro,
    { productName }
  )

  const expiryNotice = formatTemplate(
    emails?.passwordReset?.expiryNotice,
    fallbackEmailCopy.passwordReset.expiryNotice,
    {
      productName,
      minutes: PASSWORD_RESET_TOKEN_EXPIRY_MINUTES.toString(),
    }
  )

  const buttonText =
    emails?.passwordReset?.buttonText ??
    fallbackEmailCopy.passwordReset.buttonText

  const footerNote = formatTemplate(
    emails?.passwordReset?.footerNote,
    fallbackEmailCopy.passwordReset.footerNote,
    { productName }
  )

  const buttonHelpText = formatTemplate(
    emails?.passwordReset?.buttonHelpText ?? emails?.base?.buttonHelpText,
    fallbackEmailCopy.passwordReset.buttonHelpText,
    { productName }
  )

  const autoEmailNote = formatTemplate(
    emails?.passwordReset?.autoEmailNote ?? emails?.base?.autoEmailNote,
    fallbackEmailCopy.passwordReset.autoEmailNote,
    { productName }
  )

  const fallbackFooterNote = formatTemplate(
    emails?.base?.footerNote,
    fallbackEmailCopy.base.footerNote,
    { productName }
  )

  await sendEmail({
    to: email,
    subject,
    react: PasswordResetEmail({
      resetLink: buildAbsoluteUrl(resetPath, baseUrlOverride),
      copy: {
        title,
        previewText,
        intro,
        expiryNotice,
        buttonText,
        footerNote,
        buttonHelpText,
        autoEmailNote,
        fallbackFooterNote,
      },
    }) as ReactElement,
  })
}

export const sendVerificationEmail = async (params: {
  email: string
  token: string
  displayName?: string | null
  locale?: string | null
  baseUrlOverride?: string
}) => {
  const { email, token, displayName, locale, baseUrlOverride } = params
  const verifyPath = `${buildLocalizedPath("/verify-email", locale)}?token=${token}`
  const { emails } = await resolveEmailStrings(locale)

  const subject = formatTemplate(
    emails?.verification?.subject,
    fallbackEmailCopy.verification.subject,
    { productName }
  )

  const title = formatTemplate(
    emails?.verification?.title,
    fallbackEmailCopy.verification.title,
    { productName }
  )

  const previewText = formatTemplate(
    emails?.verification?.previewText,
    fallbackEmailCopy.verification.previewText,
    { productName }
  )

  const greetingTemplate = displayName
    ? emails?.verification?.greetingNamed
    : emails?.verification?.greetingGeneric

  const fallbackGreeting = displayName
    ? fallbackEmailCopy.verification.greetingNamed
    : fallbackEmailCopy.verification.greetingGeneric

  const greeting = formatTemplate(greetingTemplate, fallbackGreeting, {
    productName,
    name: displayName ?? "",
  })

  const intro = formatTemplate(
    emails?.verification?.intro,
    fallbackEmailCopy.verification.intro,
    { productName }
  )

  const expiryNotice = formatTemplate(
    emails?.verification?.expiryNotice,
    fallbackEmailCopy.verification.expiryNotice,
    {
      productName,
      minutes: VERIFICATION_TOKEN_EXPIRY_MINUTES.toString(),
    }
  )

  const buttonText =
    emails?.verification?.buttonText ??
    fallbackEmailCopy.verification.buttonText

  const footerNote = formatTemplate(
    emails?.verification?.footerNote,
    fallbackEmailCopy.verification.footerNote,
    { productName }
  )

  const buttonHelpText = formatTemplate(
    emails?.verification?.buttonHelpText ?? emails?.base?.buttonHelpText,
    fallbackEmailCopy.verification.buttonHelpText,
    { productName }
  )

  const autoEmailNote = formatTemplate(
    emails?.verification?.autoEmailNote ?? emails?.base?.autoEmailNote,
    fallbackEmailCopy.verification.autoEmailNote,
    { productName }
  )

  const fallbackFooterNote = formatTemplate(
    emails?.base?.footerNote,
    fallbackEmailCopy.base.footerNote,
    { productName }
  )

  await sendEmail({
    to: email,
    subject,
    react: VerificationEmail({
      confirmLink: buildAbsoluteUrl(verifyPath, baseUrlOverride),
      copy: {
        title,
        previewText,
        greeting,
        intro,
        expiryNotice,
        buttonText,
        footerNote,
        buttonHelpText,
        autoEmailNote,
        fallbackFooterNote,
      },
    }) as ReactElement,
  })
}
