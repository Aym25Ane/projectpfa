import type { AlertsSearchParams } from "../types"

import {
  getCategories,
  getWarehouseAlertsSummary,
  getWarehouseStockAlerts,
} from "../_lib/queries"
import { AlertsFilters } from "./alerts-filters"
import { AlertsList } from "./alerts-list"
import { AlertsSummaryCards } from "./alerts-summary-cards"

interface AlertsContentProps {
  searchParams: AlertsSearchParams
}

export async function AlertsContent({ searchParams }: AlertsContentProps) {
  const [alertsData, alertsSummary, categories] = await Promise.all([
    getWarehouseStockAlerts(searchParams),
    getWarehouseAlertsSummary(),
    getCategories(),
  ])

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Summary Cards */}
      <AlertsSummaryCards summary={alertsSummary} />

      {/* Filters */}
      <AlertsFilters categories={categories} />

      {/* Results Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs sm:text-sm text-muted-foreground px-1">
        <div>
          Showing {alertsData.products.length} of {alertsData.pagination.total}{" "}
          alert items
        </div>
        <div>
          Page {alertsData.pagination.page} of{" "}
          {alertsData.pagination.totalPages}
        </div>
      </div>

      {/* Alerts List */}
      <AlertsList
        products={alertsData.products}
        pagination={alertsData.pagination}
      />
    </div>
  )
}
