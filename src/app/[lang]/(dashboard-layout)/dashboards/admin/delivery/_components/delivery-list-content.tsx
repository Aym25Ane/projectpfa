import type { InternalDeliveryStatus } from "@prisma/client"
import type { DeliveryCategory } from "../_lib/status-categories"

import {
  getDeliveryCompaniesForFilter,
  getDeliveryOrders,
  getDeliveryStats,
  getWarehousesForFilter,
} from "../_lib/queries"
import { DELIVERY_CATEGORIES } from "../_lib/status-categories"
import { DeliveryListTable } from "./delivery-list-table"

interface DeliveryListContentProps {
  searchParams: {
    page?: string
    perPage?: string
    status?: string
    companyId?: string
    warehouseId?: string
    search?: string
    dateFrom?: string
    dateTo?: string
    sortBy?: string
    sortOrder?: string
  }
  /**
   * Optional category filter - if provided, will filter by category statuses
   * Status from searchParams will filter WITHIN the category
   */
  category?: DeliveryCategory
  dictionary?: Record<string, any>
}

export async function DeliveryListContent({
  searchParams,
  category,
  dictionary,
}: DeliveryListContentProps) {
  const page = Number(searchParams.page) || 1
  const pageSize = Number(searchParams.perPage) || 20

  // Get category statuses if category is provided
  const categoryStatuses = category
    ? DELIVERY_CATEGORIES[category].statuses
    : undefined

  // If status from search params, filter within category
  // Otherwise use all category statuses (or all if no category)
  let statusFilter: InternalDeliveryStatus[] | undefined
  if (searchParams.status) {
    const requestedStatuses = searchParams.status.split(
      ","
    ) as InternalDeliveryStatus[]
    // If category is provided, only allow statuses within that category
    statusFilter = categoryStatuses
      ? requestedStatuses.filter((s) => categoryStatuses.includes(s))
      : requestedStatuses
  } else {
    statusFilter = categoryStatuses
  }

  const companyId = searchParams.companyId
    ? Number(searchParams.companyId)
    : undefined
  const warehouseId = searchParams.warehouseId
    ? Number(searchParams.warehouseId)
    : undefined
  const search = searchParams.search
  const dateFrom = searchParams.dateFrom
    ? new Date(searchParams.dateFrom)
    : undefined
  const dateTo = searchParams.dateTo ? new Date(searchParams.dateTo) : undefined
  const sortBy = searchParams.sortBy ?? "createdAt"
  const sortOrder = (searchParams.sortOrder as "asc" | "desc") ?? "desc"

  const promises = Promise.all([
    getDeliveryOrders({
      page,
      pageSize,
      internalStatus: statusFilter,
      companyId,
      warehouseId,
      search,
      dateFrom,
      dateTo,
      sortBy,
      sortOrder,
    }),
    getDeliveryStats(warehouseId),
    getDeliveryCompaniesForFilter(),
    getWarehousesForFilter(),
  ])

  return (
    <DeliveryListTable
      promises={promises}
      _category={category}
      categoryStatuses={categoryStatuses}
      dictionary={dictionary}
    />
  )
}
