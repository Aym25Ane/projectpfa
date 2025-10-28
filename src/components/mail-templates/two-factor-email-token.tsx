import * as React from "react"

import { BaseEmailTemplate } from "./based-email-templte"

interface TwoFactorTokenEmailProps {
  token: string
  loginUrl: string
  expiresInMinutes: number
}

const productName =
  process.env.NEXT_PUBLIC_APP_NAME?.trim() || "Nour Hijab Affiliate"

export const TwoFactorTokenEmail: React.FC<
  Readonly<TwoFactorTokenEmailProps>
> = ({ token, loginUrl, expiresInMinutes }) => (
  <BaseEmailTemplate
    title="Your security code"
    previewText={`Use this code to finish signing in to ${productName}.`}
    content={
      <div>
        <p style={{ margin: "0 0 12px 0" }}>
          Enter the code below to finish signing in to {productName}. The code
          expires in {expiresInMinutes} minutes.
        </p>
        <p
          style={{
            margin: "0 0 12px 0",
            fontSize: "20px",
            fontWeight: 700,
            letterSpacing: "4px",
          }}
        >
          {token}
        </p>
      </div>
    }
    buttonText="Continue signing in"
    buttonUrl={loginUrl}
    footerNote="If you did not try to sign in, your password may be compromised. Reset it immediately from the sign-in page."
  />
)
