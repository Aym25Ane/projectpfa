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
    dashboards?: { admin?: boolean; seller?: boolean; warehouse?: boolean }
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
    dashboards?: { admin?: boolean; seller?: boolean; warehouse?: boolean }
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
        console.log(`[AUTH] Authorize called with credentials for: ${credentials?.email}`)
        
        if (!credentials?.email || !credentials?.password) {
          console.log(`[AUTH] Missing credentials`)
          return null
        }

        try {
          // Find user by email
          const user = await db.user.findUnique({
            where: { 
              email: credentials.email as string 
            }
            // Don't include roles for now, we'll handle permissions separately
          })

          console.log(`[AUTH] User found: ${!!user}`)

          if (!user) {
            console.log(`[AUTH] No user found with email: ${credentials.email}`)
            return null
          }

          // Verify password
          const isValidPassword = await bcrypt.compare(
            credentials.password as string,
            user.password
          )

          console.log(`[AUTH] Password valid: ${isValidPassword}`)

          if (!isValidPassword) {
            console.log(`[AUTH] Invalid password for user: ${credentials.email}`)
            return null
          }

          console.log(`[AUTH] Authentication successful for user: ${user.email}`)

          // Return user object that will be passed to JWT callback
          return {
            id: user.id,
            email: user.email,
            name: user.firstName + " " + user.lastName,
            avatar: user.image || "/images/avatars/male-01.svg", // Use image field or default
            status: "ONLINE", // Default status since it's not in the schema
          }
        } catch (error) {
          console.error(`[AUTH] Error during authentication:`, error)
          return null
        }
      },
    }),
  ],
  pages: {
    signIn: "/sign-in",
  },
  callbacks: {
    async jwt({ token, user }: any) {
      console.log(`[JWT] JWT callback called. User exists: ${!!user}, Token ID: ${token?.id}`)
      
      if (user) {
        console.log(`[JWT] Setting initial token for user: ${user.email}`)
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
          console.log(`[JWT] Set session version: ${token.version}`)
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
            warehouse: perms.has("dashboard:warehouse:access"),
          }
          console.log(`[JWT] Dashboard permissions set:`, token.dashboards)
        } catch (e) {
          console.warn(
            "Auth jwt: failed to resolve permissions, defaulting dashboards to false",
            e
          )
          token.dashboards = { admin: false, seller: false, warehouse: false }
        }
      } else if (token?.id) {
        console.log(`[JWT] Refreshing existing token for user ID: ${token.id}`)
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
            console.log(`[JWT] Updated session version: ${token.version}`)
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
            warehouse: perms.has("dashboard:warehouse:access"),
          }
          console.log(`[JWT] Refreshed dashboard permissions:`, token.dashboards)
        } catch (e) {
          console.warn("Auth jwt: failed to resolve permissions (refresh)", e)
          token.dashboards = { admin: false, seller: false, warehouse: false }
        }
      }
      return token
    },
    async session({ session, token }: any) {
      console.log(`[SESSION] Session callback called for token ID: ${token?.id}`)
      
      if (session.user) {
        session.user.id = token.id
        session.user.name = token.name as string
        session.user.avatar = (token.avatar as string) ?? null
        session.user.email = token.email
        session.version = token.version as number | undefined
        session.dashboards = token.dashboards
        
        console.log(`[SESSION] Session set for user:`, {
          id: session.user.id,
          email: session.user.email,
          name: session.user.name,
          dashboards: session.dashboards
        })
      }
      return session
    },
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
}

export const {
  auth,
  signIn,
  signOut,
  handlers: { GET, POST },
} = NextAuth(authConfig)
