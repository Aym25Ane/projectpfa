import * as React from "react"

import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"
import { getReturnBatchesSchema } from "./_lib/validations"
import { getReturnBatchAdminCounts, getReturnBatches } from "./_lib/queries"
import { ReturnBatchesTable } from "./_components/return-batches-table"


type SearchParams = Record<string, string | string[] | undefined>

interface ReturnsPageProps {
  searchParams: Promise<SearchParams>
}

export default async function ReturnsPage(props: ReturnsPageProps) {
  const searchParams = await props.searchParams
  console.log("🔍 Raw searchParams:", searchParams)
  const search = getReturnBatchesSchema.parse(searchParams)
  console.log("🔍 Parsed search:", search)

  const promises = Promise.all([
    getReturnBatches(search),
    getReturnBatchAdminCounts(),
  ])

  return (
    <Shell className="gap-2">
      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={8}
            filterCount={1}
            cellWidths={["6rem","16rem","12rem","10rem","16rem","12rem","8rem","8rem"]}
            shrinkZero
          />
        }
      >
        <ReturnBatchesTable promises={promises} />
      </React.Suspense>
    </Shell>
  )
}
