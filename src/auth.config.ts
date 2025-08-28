import type { NextAuthConfig } from "next-auth"
import Credentials from "next-auth/providers/credentials"

// Base configuration without database adapter for edge runtime
const authConfig = {
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        email: { type: "email" },
        password: { type: "password" },
      },
      async authorize(credentials) {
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
      console.log(`[AUTH] Redirect callback called with url: ${url}, baseUrl: ${baseUrl}`)
      
      // If the URL is a relative path, prepend baseUrl
      if (url.startsWith("/")) {
        // Check if it already has a locale prefix
        const localePattern = /^\/[a-z]{2}(\/|$)/
        if (!localePattern.test(url)) {
          // Add default locale if missing
          return `${baseUrl}/en${url}`
        }
        return `${baseUrl}${url}`
      }
      
      // If it's an absolute URL from the same origin, return as is
      if (url.startsWith(baseUrl)) return url
      
      // For external URLs, return the base URL with default locale
      return `${baseUrl}/en`
    },
  },
  // Ensure v5-compatible secret resolution
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
  // Add trustHost for production
  trustHost: true,
} satisfies NextAuthConfig

export default authConfig
