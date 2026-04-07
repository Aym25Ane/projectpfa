import * as React from "react"

import { TransferHistoryTable } from "./_components/transfer-history-table"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"
import {
  getTransferCategoryCounts,
  getTransferHistory,
  getTransferPeriodCounts,
} from "./_lib/queries"
import { getTransferHistorySchema } from "./_lib/validations"

type SearchParams = Record<string, string | string[] | undefined>

interface TransferHistoryPageProps {
  searchParams: Promise<SearchParams>
}

export default async function TransferHistoryPage(
  props: TransferHistoryPageProps
) {
  const searchParams = await props.searchParams
  const search = getTransferHistorySchema.parse(searchParams)

  const promises = Promise.all([
    getTransferHistory(search),
    getTransferCategoryCounts(),
    getTransferPeriodCounts(),
  ])

  return (
    <Shell className="gap-2">
      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={7}
            filterCount={2}
            cellWidths={[
              "16rem",
              "12rem",
              "10rem",
              "8rem",
              "12rem",
              "10rem",
              "16rem",
            ]}
            shrinkZero
          />
        }
      >
        <TransferHistoryTable promises={promises} />
      </React.Suspense>
    </Shell>
  )
}
