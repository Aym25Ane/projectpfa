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
    createdAt?: string | string[]
  }
  /**
   * Optional dictionary for i18n - when provided by seller page, all UI strings are translated
   */
  dictionary?: {
    table?: { searchPlaceholder?: string }
    columns?: Record<string, string>
    types?: Record<string, string>
    cells?: Record<string, string>
    actionBar?: Record<string, string>
  }
  /**
   * Optional category filter - if provided, will filter by category statuses
   */
  category?: DeliveryCategory
  /**
   * Optional warehouse scope - for warehouse users
   */
  scopedWarehouseId?: number
  /**
   * Optional seller scope - for seller dashboard users
   */
  scopedSellerId?: string
  /**
   * Optional order details base path for row links/actions
   */
  orderBasePath?: string
  /**
   * Whether row-level mutate actions (assign/update) are allowed
   */
  allowRowActions?: boolean
  /**
   * Exclude deliveries that have already been restocked (stock returned to warehouse)
   */
  excludeRestocked?: boolean
}

export async function UnifiedDeliveryContent({
  searchParams,
  category,
  scopedWarehouseId,
  scopedSellerId,
  orderBasePath,
  allowRowActions,
  excludeRestocked,
  dictionary,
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

  // Parse type filter (can be comma-separated)
  let typeFilter: "INTERNAL" | "EXTERNAL" | undefined = undefined
  if (searchParams.type) {
    const types = searchParams.type.split(",")
    // Only set filter if exactly one type selected (otherwise show all)
    if (types.length === 1) {
      typeFilter = types[0] as "INTERNAL" | "EXTERNAL"
    }
  }

  // Parse company filter (supports multi-select, comma-separated IDs)
  let companyIds: number[] | undefined = undefined
  if (searchParams.companyId) {
    companyIds = searchParams.companyId
      .split(",")
      .map((id) => Number(id.trim()))
      .filter((id) => !isNaN(id))
    if (companyIds.length === 0) companyIds = undefined
  }

  // Parse warehouse filter (supports multi-select, comma-separated IDs)
  // Use scoped warehouse ID if provided, otherwise use from search params
  let warehouseIds: number[] | undefined = undefined
  if (scopedWarehouseId) {
    warehouseIds = [scopedWarehouseId]
  } else if (searchParams.warehouseId) {
    warehouseIds = searchParams.warehouseId
      .split(",")
      .map((id) => Number(id.trim()))
      .filter((id) => !isNaN(id))
    if (warehouseIds.length === 0) warehouseIds = undefined
  }

  const personnelId = searchParams.personnelId
  const search = searchParams.search

  // Parse createdAt date range filter (as in product page)
  let createdAt: [string?, string?] | undefined = undefined
  if (searchParams.createdAt) {
    if (Array.isArray(searchParams.createdAt)) {
      createdAt = [searchParams.createdAt[0], searchParams.createdAt[1]]
    } else if (typeof searchParams.createdAt === "string") {
      // Support comma-separated string or single value
      const arr = searchParams.createdAt.split(",")
      createdAt = [arr[0], arr[1]]
    }
  }

  const sortBy = searchParams.sortBy ?? "createdAt"
  const sortOrder = (searchParams.sortOrder as "asc" | "desc") ?? "desc"

  // Run all queries in parallel
  const promises = Promise.all([
    getUnifiedDeliveries({
      page,
      pageSize,
      sellerId: scopedSellerId,
      status: statusFilter,
      type: typeFilter,
      companyIds,
      warehouseIds,
      personnelId,
      search,
      createdAt,
      sortBy,
      sortOrder,
      excludeRestocked,
    }),
    getUnifiedDeliveryStats(warehouseIds?.[0], scopedSellerId),
    getDeliveryTypeCounts(warehouseIds?.[0], scopedSellerId),
    getDeliveryCompaniesForFilter(),
    getWarehousesForFilter(),
  ])

  return (
    <UnifiedDeliveryTable
      promises={promises}
      category={category}
      categoryStatuses={categoryStatuses}
      orderBasePath={orderBasePath}
      allowRowActions={allowRowActions}
      dictionary={dictionary}
    />
  )
}
