import * as React from "react"

interface BaseEmailTemplateProps {
  title: string
  content: React.ReactNode
  buttonText?: string
  buttonUrl?: string
  previewText?: string
  footerNote?: string
  buttonHelpText?: string
  autoEmailNote?: string
  fallbackFooterNote?: string
}

const productName =
  process.env.NEXT_PUBLIC_APP_NAME?.trim() || "Nour Hijab Affiliate"

const defaultButtonHelpText =
  "If the button is not working, copy and paste this link into your browser:"
const defaultAutoEmailNote =
  "This email was sent automatically. Replies are not monitored."
const defaultFooterNote =
  "If you did not request this email, you can safely ignore it."

export const BaseEmailTemplate: React.FC<Readonly<BaseEmailTemplateProps>> = ({
  title,
  content,
  buttonText,
  buttonUrl,
  previewText,
  footerNote,
  buttonHelpText,
  autoEmailNote,
  fallbackFooterNote,
}) => (
  <div
    style={{
      margin: "0 auto",
      fontFamily: '"Helvetica Neue", Helvetica, Arial, sans-serif',
      lineHeight: 1.6,
      maxWidth: "600px",
      backgroundColor: "#f4f7fb",
      padding: "24px",
      color: "#111827",
    }}
  >
    {previewText ? (
      <span style={{ display: "none", visibility: "hidden" }}>
        {previewText}
      </span>
    ) : null}
    <table
      width="100%"
      cellPadding="0"
      cellSpacing="0"
      style={{ borderCollapse: "collapse" }}
    >
      <tbody>
        <tr>
          <td style={{ textAlign: "center", paddingBottom: "16px" }}>
            <span
              style={{
                fontSize: "12px",
                textTransform: "uppercase",
                letterSpacing: "1.2px",
                color: "#6366f1",
                fontWeight: 600,
              }}
            >
              {productName}
            </span>
          </td>
        </tr>
        <tr>
          <td>
            <table
              width="100%"
              cellPadding="0"
              cellSpacing="0"
              style={{
                borderCollapse: "collapse",
                backgroundColor: "#ffffff",
                borderRadius: "16px",
                boxShadow: "0 12px 24px rgba(15, 23, 42, 0.08)",
                overflow: "hidden",
              }}
            >
              <tbody>
                <tr>
                  <td style={{ padding: "32px 32px 8px 32px" }}>
                    <h1
                      style={{
                        margin: "0 0 12px 0",
                        fontSize: "24px",
                        fontWeight: 700,
                        color: "#0f172a",
                      }}
                    >
                      {title}
                    </h1>
                    <div style={{ fontSize: "15px", color: "#1f2937" }}>
                      {content}
                    </div>
                  </td>
                </tr>
                {buttonText && buttonUrl ? (
                  <tr>
                    <td style={{ padding: "8px 32px 24px 32px" }}>
                      <a
                        href={buttonUrl}
                        style={{
                          display: "inline-block",
                          backgroundColor: "#4f46e5",
                          color: "#ffffff",
                          padding: "12px 24px",
                          borderRadius: "9999px",
                          textDecoration: "none",
                          fontWeight: 600,
                          fontSize: "15px",
                        }}
                      >
                        {buttonText}
                      </a>
                    </td>
                  </tr>
                ) : null}
                {buttonUrl ? (
                  <tr>
                    <td style={{ padding: "0 32px 24px 32px" }}>
                      <p
                        style={{
                          fontSize: "13px",
                          color: "#6b7280",
                          margin: "12px 0 0 0",
                        }}
                      >
                        {buttonHelpText ?? defaultButtonHelpText}
                      </p>
                      <a
                        href={buttonUrl}
                        style={{
                          fontSize: "13px",
                          color: "#4f46e5",
                          wordBreak: "break-all",
                        }}
                      >
                        {buttonUrl}
                      </a>
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </td>
        </tr>
        <tr>
          <td style={{ paddingTop: "16px" }}>
            <p
              style={{
                margin: "0 0 8px 0",
                fontSize: "13px",
                color: "#6b7280",
                textAlign: "center",
              }}
            >
              {footerNote ?? fallbackFooterNote ?? defaultFooterNote}
            </p>
            <p
              style={{
                margin: 0,
                fontSize: "12px",
                color: "#94a3b8",
                textAlign: "center",
              }}
            >
              {autoEmailNote ?? defaultAutoEmailNote}
            </p>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
)
