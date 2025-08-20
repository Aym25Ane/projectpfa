import * as React from "react"

import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"
import { WarehousesTable } from "./_components"
import { getWarehouses } from "./_lib/queries"
import { getWarehousesSchema } from "./_lib/validations"

type SearchParams = Record<string, string | string[] | undefined>

interface WarehousesPageProps {
  searchParams: Promise<SearchParams>
}

export default async function WarehousesPage(props: WarehousesPageProps) {
  const searchParams = await props.searchParams
  const search = getWarehousesSchema.parse(searchParams)

  const promises = Promise.all([getWarehouses(search)])

  return (
    <Shell className="gap-2">
      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={6}
            filterCount={2}
            cellWidths={[
              "10rem",
              "16rem",
              "12rem",
              "12rem",
              "20rem",
              "8rem",
            ]}
            shrinkZero
          />
        }
      >
        <WarehousesTable promises={promises} />
      </React.Suspense>
    </Shell>
  )
}
