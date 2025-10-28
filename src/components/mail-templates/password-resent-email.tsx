import * as React from "react"

import { BaseEmailTemplate } from "./based-email-templte"

interface PasswordResetEmailCopy {
  title: string
  previewText: string
  intro: string
  expiryNotice: string
  buttonText: string
  footerNote: string
  buttonHelpText?: string
  autoEmailNote?: string
  fallbackFooterNote?: string
}

interface PasswordResetEmailProps {
  resetLink: string
  copy: PasswordResetEmailCopy
}

export const PasswordResetEmail: React.FC<
  Readonly<PasswordResetEmailProps>
> = ({ resetLink, copy }) => (
  <BaseEmailTemplate
    title={copy.title}
    previewText={copy.previewText}
    content={
      <div>
        <p style={{ margin: "0 0 12px 0" }}>{copy.intro}</p>
        <p style={{ margin: "0 0 12px 0", color: "#4b5563" }}>
          {copy.expiryNotice}
        </p>
      </div>
    }
    buttonText={copy.buttonText}
    buttonUrl={resetLink}
    footerNote={copy.footerNote}
    buttonHelpText={copy.buttonHelpText}
    autoEmailNote={copy.autoEmailNote}
    fallbackFooterNote={copy.fallbackFooterNote}
  />
)
