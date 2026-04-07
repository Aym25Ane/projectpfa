import * as React from "react"

import { PurchaseBatchesTable } from "./_components/purchase-batches-table"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"
import { getPurchaseBatchAdminCounts, getPurchaseBatches } from "./_lib/queries"
import { getPurchaseBatchesSchema } from "./_lib/validations"

type SearchParams = Record<string, string | string[] | undefined>

interface PurchasesPageProps {
  searchParams: Promise<SearchParams>
}

export default async function PurchasesPage(props: PurchasesPageProps) {
  const searchParams = await props.searchParams
  console.log("🔍 Raw searchParams:", searchParams)
  const search = getPurchaseBatchesSchema.parse(searchParams)
  console.log("🔍 Parsed search:", search)

  const promises = Promise.all([
    getPurchaseBatches(search),
    getPurchaseBatchAdminCounts(),
  ])

  return (
    <Shell className="gap-2">
      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={8}
            filterCount={1}
            cellWidths={[
              "6rem",
              "16rem",
              "12rem",
              "10rem",
              "16rem",
              "12rem",
              "8rem",
              "8rem",
            ]}
            shrinkZero
          />
        }
      >
        <PurchaseBatchesTable promises={promises} />
      </React.Suspense>
    </Shell>
  )
}
