import * as React from "react"

import { DeliveryListContent } from "../_components/delivery-list-content"
import { DeliveryPageHeader } from "../_components/delivery-page-header"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"

type SearchParams = Record<string, string | string[] | undefined>

interface InProgressPageProps {
  searchParams: Promise<SearchParams>
}

export default async function InProgressPage(props: InProgressPageProps) {
  const searchParams = await props.searchParams

  return (
    <Shell className="gap-4">
      <DeliveryPageHeader category="in-progress" />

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
          category="in-progress"
        />
      </React.Suspense>
    </Shell>
  )
}
