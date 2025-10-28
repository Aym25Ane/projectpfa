const SIGN_IN_ERROR_CODE_VALUES = [
  "invalid_input",
  "invalid_credentials",
  "email_not_verified",
  "admin_not_verified",
] as const

export type SignInErrorCode = (typeof SIGN_IN_ERROR_CODE_VALUES)[number]

export const SIGN_IN_ERROR_MESSAGES: Record<SignInErrorCode, string> = {
  invalid_input: "Invalid email or password.",
  invalid_credentials: "Invalid email or password.",
  email_not_verified: "Please verify your email before signing in.",
  admin_not_verified:
    "Your account is pending admin approval. Please try again later.",
}

const AUTH_ERROR_LINK_PATTERN =
  /\s*Read more at https:\/\/errors\.authjs\.dev#[\w-]+\.?$/i

const isSignInErrorCode = (value: string): value is SignInErrorCode =>
  SIGN_IN_ERROR_CODE_VALUES.includes(value as SignInErrorCode)

const stripAuthErrorLink = (message?: string) =>
  message ? message.replace(AUTH_ERROR_LINK_PATTERN, "").trim() : ""

type SignInErrorOverrideKey = SignInErrorCode | "credentials" | "default"

type SignInErrorOverrides = Partial<Record<SignInErrorOverrideKey, string>>

export const mapAuthErrorToMessage = (
  code?: string,
  rawMessage?: string,
  overrides?: SignInErrorOverrides
) => {
  if (code && isSignInErrorCode(code)) {
    return overrides?.[code] ?? SIGN_IN_ERROR_MESSAGES[code]
  }

  if (code === "credentials") {
    return overrides?.credentials ?? SIGN_IN_ERROR_MESSAGES.invalid_credentials
  }

  const sanitized = stripAuthErrorLink(rawMessage)
  if (sanitized) {
    return sanitized
  }

  return overrides?.default ?? "Unable to sign in. Please try again."
}

export type { SignInErrorOverrides }
