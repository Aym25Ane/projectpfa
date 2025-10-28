import * as React from "react"

import { BaseEmailTemplate } from "./based-email-templte"

interface VerificationEmailCopy {
  title: string
  previewText: string
  greeting?: string
  intro: string
  expiryNotice: string
  buttonText: string
  footerNote: string
  buttonHelpText?: string
  autoEmailNote?: string
  fallbackFooterNote?: string
}

interface VerificationEmailProps {
  confirmLink: string
  copy: VerificationEmailCopy
}

export const VerificationEmail: React.FC<Readonly<VerificationEmailProps>> = ({
  confirmLink,
  copy,
}) => (
  <BaseEmailTemplate
    title={copy.title}
    previewText={copy.previewText}
    content={
      <div>
        {copy.greeting ? (
          <p style={{ margin: "0 0 12px 0" }}>{copy.greeting}</p>
        ) : null}
        <p style={{ margin: "0 0 12px 0" }}>{copy.intro}</p>
        <p style={{ margin: "0 0 12px 0", color: "#4b5563" }}>
          {copy.expiryNotice}
        </p>
      </div>
    }
    buttonText={copy.buttonText}
    buttonUrl={confirmLink}
    footerNote={copy.footerNote}
    buttonHelpText={copy.buttonHelpText}
    autoEmailNote={copy.autoEmailNote}
    fallbackFooterNote={copy.fallbackFooterNote}
  />
)
