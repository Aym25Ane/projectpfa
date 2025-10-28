import * as React from "react"

import { BaseEmailTemplate } from "./based-email-templte"

interface VerificationEmailProps {
  confirmLink: string
  expiresInMinutes: number
  displayName?: string
}

const productName =
  process.env.NEXT_PUBLIC_APP_NAME?.trim() || "Nour Hijab Affiliate"

export const VerificationEmail: React.FC<Readonly<VerificationEmailProps>> = ({
  confirmLink,
  expiresInMinutes,
  displayName,
}) => (
  <BaseEmailTemplate
    title="Verify your email address"
    previewText={`Finish setting up your ${productName} account.`}
    content={
      <div>
        <p style={{ margin: "0 0 12px 0" }}>
          {displayName ? `Hi ${displayName},` : "Hi there,"}
        </p>
        <p style={{ margin: "0 0 12px 0" }}>
          Thanks for creating an account with {productName}. Confirm your email
          to access the dashboards and get notified when an admin approves your
          profile.
        </p>
        <p style={{ margin: "0 0 12px 0", color: "#4b5563" }}>
          This link expires in {expiresInMinutes} minutes. If it expires, you
          can request a new verification email from the sign-in screen.
        </p>
      </div>
    }
    buttonText="Confirm email"
    buttonUrl={confirmLink}
    footerNote="If you did not create an account, you can safely ignore this message."
  />
)
