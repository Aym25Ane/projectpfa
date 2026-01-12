import * as React from "react"
import { Truck } from "lucide-react"

import { DeliveryListContent } from "./_components/delivery-list-content"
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
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
          <Truck className="h-6 w-6 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">Delivery List</h1>
          <p className="text-muted-foreground">
            Track and manage orders in delivery
          </p>
        </div>
      </div>

      {/* Delivery List Table */}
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
        <DeliveryListContent searchParams={searchParams} />
      </React.Suspense>
    </Shell>
  )
}
