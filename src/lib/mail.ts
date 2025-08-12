import { Resend } from "resend"

import { PasswordResetEmail } from "@/components/mail-templates/password-resent-email"
import { TwoFactorTokenEmail } from "@/components/mail-templates/two-factor-email-token"
import { VerificationEmail } from "@/components/mail-templates/verification-email"

const resend = new Resend(process.env.RESEND_API_KEY)

const domain = process.env.NEXT_PUBLIC_APP_URL
export const sendTwoFactorTokenEmail = async (email: string, token: string) => {
  await resend.emails.send({
    from: "onboarding@resend.dev",
    to: email,
    subject: "2FA Code",
    react: TwoFactorTokenEmail({ token, loginUrl: `${domain}/auth/login` }) as any,
  })
}
export const sendPasswordResetEmail = async (email: string, token: string) => {
  const resetLink = `${domain}/auth/new-password?token=${token}`
  await resend.emails.send({
    from: "onboarding@resend.dev",
    to: email,
    subject: "Reset your password",
    react: PasswordResetEmail({ resetLink }) as any,
  })
}

export const sendVerificationEmail = async (email: string, token: string) => {
  const confirmLink = `${domain}/auth/new-verification?token=${token}`
  await resend.emails.send({
    from: "onboarding@resend.dev",
    to: email,
    subject: "Confirm your email",
    react: VerificationEmail({ confirmLink }) as any,
  })
}
