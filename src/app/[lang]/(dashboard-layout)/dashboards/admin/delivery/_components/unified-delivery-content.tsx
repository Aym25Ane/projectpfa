import type { InternalDeliveryStatus } from "@prisma/client"
import type { DeliveryCategory } from "../_lib/status-categories"

import {
  getDeliveryCompaniesForFilter,
  getWarehousesForFilter,
} from "../_lib/queries"
import { DELIVERY_CATEGORIES } from "../_lib/status-categories"
import {
  getDeliveryTypeCounts,
  getUnifiedDeliveries,
  getUnifiedDeliveryStats,
} from "../_lib/unified-queries"
import { UnifiedDeliveryTable } from "./unified-delivery-table"

interface UnifiedDeliveryContentProps {
  searchParams: {
    page?: string
    perPage?: string
    status?: string
    type?: string
    companyId?: string
    warehouseId?: string
    personnelId?: string
    search?: string
    dateFrom?: string
    dateTo?: string
    sortBy?: string
    sortOrder?: string
  }
  /**
   * Optional category filter - if provided, will filter by category statuses
   */
  category?: DeliveryCategory
  /**
   * Optional warehouse scope - for warehouse users
   */
  scopedWarehouseId?: number
}

export async function UnifiedDeliveryContent({
  searchParams,
  category,
  scopedWarehouseId,
}: UnifiedDeliveryContentProps) {
  const page = Number(searchParams.page) || 1
  const pageSize = Number(searchParams.perPage) || 20

  // Get category statuses if category is provided
  const categoryStatuses = category
    ? DELIVERY_CATEGORIES[category].statuses
    : undefined

  // Build status filter
  let statusFilter: InternalDeliveryStatus[] | undefined
  if (searchParams.status) {
    const requestedStatuses = searchParams.status.split(
      ","
    ) as InternalDeliveryStatus[]
    statusFilter = categoryStatuses
      ? requestedStatuses.filter((s) => categoryStatuses.includes(s))
      : requestedStatuses
  } else {
    statusFilter = categoryStatuses
  }

  // Parse other filters
  const typeFilter = searchParams.type as "INTERNAL" | "EXTERNAL" | undefined
  const companyId = searchParams.companyId
    ? Number(searchParams.companyId)
    : undefined
  // Use scoped warehouse ID if provided, otherwise use from search params
  const warehouseId =
    scopedWarehouseId ??
    (searchParams.warehouseId ? Number(searchParams.warehouseId) : undefined)
  const personnelId = searchParams.personnelId
  const search = searchParams.search
  const dateFrom = searchParams.dateFrom
    ? new Date(searchParams.dateFrom)
    : undefined
  const dateTo = searchParams.dateTo ? new Date(searchParams.dateTo) : undefined
  const sortBy = searchParams.sortBy ?? "createdAt"
  const sortOrder = (searchParams.sortOrder as "asc" | "desc") ?? "desc"

  // Run all queries in parallel
  const promises = Promise.all([
    getUnifiedDeliveries({
      page,
      pageSize,
      status: statusFilter,
      type: typeFilter,
      companyId,
      warehouseId,
      personnelId,
      search,
      dateFrom,
      dateTo,
      sortBy,
      sortOrder,
    }),
    getUnifiedDeliveryStats(warehouseId),
    getDeliveryTypeCounts(warehouseId),
    getDeliveryCompaniesForFilter(),
    getWarehousesForFilter(),
  ])

  return (
    <UnifiedDeliveryTable
      promises={promises}
      category={category}
      categoryStatuses={categoryStatuses}
    />
  )
}
