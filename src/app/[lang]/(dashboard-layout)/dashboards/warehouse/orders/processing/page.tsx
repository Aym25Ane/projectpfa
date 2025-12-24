import * as React from "react"
import { redirect } from "next/navigation"
import {
  getOrderPaymentStatusCounts,
  getOrderStatusCounts,
  getOrders,
  getWarehousesForFilter,
} from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/queries"
import { getOrdersSchema } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/validations"
import { auth } from "@/auth"

import { db } from "@/lib/prisma"

import { ProcessingOrdersTable } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/processing/_components/processing-orders-table"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"

type SearchParams = Record<string, string | string[] | undefined>

interface WarehouseProcessingOrdersPageProps {
  searchParams: Promise<SearchParams>
}

export default async function WarehouseProcessingOrdersPage(
  props: WarehouseProcessingOrdersPageProps
) {
  const searchParams = await props.searchParams
  const search = getOrdersSchema.parse(searchParams)

  // Get current session
  const session = await auth()
  if (!session?.user?.id) {
    redirect("/sign-in")
  }

  // Get the warehouse managed by this user
  const warehouse = await db.warehouse.findFirst({
    where: {
      managers: {
        some: { id: session.user.id },
      },
    },
    select: {
      id: true,
      name: true,
    },
  })

  if (!warehouse) {
    redirect("/dashboards/warehouse/no-warehouse")
  }

  // Get processing orders for this specific warehouse
  const promises = Promise.all([
    getOrders(search, warehouse.id, undefined, { statusFilter: "PROCESSING" }),
    getOrderStatusCounts(warehouse.id),
    getOrderPaymentStatusCounts(warehouse.id),
    getWarehousesForFilter(),
  ])

  return (
    <Shell className="gap-2">
      <div className="flex flex-col space-y-2 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Processing Orders
          </h1>
          <p className="text-muted-foreground">
            Orders currently being processed in {warehouse.name}. Complete
            operations and return to confirmed when ready.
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
        <ProcessingOrdersTable promises={promises} isWarehouseContext />
      </React.Suspense>
    </Shell>
  )
}
