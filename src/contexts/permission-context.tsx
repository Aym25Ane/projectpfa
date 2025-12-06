"use client"

import { createContext, useContext, useMemo } from "react"

import type { ReactNode } from "react"

/**
 * Permission context for client-side permission checking.
 * Permissions are loaded once on the server and passed down via context.
 */

interface PermissionContextType {
  permissions: Set<string>
  hasPermission: (permission: string | string[]) => boolean
  hasAnyPermission: (permissions: string[]) => boolean
  hasAllPermissions: (permissions: string[]) => boolean
}

// Export the context for direct access in components that need to check if context exists
export const PermissionContext = createContext<PermissionContextType | null>(
  null
)

interface PermissionProviderProps {
  children: ReactNode
  permissions: string[]
}

export function PermissionProvider({
  children,
  permissions,
}: PermissionProviderProps) {
  const value = useMemo(() => {
    const permSet = new Set(permissions)

    return {
      permissions: permSet,
      hasPermission: (permission: string | string[]) => {
        if (Array.isArray(permission)) {
          return permission.some((p) => permSet.has(p))
        }
        return permSet.has(permission)
      },
      hasAnyPermission: (perms: string[]) => perms.some((p) => permSet.has(p)),
      hasAllPermissions: (perms: string[]) =>
        perms.every((p) => permSet.has(p)),
    }
  }, [permissions])

  return (
    <PermissionContext.Provider value={value}>
      {children}
    </PermissionContext.Provider>
  )
}

/**
 * Hook to access the permission context.
 * Must be used within a PermissionProvider.
 */
export function usePermissions() {
  const context = useContext(PermissionContext)
  if (!context) {
    throw new Error("usePermissions must be used within a PermissionProvider")
  }
  return context
}

/**
 * Hook to check if user has a specific permission.
 * Returns a boolean indicating if the user has the permission.
 *
 * @param permission - Single permission or array of permissions (any of them)
 */
export function useHasPermission(permission: string | string[]): boolean {
  const { hasPermission } = usePermissions()
  return hasPermission(permission)
}
