import * as React from "react"

import { ProcessingOrdersTable } from "./_components/processing-orders-table"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"
import {
  getOrderPaymentStatusCounts,
  getOrderStatusCounts,
  getOrders,
  getWarehousesForFilter,
} from "../_lib/queries"
import { getOrdersSchema } from "../_lib/validations"

type SearchParams = Record<string, string | string[] | undefined>

interface ProcessingOrdersPageProps {
  searchParams: Promise<SearchParams>
}

export default async function ProcessingOrdersPage(
  props: ProcessingOrdersPageProps
) {
  const searchParams = await props.searchParams
  const search = getOrdersSchema.parse(searchParams)

  const promises = Promise.all([
    getOrders(search, undefined, undefined, { statusFilter: "PROCESSING" }),
    getOrderStatusCounts(),
    getOrderPaymentStatusCounts(),
    getWarehousesForFilter(),
  ])

  return (
    <Shell className="gap-2">
      <div className="flex flex-col space-y-2 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Processing Orders
          </h1>
          <p className="text-muted-foreground">
            Orders currently being processed. Complete operations and return to
            confirmed when ready.
          </p>
        </div>
      </div>

      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={12}
            filterCount={3}
            cellWidths={[
              "10rem",
              "12rem",
              "16rem",
              "12rem",
              "10rem",
              "10rem",
              "12rem",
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
        <ProcessingOrdersTable promises={promises} />
      </React.Suspense>
    </Shell>
  )
}
