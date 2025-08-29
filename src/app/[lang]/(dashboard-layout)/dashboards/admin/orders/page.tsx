import * as React from "react"

import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"
import { getOrdersSchema } from "./_lib/validations"
import { getOrderPaymentStatusCounts, getOrders, getOrderStatusCounts, getWarehousesForFilter } from "./_lib/queries"
import { OrdersTable } from "./_components"


type SearchParams = Record<string, string | string[] | undefined>

interface OrdersPageProps {
  searchParams: Promise<SearchParams>
}

export default async function OrdersPage(props: OrdersPageProps) {
  const searchParams = await props.searchParams
  const search = getOrdersSchema.parse(searchParams)

  const promises = Promise.all([
    getOrders(search),
    getOrderStatusCounts(),
    getOrderPaymentStatusCounts(),
    getWarehousesForFilter(),
  ])

  return (
    <Shell className="gap-2">
      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={12}
            filterCount={3}
            cellWidths={[
              "10rem",
              "12rem",
              "16rem",
              "12rem",
              "10rem",
              "10rem",
              "12rem",
              "10rem",
              "10rem",
              "8rem",
              "8rem",
              "8rem",
            ]}
            shrinkZero
          />
        }
      >
        <OrdersTable promises={promises} />
      </React.Suspense>
    </Shell>
  )
}
