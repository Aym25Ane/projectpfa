import * as React from "react"

import { WarehouseInDeliveryOrdersTable } from "./_components/warehouse-in-delivery-orders-table"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"
import {
  getOrderPaymentStatusCounts,
  getOrderStatusCounts,
  getInDeliveryOrdersWithoutDelivery,
  getWarehousesForFilter,
} from "../../../admin/orders/_lib/queries"
import { getOrdersSchema } from "../../../admin/orders/_lib/validations"

type SearchParams = Record<string, string | string[] | undefined>

interface WarehouseInDeliveryOrdersPageProps {
  searchParams: Promise<SearchParams>
}

export default async function WarehouseInDeliveryOrdersPage(
  props: WarehouseInDeliveryOrdersPageProps
) {
  const searchParams = await props.searchParams
  const search = getOrdersSchema.parse(searchParams)

  const promises = Promise.all([
    getInDeliveryOrdersWithoutDelivery(search),
    getOrderStatusCounts(),
    getOrderPaymentStatusCounts(),
    getWarehousesForFilter(),
  ])

  return (
    <Shell className="gap-2">
      <div className="flex flex-col space-y-2 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            IN_DELIVERY Orders (Unassigned)
          </h1>
          <p className="text-muted-foreground">
            Orders with IN_DELIVERY status but not associated with any delivery
            company or internal delivery personnel. These should be reviewed and
            assigned to the appropriate delivery.
          </p>
        </div>
      </div>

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
        <WarehouseInDeliveryOrdersTable promises={promises} />
      </React.Suspense>
    </Shell>
  )
}
