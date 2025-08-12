import { PrismaAdapter } from "@auth/prisma-adapter"

import { db } from "@/lib/prisma"

import CredentialsProvider from "next-auth/providers/credentials"

// Note: Type augmentations for next-auth live in src/auth.ts to avoid duplication.

// Configuration for NextAuth with custom adapters and providers
// NextAuth.js documentation: https://next-auth.js.org/getting-started/introduction
export const authOptions: any = {
  // Use Prisma adapter for database interaction
  // More info: https://next-auth.js.org/getting-started/adapter
  adapter: PrismaAdapter(db) as any,
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { type: "email" },
        password: { type: "password" },
      },
      // Custom authorize function to validate user credentials
      async authorize(credentials) {
        if (!credentials) return null

        try {
          // Authenticate the user by sending credentials to an external API
          // Refer to the NextAuth.js documentation for handling custom sign-in flows:
          // https://next-auth.js.org/providers/credentials
          const res = await fetch(`${process.env.API_URL}/auth/sign-in`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              email: credentials.email,
              password: credentials.password,
            }),
          })

          const payload = await res.json()

          // Throw error if the response status indicates a failure
          if (res.status >= 400) {
            throw new Error(payload?.message ?? "An unknown error occurred.")
          }

          return payload // Return user data on successful authentication
        } catch (e: unknown) {
          // Handle errors and provide appropriate error message
          throw new Error(
            e instanceof Error ? e.message : "An unknown error occurred."
          )
        }
      },
    }),
  ],
  pages: {
    signIn: "/sign-in", // Custom sign-in page
  },
  session: {
    strategy: "jwt", // Use JWT strategy for sessions
    maxAge: 30 * 24 * 60 * 60, // Set session expiration to 30 days
    // More info on session strategies: https://next-auth.js.org/getting-started/options#session
  },
  callbacks: {
    // Callback to add custom user properties to JWT
    // Learn more: https://next-auth.js.org/configuration/callbacks#jwt-callback
    async jwt({ token, user }: { token: any; user?: any }) {
      if (user) {
        token.id = user.id
        token.name = user.name
        token.avatar = user.avatar
        token.email = user.email
        token.status = user.status
        // initialize session version from DB
        const u = await db.user.findUnique({
          where: { id: token.id as string },
          select: { sessionVersion: true },
        })
        token.version = u?.sessionVersion ?? 0
      } else if (token?.id) {
        // keep token.version in sync when it changes server-side
        const u = await db.user.findUnique({
          where: { id: token.id as string },
          select: { sessionVersion: true },
        })
        if (
          typeof u?.sessionVersion === "number" &&
          u.sessionVersion !== token.version
        ) {
          token.version = u.sessionVersion
        }
      }

      return token
    },
    // Callback to include JWT properties in the session object
    // Learn more: https://next-auth.js.org/configuration/callbacks#session-callback
    async session({ session, token }: { session: any; token: any }) {
      if (session.user) {
        session.user.id = token.id
        session.user.name = token.name
        session.user.avatar = token.avatar
        session.user.email = token.email
        // expose status on the session user object
        session.user.status = (token.status as string | null) ?? null
      }

      return session
    },
    // Handle redirects to ensure proper locale handling
    async redirect({ url, baseUrl }: { url: string; baseUrl: string }) {
      // If it's a relative URL, return as is
      if (url.startsWith("/")) return `${baseUrl}${url}`
      // If it's the same origin, return as is
      if (new URL(url).origin === baseUrl) return url
      // Default to base URL if external
      return baseUrl
    },
  },
}
