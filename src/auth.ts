import { PrismaAdapter } from "@auth/prisma-adapter"
import NextAuth from "next-auth"
import bcrypt from "bcryptjs"

import { db } from "@/lib/prisma"
import { getUserPermissions } from "@/lib/rbac"

import Credentials from "next-auth/providers/credentials"

// Module augmentation to include custom fields
declare module "next-auth" {
  interface Session {
    user: {
      id: string
      email: string | null
      name: string
      avatar: string | null
      status: string
    }
    version?: number
  }

  interface User {
    id: string
    email: string | null
    name: string
    avatar: string | null
    status: string
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string
    email: string | null
    name: string
    avatar: string | null
    status: string
    version?: number
    twoFa?: boolean
    dashboards?: { admin?: boolean; seller?: boolean }
  }
}

const authConfig: any = {
  adapter: PrismaAdapter(db) as any,
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60,
  },
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        email: { type: "email" },
        password: { type: "password" },
      },
      async authorize(credentials) {
        if (!credentials) return null
        
        try {
          // Find user by email in the database
          const user = await db.user.findUnique({
            where: { email: credentials.email as string },
            include: {
              userRoles: {
                include: {
                  role: {
                    include: {
                      permissions: {
                        include: {
                          permission: true
                        }
                      }
                    }
                  }
                }
              }
            }
          })

          // Check if user exists
          if (!user) {
            throw new Error("Invalid email or password")
          }

          // Verify password
          const isPasswordValid = await bcrypt.compare(
            credentials.password as string, 
            user.password
          )
          if (!isPasswordValid) {
            throw new Error("Invalid email or password")
          }

          // Check if user is verified by admin (if your system requires it)
          if (!user.isVerifiedByAdmin) {
            throw new Error("Account not verified by admin. Please contact support.")
          }

          // Return user data for NextAuth
          return {
            id: user.id,
            name: `${user.firstName} ${user.lastName}`,
            email: user.email,
            avatar: user.image || "/images/avatars/male-01.svg",
            status: "ONLINE",
            firstName: user.firstName,
            lastName: user.lastName,
            phone: user.phone,
            isVerifiedByAdmin: user.isVerifiedByAdmin,
          }
        } catch (error: any) {
          console.error("Authentication error:", error.message)
          throw new Error(error.message || "Sign-in failed")
        }
      },
    }),
  ],
  pages: {
    signIn: "/sign-in",
  },
  callbacks: {
    async jwt({ token, user }: any) {
      if (user) {
        token.id = (user as any).id
        token.name = user.name
        token.avatar = (user as any).avatar
        token.email = user.email
        token.status = (user as any).status
        try {
          const u = await db.user.findUnique({
            where: { id: token.id },
            select: { sessionVersion: true },
          })
          token.version = u?.sessionVersion ?? 0
        } catch (e) {
          console.warn(
            "Auth jwt: failed to read sessionVersion, defaulting to 0",
            e
          )
          token.version = 0
        }
        // Compute coarse dashboard access claims for middleware
        try {
          const perms = await getUserPermissions(token.id)
          token.dashboards = {
            admin: perms.has("dashboard:admin:access"),
            seller: perms.has("dashboard:seller:access"),
          }
        } catch (e) {
          console.warn(
            "Auth jwt: failed to resolve permissions, defaulting dashboards to false",
            e
          )
          token.dashboards = { admin: false, seller: false }
        }
      } else if (token?.id) {
        try {
          const u = await db.user.findUnique({
            where: { id: token.id },
            select: { sessionVersion: true },
          })
          if (
            typeof u?.sessionVersion === "number" &&
            u.sessionVersion !== token.version
          ) {
            token.version = u.sessionVersion
          }
        } catch (e) {
          console.warn("Auth jwt: failed to sync sessionVersion", e)
        }
        // Refresh dashboard claims on subsequent requests
        try {
          const perms = await getUserPermissions(token.id)
          token.dashboards = {
            admin: perms.has("dashboard:admin:access"),
            seller: perms.has("dashboard:seller:access"),
          }
        } catch (e) {
          console.warn("Auth jwt: failed to resolve permissions (refresh)", e)
          token.dashboards = { admin: false, seller: false }
        }
      }
      return token
    },
    async session({ session, token }: any) {
      if (session.user) {
        session.user.id = token.id
        session.user.name = token.name as string
        session.user.avatar = (token.avatar as string) ?? null
        session.user.email = token.email
        session.version = token.version as number | undefined
      }
      return session
    },
    async redirect({ url, baseUrl }: { url: string; baseUrl: string }) {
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
}

export const {
  auth,
  signIn,
  signOut,
  handlers: { GET, POST },
} = NextAuth(authConfig)
