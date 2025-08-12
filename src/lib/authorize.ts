import { auth } from "@/auth"

import { hasPermission } from "@/lib/rbac"

export async function requireAuth() {
  const session = await auth()
  if (!session?.user?.id) {
    throw new Error("Unauthorized user")
  }
  return session
}

export async function requirePermission(permission: string) {
  const session = await requireAuth()
  const ok = await hasPermission(session.user.id, permission)
  if (!ok) {
    const err = new Error("Forbidden")
    ;(err as any).status = 403
    throw err
  }
  return session
}

// Optional: strict session version enforcement for sensitive operations
export async function requireFreshSession(expectedVersion?: number) {
  const session = await requireAuth()
  if (
    typeof expectedVersion === "number" &&
    typeof session.version === "number" &&
    session.version !== expectedVersion
  ) {
    const err = new Error("Session outdated")
    ;(err as any).status = 401
    throw err
  }
  return session
}
