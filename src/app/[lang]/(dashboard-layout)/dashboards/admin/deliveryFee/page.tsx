import * as React from "react"

import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"
import {
  getDeliveryFees,
  getWarehouseCounts,
  getCityCounts,
  getDeliveryTypeCounts,
  getWarehouses,
} from "./_lib/queries"
import { getDeliveryFeesSchema } from "./_lib/validations"
import { DeliveryFeesTable } from "./_components/delivery-fees-table"

type SearchParams = Record<string, string | string[] | undefined>

interface DeliveryFeePageProps {
  searchParams: Promise<SearchParams>
}

export default async function DeliveryFeePage(props: DeliveryFeePageProps) {
  const searchParams = await props.searchParams
  const input = getDeliveryFeesSchema.parse(searchParams)

  const promises = Promise.all([
    getDeliveryFees(input),
    getWarehouseCounts(),
    getCityCounts(),
    getDeliveryTypeCounts(),
    getWarehouses(),
  ])

  return (
    <Shell className="gap-2">
      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={8}
            filterCount={2}
            cellWidths={[
              "10rem",
              "12rem",
              "16rem",
              "10rem",
              "10rem",
              "8rem",
              "8rem",
            ]}
            shrinkZero
          />
        }
      >
        <DeliveryFeesTable promises={promises} />
      </React.Suspense>
    </Shell>
  )
}
