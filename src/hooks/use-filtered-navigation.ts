"use client"

import { useMemo } from "react"

import type { NavigationPermissionMap } from "@/configs/navigation-permissions"
import type { NavigationType } from "@/types"

import { filterNavigationByPermissions } from "@/lib/navigation-filter"

import { usePermissions } from "@/contexts/permission-context"

/**
 * Hook to get navigation data filtered by user permissions.
 *
 * @param navigationData - Full navigation data
 * @param permissionMap - Map of href -> required permission(s)
 * @returns Filtered navigation data based on user permissions
 */
export function useFilteredNavigation(
  navigationData: NavigationType[],
  permissionMap: NavigationPermissionMap
): NavigationType[] {
  const { permissions } = usePermissions()

  return useMemo(() => {
    return filterNavigationByPermissions(
      navigationData,
      permissionMap,
      permissions
    )
  }, [navigationData, permissionMap, permissions])
}
