import type { NavigationPermissionMap } from "@/configs/navigation-permissions"
import type {
  NavigationNestedItem,
  NavigationNestedItemWithHrefType,
  NavigationNestedItemWithItemsType,
  NavigationRootItem,
  NavigationRootItemWithItemsType,
  NavigationType,
} from "@/types"

/**
 * Checks if a user has the required permission(s) for a navigation item.
 *
 * @param requiredPermission - Single permission or array of permissions (user needs ANY of them)
 * @param userPermissions - Set of permissions the user has
 * @returns true if user has the required permission(s)
 */
function checkPermission(
  requiredPermission: string | string[] | undefined,
  userPermissions: Set<string>
): boolean {
  // No permission required - accessible to all
  if (!requiredPermission) return true

  // Check if user has any of the required permissions
  if (Array.isArray(requiredPermission)) {
    return requiredPermission.some((p) => userPermissions.has(p))
  }

  return userPermissions.has(requiredPermission)
}

/**
 * Filters nested navigation items based on user permissions.
 */
function filterNestedItems(
  items: (
    | NavigationNestedItemWithHrefType
    | NavigationNestedItemWithItemsType
  )[],
  permissionMap: NavigationPermissionMap,
  userPermissions: Set<string>
): NavigationNestedItem[] {
  return items
    .map((item) => {
      if ("href" in item && item.href) {
        // Item with href - check permission
        const requiredPermission = permissionMap[item.href]
        if (!checkPermission(requiredPermission, userPermissions)) {
          return null
        }
        return item
      }

      if ("items" in item && item.items) {
        // Item with nested items - recursively filter
        const filteredItems = filterNestedItems(
          item.items,
          permissionMap,
          userPermissions
        )

        // If no children are visible, hide the parent
        if (filteredItems.length === 0) {
          return null
        }

        return {
          ...item,
          items: filteredItems,
        } as NavigationNestedItemWithItemsType
      }

      return item
    })
    .filter((item): item is NavigationNestedItem => item !== null)
}

/**
 * Filters root navigation items based on user permissions.
 */
function filterRootItems(
  items: NavigationRootItem[],
  permissionMap: NavigationPermissionMap,
  userPermissions: Set<string>
): NavigationRootItem[] {
  return items
    .map((item) => {
      if ("href" in item && item.href) {
        // Item with href - check permission
        const requiredPermission = permissionMap[item.href]
        if (!checkPermission(requiredPermission, userPermissions)) {
          return null
        }
        return item
      }

      if ("items" in item && item.items) {
        // Item with nested items - recursively filter
        const filteredItems = filterNestedItems(
          item.items as (
            | NavigationNestedItemWithHrefType
            | NavigationNestedItemWithItemsType
          )[],
          permissionMap,
          userPermissions
        )

        // If no children are visible, hide the parent
        if (filteredItems.length === 0) {
          return null
        }

        return {
          ...item,
          items: filteredItems,
        } as NavigationRootItemWithItemsType
      }

      return item
    })
    .filter((item): item is NavigationRootItem => item !== null)
}

/**
 * Filters navigation data based on user permissions.
 *
 * - Removes items that require permissions the user doesn't have
 * - Removes parent items if all their children are hidden
 * - Removes navigation groups if all their items are hidden
 *
 * @param navigationData - The full navigation data
 * @param permissionMap - Map of href -> required permission(s)
 * @param userPermissions - Set of permissions the user has
 * @returns Filtered navigation data
 */
export function filterNavigationByPermissions(
  navigationData: NavigationType[],
  permissionMap: NavigationPermissionMap,
  userPermissions: Set<string>
): NavigationType[] {
  return navigationData
    .map((group) => {
      const filteredItems = filterRootItems(
        group.items,
        permissionMap,
        userPermissions
      )

      // If no items are visible in the group, hide the entire group
      if (filteredItems.length === 0) {
        return null
      }

      return {
        ...group,
        items: filteredItems,
      }
    })
    .filter((group): group is NavigationType => group !== null)
}

/**
 * Get all required permissions from a permission map.
 * Useful for debugging or displaying what permissions exist.
 */
export function getAllRequiredPermissions(
  permissionMap: NavigationPermissionMap
): string[] {
  const permissions = new Set<string>()

  for (const value of Object.values(permissionMap)) {
    if (Array.isArray(value)) {
      value.forEach((p) => permissions.add(p))
    } else if (value) {
      permissions.add(value)
    }
  }

  return Array.from(permissions).sort()
}
