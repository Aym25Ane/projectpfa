import * as React from "react"
import { Home, Truck } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { UnifiedDeliveryContent } from "./_components/unified-delivery-content"
import { SyncAllActiveButton } from "./_components/sync-all-active-button"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"

type SearchParams = Record<string, string | string[] | undefined>

interface DeliveryListPageProps {
  searchParams: Promise<SearchParams>
}

export default async function DeliveryListPage(props: DeliveryListPageProps) {
  const searchParams = await props.searchParams

  return (
    <Shell className="gap-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
            <Truck className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">All Deliveries</h1>
            <p className="text-muted-foreground">
              Unified view of internal and external deliveries
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <SyncAllActiveButton />
          <Badge variant="default" className="gap-1">
            <Home className="h-3 w-3" />
            Internal
          </Badge>
          <Badge variant="secondary" className="gap-1">
            <Truck className="h-3 w-3" />
            External
          </Badge>
        </div>
      </div>

      {/* Unified Delivery List Table */}
      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={9}
            filterCount={4}
            cellWidths={[
              "4rem",
              "6rem",
              "10rem",
              "8rem",
              "12rem",
              "10rem",
              "8rem",
              "6rem",
              "5rem",
            ]}
            shrinkZero
          />
        }
      >
        <UnifiedDeliveryContent searchParams={searchParams} />
      </React.Suspense>
    </Shell>
  )
}
