import { PrismaAdapter } from "@auth/prisma-adapter"
import bcrypt from "bcryptjs"
import NextAuth, { CredentialsSignin } from "next-auth"

import type { SignInErrorCode } from "@/constants/auth-errors"

import { SignInSchema } from "@/schemas/sign-in-schema"

import { SIGN_IN_ERROR_MESSAGES } from "@/constants/auth-errors"
import { db } from "@/lib/prisma"
import { getUserPermissions } from "@/lib/rbac"

import Credentials from "next-auth/providers/credentials"
import baseAuthConfig from "@/auth.config"

class StructuredCredentialsError extends CredentialsSignin {
  constructor(code: SignInErrorCode, message?: string) {
    super(message ?? SIGN_IN_ERROR_MESSAGES[code])
    this.code = code
  }
}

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
    dashboards?: {
      admin?: boolean
      seller?: boolean
      warehouse?: boolean
      delivery?: boolean
    }
    impersonatedBy?: { id: string; email: string }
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
    dashboards?: {
      admin?: boolean
      seller?: boolean
      warehouse?: boolean
      delivery?: boolean
    }
    impersonatedBy?: { id: string; email: string }
  }
}

const authConfig: any = {
  ...baseAuthConfig,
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
        console.log(
          `[AUTH] Authorize called with credentials for: ${credentials?.email}`
        )

        const parsedCredentials = SignInSchema.safeParse({
          email: credentials?.email,
          password: credentials?.password,
        })

        if (!parsedCredentials.success) {
          console.log(`[AUTH] Invalid credential payload received`)
          throw new StructuredCredentialsError("invalid_input")
        }

        const { email, password } = parsedCredentials.data

        try {
          // Find user by email
          const user = await db.user.findUnique({
            where: { email },
            // Don't include roles for now, we'll handle permissions separately
          })

          console.log(`[AUTH] User found: ${!!user}`)

          if (!user) {
            console.log(`[AUTH] No user found with email: ${email}`)
            throw new StructuredCredentialsError("invalid_credentials")
          }

          // Verify password
          const isValidPassword = await bcrypt.compare(password, user.password)

          console.log(`[AUTH] Password valid: ${isValidPassword}`)

          if (!isValidPassword) {
            console.log(`[AUTH] Invalid password for user: ${email}`)
            throw new StructuredCredentialsError("invalid_credentials")
          }

          // Team member accounts bypass email verification and admin approval
          const isTeamMember = user.isTeamMemberAccount === true

          if (!isTeamMember) {
            // Regular users need email verification
            if (!user.emailVerified) {
              console.log(`[AUTH] Email not verified for user: ${email}`)
              throw new StructuredCredentialsError("email_not_verified")
            }

            // Regular users need admin approval
            if (!user.isVerifiedByAdmin) {
              console.log(`[AUTH] Admin approval pending for user: ${email}`)
              throw new StructuredCredentialsError("admin_not_verified")
            }
          } else {
            // Team member - verify their membership is still active
            const membership = await db.sellerTeamMember.findUnique({
              where: { userId: user.id },
              select: { status: true },
            })

            if (!membership || membership.status !== "ACTIVE") {
              console.log(`[AUTH] Team member account is not active: ${email}`)
              throw new StructuredCredentialsError("invalid_credentials")
            }

            console.log(
              `[AUTH] Team member authentication - bypassing verification checks`
            )
          }

          console.log(
            `[AUTH] Authentication successful for user: ${user.email}`
          )

          // Return user object that will be passed to JWT callback
          return {
            id: user.id,
            email: user.email,
            name: user.firstName + " " + user.lastName,
            avatar: user.image || "/images/avatars/male-01.svg", // Use image field or default
            status: "ONLINE", // Default status since it's not in the schema
          }
        } catch (error) {
          if (error instanceof StructuredCredentialsError) {
            console.log(
              `[AUTH] Structured credential error raised: ${error.code}`
            )
            throw error
          }

          console.error(`[AUTH] Unexpected error during authentication:`, error)
          throw new StructuredCredentialsError("invalid_credentials")
        }
      },
    }),
    // Impersonation provider - allows admin to sign in as another user
    Credentials({
      id: "impersonation",
      name: "Impersonation",
      credentials: {
        userId: { type: "text" },
        impersonatedById: { type: "text" },
        impersonatedByEmail: { type: "text" },
      },
      async authorize(credentials) {
        console.log(
          `[AUTH] Impersonation authorize called for user: ${credentials?.userId}`
        )

        if (!credentials?.userId || !credentials?.impersonatedById) {
          console.log(`[AUTH] Missing impersonation credentials`)
          return null
        }

        try {
          // Find the target user to impersonate
          const user = await db.user.findUnique({
            where: { id: credentials.userId as string },
          })

          if (!user) {
            console.log(
              `[AUTH] Impersonation target user not found: ${credentials.userId}`
            )
            return null
          }

          console.log(
            `[AUTH] Impersonation successful - Admin ${credentials.impersonatedByEmail} now acting as ${user.email}`
          )

          // Return user object - the JWT callback will handle storing impersonation info
          return {
            id: user.id,
            email: user.email,
            name: `${user.firstName} ${user.lastName}`,
            avatar: user.image || "/images/avatars/male-01.svg",
            status: "ONLINE",
            // Custom field to track impersonation
            impersonatedBy: {
              id: credentials.impersonatedById as string,
              email: credentials.impersonatedByEmail as string,
            },
          } as any
        } catch (error) {
          console.error(`[AUTH] Error during impersonation:`, error)
          return null
        }
      },
    }),
    // Warehouse manager switch - allows switching between managers of the same warehouse
    Credentials({
      id: "warehouse-manager-switch",
      name: "Warehouse Manager Switch",
      credentials: {
        targetUserId: { type: "text" },
        password: { type: "password" },
        currentUserId: { type: "text" },
      },
      async authorize(credentials) {
        console.log(
          `[AUTH] Warehouse manager switch called for target: ${credentials?.targetUserId}`
        )

        if (
          !credentials?.targetUserId ||
          !credentials?.password ||
          !credentials?.currentUserId
        ) {
          console.log(`[AUTH] Missing warehouse switch credentials`)
          return null
        }

        try {
          // Verify the current user manages a warehouse
          const currentUser = await db.user.findUnique({
            where: { id: credentials.currentUserId as string },
            select: { managedWarehouseId: true },
          })

          if (!currentUser?.managedWarehouseId) {
            console.log(
              `[AUTH] Current user is not a warehouse manager`
            )
            return null
          }

          // Find the target user and verify they manage the same warehouse
          const targetUser = await db.user.findUnique({
            where: { id: credentials.targetUserId as string },
          })

          if (!targetUser) {
            console.log(
              `[AUTH] Target user not found: ${credentials.targetUserId}`
            )
            return null
          }

          if (
            targetUser.managedWarehouseId !== currentUser.managedWarehouseId
          ) {
            console.log(
              `[AUTH] Target user does not manage the same warehouse`
            )
            return null
          }

          // Verify target user's password
          const isValidPassword = await bcrypt.compare(
            credentials.password as string,
            targetUser.password
          )

          if (!isValidPassword) {
            console.log(
              `[AUTH] Invalid password for warehouse manager switch`
            )
            return null
          }

          console.log(
            `[AUTH] Warehouse manager switch successful - switching to ${targetUser.email}`
          )

          return {
            id: targetUser.id,
            email: targetUser.email,
            name: `${targetUser.firstName} ${targetUser.lastName}`,
            avatar: targetUser.image || "/images/avatars/male-01.svg",
            status: "ONLINE",
          }
        } catch (error) {
          console.error(
            `[AUTH] Error during warehouse manager switch:`,
            error
          )
          return null
        }
      },
    }),
    // Return provider - allows restoring admin session after impersonation
    Credentials({
      id: "return-to-admin",
      name: "Return to Admin",
      credentials: {
        adminId: { type: "text" },
      },
      async authorize(credentials) {
        console.log(
          `[AUTH] Return to admin called for: ${credentials?.adminId}`
        )

        if (!credentials?.adminId) {
          console.log(`[AUTH] Missing admin ID for return`)
          return null
        }

        try {
          // Find the admin user
          const admin = await db.user.findUnique({
            where: { id: credentials.adminId as string },
          })

          if (!admin) {
            console.log(`[AUTH] Admin not found: ${credentials.adminId}`)
            return null
          }

          console.log(`[AUTH] Returning to admin session: ${admin.email}`)

          // Return admin user object (no impersonatedBy - this is a normal session)
          return {
            id: admin.id,
            email: admin.email,
            name: `${admin.firstName} ${admin.lastName}`,
            avatar: admin.image || "/images/avatars/male-01.svg",
            status: "ONLINE",
          }
        } catch (error) {
          console.error(`[AUTH] Error during return to admin:`, error)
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
      console.log(
        `[JWT] JWT callback called. User exists: ${!!user}, Token ID: ${token?.id}`
      )

      if (user) {
        console.log(`[JWT] Setting initial token for user: ${user.email}`)
        token.id = (user as any).id
        token.name = user.name
        token.avatar = (user as any).avatar
        token.email = user.email
        token.status = (user as any).status

        // Store impersonation info if this is an impersonation login
        if ((user as any).impersonatedBy) {
          token.impersonatedBy = (user as any).impersonatedBy
          console.log(
            `[JWT] Impersonation mode - Admin ${token.impersonatedBy.email} acting as ${user.email}`
          )
        }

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
            delivery: perms.has("dashboard:delivery:access"),
          }
          console.log(`[JWT] Dashboard permissions set:`, token.dashboards)
        } catch (e) {
          console.warn(
            "Auth jwt: failed to resolve permissions, defaulting dashboards to false",
            e
          )
          token.dashboards = {
            admin: false,
            seller: false,
            warehouse: false,
            delivery: false,
          }
        }
      } else if (token?.id) {
        console.log(`[JWT] Refreshing existing token for user ID: ${token.id}`)
        try {
          const u = await db.user.findUnique({
            where: { id: token.id },
            select: {
              sessionVersion: true,
              firstName: true,
              lastName: true,
              image: true,
              email: true,
            },
          })
          if (u) {
            const computedName = [u.firstName, u.lastName]
              .filter(Boolean)
              .join(" ")
              .trim()

            if (computedName) token.name = computedName
            token.avatar = u.image ?? "/images/avatars/male-01.svg"
            token.email = u.email

            if (
              typeof u.sessionVersion === "number" &&
              u.sessionVersion !== token.version
            ) {
              token.version = u.sessionVersion
              console.log(`[JWT] Updated session version: ${token.version}`)
            }
          }
        } catch (e) {
          console.warn("Auth jwt: failed to sync session state", e)
        }
        // Refresh dashboard claims on subsequent requests
        try {
          const perms = await getUserPermissions(token.id)
          token.dashboards = {
            admin: perms.has("dashboard:admin:access"),
            seller: perms.has("dashboard:seller:access"),
            warehouse: perms.has("dashboard:warehouse:access"),
            delivery: perms.has("dashboard:delivery:access"),
          }
          console.log(
            `[JWT] Refreshed dashboard permissions:`,
            token.dashboards
          )
        } catch (e) {
          console.warn("Auth jwt: failed to resolve permissions (refresh)", e)
          token.dashboards = {
            admin: false,
            seller: false,
            warehouse: false,
            delivery: false,
          }
        }
      }
      return token
    },
    async session({ session, token }: any) {
      console.log(
        `[SESSION] Session callback called for token ID: ${token?.id}`
      )

      if (session.user) {
        session.user.id = token.id
        session.user.name = token.name as string
        session.user.avatar = (token.avatar as string) ?? null
        session.user.email = token.email
        session.version = token.version as number | undefined
        session.dashboards = token.dashboards

        // Include impersonation info in session if present
        if (token.impersonatedBy) {
          session.impersonatedBy = token.impersonatedBy
        }

        console.log(`[SESSION] Session set for user:`, {
          id: session.user.id,
          email: session.user.email,
          name: session.user.name,
          dashboards: session.dashboards,
          impersonatedBy: session.impersonatedBy || null,
        })
      }
      return session
    },
  },
}

export const {
  auth,
  signIn,
  signOut,
  handlers: { GET, POST },
} = NextAuth(authConfig)
