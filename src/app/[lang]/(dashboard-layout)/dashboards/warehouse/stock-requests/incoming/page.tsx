import * as React from "react"

import type { StockRequestTableConfig } from "@/components/dashboards/stock-requests/_lib/types"

import { StockRequestsTable } from "@/components/dashboards/stock-requests/_components"
import {
  getRequestingWarehouses,
  getSourceWarehouses,
  getStockRequestPriorityCounts,
  getStockRequestSourceTypeCounts,
  getStockRequestStatusCounts,
  getStockRequests,
} from "@/components/dashboards/stock-requests/_lib/queries"
import { getStockRequestsSchema } from "@/components/dashboards/stock-requests/_lib/validations"
import { getCurrentWarehouseId } from "@/components/dashboards/stock-requests/_lib/warehouse-utils"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"

type SearchParams = Record<string, string | string[] | undefined>

interface WarehouseIncomingStockRequestsPageProps {
  searchParams: Promise<SearchParams>
}

export default async function WarehouseIncomingStockRequestsPage(
  props: WarehouseIncomingStockRequestsPageProps
) {
  const searchParams = await props.searchParams
  const search = getStockRequestsSchema.parse(searchParams)

  // Get the current warehouse ID from user session
  const currentWarehouseId = await getCurrentWarehouseId()

  const config: StockRequestTableConfig = {
    context: "warehouse",
    baseUrl: "/dashboards/warehouse/stock-requests/incoming",
    showAdminActions: false,
    showWarehouseActions: true,
    filterByWarehouse: currentWarehouseId,
    title: "Incoming Stock Requests",
    description:
      "Manage stock requests sent to your warehouse from other warehouses and main warehouse",
  }

  const promises = Promise.all([
    getStockRequests(search, "warehouse", currentWarehouseId),
    getStockRequestStatusCounts("warehouse", currentWarehouseId),
    getStockRequestPriorityCounts("warehouse", currentWarehouseId),
    getStockRequestSourceTypeCounts("warehouse", currentWarehouseId),
    getRequestingWarehouses(),
    getSourceWarehouses("warehouse"),
  ])

  return (
    <Shell className="gap-2">
      <div className="space-y-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{config.title}</h1>
          <p className="text-muted-foreground">{config.description}</p>
        </div>
      </div>
      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={12}
            filterCount={5}
            cellWidths={[
              "10rem",
              "16rem",
              "12rem",
              "10rem",
              "10rem",
              "12rem",
              "10rem",
              "12rem",
              "8rem",
              "8rem",
              "10rem",
              "8rem",
            ]}
            shrinkZero
          />
        }
      >
        <StockRequestsTable promises={promises} config={config} />
      </React.Suspense>
    </Shell>
  )
}

export const metadata = {
  title: "Incoming Stock Requests",
  description: "Manage incoming stock requests to your warehouse",
}
