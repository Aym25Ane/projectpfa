"use client"

import type { ReactNode } from "react"

import { usePermissions } from "@/contexts/permission-context"

interface PermissionGateProps {
  /**
   * Required permission(s) to render the children.
   * If an array is provided, user needs ANY of the permissions (OR logic).
   */
  permission: string | string[]
  /**
   * Content to render if user has the required permission(s).
   */
  children: ReactNode
  /**
   * Optional content to render if user lacks the required permission(s).
   */
  fallback?: ReactNode
  /**
   * If true, require ALL permissions instead of ANY (AND logic).
   * Only applicable when permission is an array.
   */
  requireAll?: boolean
}

/**
 * Client-side permission gate component.
 * Conditionally renders children based on user permissions.
 *
 * Note: This is for UI convenience only. Always enforce permissions on the server.
 *
 * @example
 * // Single permission
 * <PermissionGate permission="products:create">
 *   <CreateProductButton />
 * </PermissionGate>
 *
 * @example
 * // Any of multiple permissions
 * <PermissionGate permission={["products:update", "products:manage"]}>
 *   <EditProductButton />
 * </PermissionGate>
 *
 * @example
 * // All permissions required
 * <PermissionGate permission={["products:view", "products:update"]} requireAll>
 *   <ProductEditor />
 * </PermissionGate>
 *
 * @example
 * // With fallback
 * <PermissionGate permission="admin:access" fallback={<AccessDenied />}>
 *   <AdminPanel />
 * </PermissionGate>
 */
export function PermissionGate({
  permission,
  children,
  fallback = null,
  requireAll = false,
}: PermissionGateProps) {
  const { hasPermission, hasAllPermissions, hasAnyPermission } =
    usePermissions()

  let hasAccess: boolean

  if (Array.isArray(permission)) {
    hasAccess = requireAll
      ? hasAllPermissions(permission)
      : hasAnyPermission(permission)
  } else {
    hasAccess = hasPermission(permission)
  }

  return hasAccess ? <>{children}</> : <>{fallback}</>
}

/**
 * Server-safe permission check component using passed permissions array.
 * Use this when you need to check permissions without the context provider.
 */
interface ServerPermissionGateProps {
  /**
   * Array of user permissions (from server).
   */
  userPermissions: string[]
  /**
   * Required permission(s) to render the children.
   */
  permission: string | string[]
  /**
   * Content to render if user has the required permission(s).
   */
  children: ReactNode
  /**
   * Optional content to render if user lacks the required permission(s).
   */
  fallback?: ReactNode
  /**
   * If true, require ALL permissions instead of ANY (AND logic).
   */
  requireAll?: boolean
}

/**
 * Server-compatible permission gate that doesn't require context.
 * Useful in server components where you already have permissions loaded.
 */
export function ServerPermissionGate({
  userPermissions,
  permission,
  children,
  fallback = null,
  requireAll = false,
}: ServerPermissionGateProps) {
  const permSet = new Set(userPermissions)

  let hasAccess: boolean

  if (Array.isArray(permission)) {
    hasAccess = requireAll
      ? permission.every((p) => permSet.has(p))
      : permission.some((p) => permSet.has(p))
  } else {
    hasAccess = permSet.has(permission)
  }

  return hasAccess ? <>{children}</> : <>{fallback}</>
}
