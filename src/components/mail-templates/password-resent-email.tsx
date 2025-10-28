import * as React from "react"

import { BaseEmailTemplate } from "./based-email-templte"

interface PasswordResetEmailProps {
  resetLink: string
  expiresInMinutes: number
}

const productName =
  process.env.NEXT_PUBLIC_APP_NAME?.trim() || "Nour Hijab Affiliate"

export const PasswordResetEmail: React.FC<
  Readonly<PasswordResetEmailProps>
> = ({ resetLink, expiresInMinutes }) => (
  <BaseEmailTemplate
    title="Reset your password"
    previewText={`Use the link below to reset your ${productName} password.`}
    content={
      <div>
        <p style={{ margin: "0 0 12px 0" }}>
          We received a request to reset the password for your {productName}
          account. Use the button below to choose a new password.
        </p>
        <p style={{ margin: "0 0 12px 0", color: "#4b5563" }}>
          For security reasons this link is valid for {expiresInMinutes}{" "}
          minutes. If it expires, you can submit a new password reset request.
        </p>
      </div>
    }
    buttonText="Set new password"
    buttonUrl={resetLink}
    footerNote="If you didn't ask to reset your password, you can ignore this email."
  />
)
