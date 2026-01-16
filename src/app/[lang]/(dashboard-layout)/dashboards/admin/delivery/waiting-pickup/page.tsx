import * as React from "react"

import { DeliveryPageHeader } from "../_components/delivery-page-header"
import { UnifiedDeliveryContent } from "../_components/unified-delivery-content"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"

type SearchParams = Record<string, string | string[] | undefined>

interface WaitingPickupPageProps {
  searchParams: Promise<SearchParams>
}

export default async function WaitingPickupPage(props: WaitingPickupPageProps) {
  const searchParams = await props.searchParams

  return (
    <Shell className="gap-4">
      <DeliveryPageHeader category="waiting-pickup" />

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
        <UnifiedDeliveryContent
          searchParams={searchParams}
          category="waiting-pickup"
        />
      </React.Suspense>
    </Shell>
  )
}
