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
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"

type SearchParams = Record<string, string | string[] | undefined>

interface StockRequestsPageProps {
  searchParams: Promise<SearchParams>
}

export default async function AdminStockRequestsPage(
  props: StockRequestsPageProps
) {
  const searchParams = await props.searchParams
  const search = getStockRequestsSchema.parse(searchParams)

  const config: StockRequestTableConfig = {
    context: "admin",
    baseUrl: "/dashboards/admin/stock-requests",
    showAdminActions: true,
    showWarehouseActions: false,
    title: "Stock Requests",
    description: "Manage stock requests from warehouses and main warehouse",
  }

  const promises = Promise.all([
    getStockRequests(search, "admin"),
    getStockRequestStatusCounts("admin"),
    getStockRequestPriorityCounts("admin"),
    getStockRequestSourceTypeCounts("admin"),
    getRequestingWarehouses(),
    getSourceWarehouses("admin"),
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
  title: "Stock Requests",
  description: "Manage stock requests from warehouses and main warehouse",
}
