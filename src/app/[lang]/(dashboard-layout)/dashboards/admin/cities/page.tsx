import * as React from "react"

import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"
import { CitiesTable } from "./_components"
import {
  getActiveWarehousesForCities,
  getCities,
  getCityStatusCounts,
} from "./_lib/queries"
import { getCitiesSchema } from "./_lib/validations"

type SearchParams = Record<string, string | string[] | undefined>

interface CitiesPageProps {
  searchParams: Promise<SearchParams>
}

export default async function CitiesPage(props: CitiesPageProps) {
  const searchParams = await props.searchParams
  const search = getCitiesSchema.parse(searchParams)

  const promises = Promise.all([
    getCities(search),
    getCityStatusCounts(),
    getActiveWarehousesForCities(),
  ])

  return (
    <Shell className="gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Cities</h1>
        <p className="text-muted-foreground">
          Manage canonical delivery cities used for routing and pricing.
        </p>
      </div>

      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={7}
            filterCount={2}
            cellWidths={[
              "12rem",
              "10rem",
              "8rem",
              "10rem",
              "8rem",
              "10rem",
              "6rem",
            ]}
            shrinkZero
          />
        }
      >
        <CitiesTable promises={promises} />
      </React.Suspense>
    </Shell>
  )
}
