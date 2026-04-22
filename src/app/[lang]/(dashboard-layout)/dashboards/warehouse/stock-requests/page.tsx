import * as React from "react"

import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"
import { StockRequestsTable } from "./_components"
import {
  getStockRequestPriorityCounts,
  getStockRequestSourceTypeCounts,
  getStockRequestStatusCounts,
  getStockRequests,
} from "./_lib/queries"
import { getStockRequestsSchema } from "./_lib/validations"

type SearchParams = Record<string, string | string[] | undefined>

interface StockRequestsPageProps {
  searchParams: Promise<SearchParams>
}

export default async function StockRequestsPage(props: StockRequestsPageProps) {
  const searchParams = await props.searchParams
  const search = getStockRequestsSchema.parse(searchParams)

  const promises = Promise.all([
    getStockRequests(search),
    getStockRequestStatusCounts(),
    getStockRequestPriorityCounts(),
    getStockRequestSourceTypeCounts(),
  ])

  return (
    <Shell className="gap-2">
      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={10}
            filterCount={3}
            cellWidths={[
              "10rem",
              "16rem",
              "12rem",
              "10rem",
              "8rem",
              "10rem",
              "10rem",
              "8rem",
              "8rem",
              "8rem",
            ]}
            shrinkZero
          />
        }
      >
        <StockRequestsTable promises={promises} />
      </React.Suspense>
    </Shell>
  )
}
