import type { Session } from "next-auth"

/**
 * Determines the appropriate dashboard URL based on user permissions
 * Priority: admin > seller > warehouse
 */
export function getUserDashboardUrl(session: Session | null): string | null {
  if (!session?.dashboards) return null

  const { admin, seller, warehouse } = session.dashboards

  // Priority order: admin first, then seller, then warehouse
  if (admin) return "/dashboards/admin/analytics"
  if (seller) return "/dashboards/seller"
  if (warehouse) return "/dashboards/warehouse"

  return null
}

/**
 * Gets all available dashboard URLs for a user
 */
export function getUserAvailableDashboards(session: Session | null): Array<{
  type: 'admin' | 'seller' | 'warehouse'
  url: string
  label: string
}> {
  if (!session?.dashboards) return []

  const dashboards = []
  const { admin, seller, warehouse } = session.dashboards

  if (admin) {
    dashboards.push({
      type: 'admin' as const,
      url: '/dashboards/admin/analytics',
      label: 'Admin Dashboard'
    })
  }

  if (seller) {
    dashboards.push({
      type: 'seller' as const,
      url: '/dashboards/seller', 
      label: 'Seller Dashboard'
    })
  }

  if (warehouse) {
    dashboards.push({
      type: 'warehouse' as const,
      url: '/dashboards/warehouse',
      label: 'Warehouse Dashboard'
    })
  }

  return dashboards
}
