import * as React from "react"

import { DeliveryListContent } from "../_components/delivery-list-content"
import { DeliveryPageHeader } from "../_components/delivery-page-header"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"

type SearchParams = Record<string, string | string[] | undefined>

interface NewParcelsPageProps {
  searchParams: Promise<SearchParams>
}

export default async function NewParcelsPage(props: NewParcelsPageProps) {
  const searchParams = await props.searchParams

  return (
    <Shell className="gap-4">
      <DeliveryPageHeader category="new-parcels" />

      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={8}
            filterCount={3}
            cellWidths={[
              "8rem",
              "12rem",
              "10rem",
              "8rem",
              "10rem",
              "8rem",
              "8rem",
              "6rem",
            ]}
            shrinkZero
          />
        }
      >
        <DeliveryListContent
          searchParams={searchParams}
          category="new-parcels"
        />
      </React.Suspense>
    </Shell>
  )
}
