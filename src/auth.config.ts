import type { NextAuthConfig } from "next-auth"

import Credentials from "next-auth/providers/credentials"

function toAbsoluteOrigin(value: string | null | undefined): string | null {
  if (!value) {
    return null
  }

  const trimmed = value.trim()
  if (!trimmed) {
    return null
  }

  const prepared = trimmed.includes("://") ? trimmed : `https://${trimmed}`

  try {
    const parsed = new URL(prepared)
    return `${parsed.protocol}//${parsed.host}`
  } catch {
    return null
  }
}

function resolveAuthBaseUrl(baseUrl: string): string {
  const previewRuntimeUrl =
    toAbsoluteOrigin(process.env.NEXT_PUBLIC_VERCEL_URL) ||
    toAbsoluteOrigin(process.env.VERCEL_BRANCH_URL) ||
    toAbsoluteOrigin(process.env.VERCEL_URL)

  const isPreviewRuntime =
    process.env.VERCEL_ENV === "preview" ||
    process.env.VERCEL_TARGET_ENV === "preview"

  if (isPreviewRuntime && previewRuntimeUrl) {
    return previewRuntimeUrl
  }

  return toAbsoluteOrigin(baseUrl) || baseUrl
}

// Base configuration without database adapter for edge runtime
const authConfig = {
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        email: { type: "email" },
        password: { type: "password" },
      },
      async authorize() {
        // This authorize function won't be used in middleware
        // The actual implementation is in auth.ts
        return null
      },
    }),
  ],
  pages: {
    signIn: "/sign-in",
  },
  callbacks: {
    async redirect({ url, baseUrl }: { url: string; baseUrl: string }) {
      const resolvedBaseUrl = resolveAuthBaseUrl(baseUrl)

      console.log(
        `[AUTH] Redirect callback called with url: ${url}, baseUrl: ${baseUrl}, resolvedBaseUrl: ${resolvedBaseUrl}`
      )

      // If the URL is a relative path, prepend baseUrl
      if (url.startsWith("/")) {
        // Check if it already has a locale prefix
        const localePattern = /^\/[a-z]{2}(\/|$)/
        if (!localePattern.test(url)) {
          // Add default locale if missing
          return `${resolvedBaseUrl}/en${url}`
        }
        return `${resolvedBaseUrl}${url}`
      }

      // If it's an absolute URL from the same origin, return as is
      if (url.startsWith(resolvedBaseUrl)) return url

      // For external URLs, return the base URL with default locale
      return `${resolvedBaseUrl}/en`
    },
  },
  // Ensure v5-compatible secret resolution
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
  // Add trustHost for production
  trustHost: true,
} satisfies NextAuthConfig

export default authConfig
