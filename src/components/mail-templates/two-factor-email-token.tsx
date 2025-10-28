import * as React from "react"

import { BaseEmailTemplate } from "./based-email-templte"

interface TwoFactorEmailCopy {
  title: string
  previewText: string
  intro: string
  buttonText: string
  footerNote: string
  buttonHelpText?: string
  autoEmailNote?: string
  fallbackFooterNote?: string
}

interface TwoFactorTokenEmailProps {
  token: string
  loginUrl: string
  copy: TwoFactorEmailCopy
}

export const TwoFactorTokenEmail: React.FC<
  Readonly<TwoFactorTokenEmailProps>
> = ({ token, loginUrl, copy }) => (
  <BaseEmailTemplate
    title={copy.title}
    previewText={copy.previewText}
    content={
      <div>
        <p style={{ margin: "0 0 12px 0" }}>{copy.intro}</p>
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
    buttonText={copy.buttonText}
    buttonUrl={loginUrl}
    footerNote={copy.footerNote}
    buttonHelpText={copy.buttonHelpText}
    autoEmailNote={copy.autoEmailNote}
    fallbackFooterNote={copy.fallbackFooterNote}
  />
)
