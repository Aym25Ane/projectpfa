import * as React from "react"
import { redirect } from "next/navigation"
import { auth } from "@/auth"

import type { CustomerTableConfig } from "@/components/dashboards/customers/_lib/types"

import { db } from "@/lib/prisma"

import { CustomersTable } from "@/components/dashboards/customers/_components"
import {
  getCustomerFilterCounts,
  getCustomers,
} from "@/components/dashboards/customers/_lib/queries"
import { getCustomersSchema } from "@/components/dashboards/customers/_lib/validations"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"

type SearchParams = Record<string, string | string[] | undefined>

interface CustomersPageProps {
  searchParams: Promise<SearchParams>
}

export default async function WarehouseCustomersPage(
  props: CustomersPageProps
) {
  const session = await auth()

  // Verify user is authenticated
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
    redirect("/dashboards/warehouse")
  }

  const warehouseId = warehouse.id

  const searchParams = await props.searchParams
  const search = getCustomersSchema.parse(searchParams)

  const config: CustomerTableConfig = {
    context: "warehouse",
    baseUrl: "/dashboards/warehouse/customers",
    showAdminActions: false,
    showWarehouseActions: true,
    filterByWarehouse: warehouseId,
    title: "Customers",
    description: "View customers who have made purchases at your warehouse",
  }

  const promises = Promise.all([
    getCustomers(search, "warehouse", warehouseId),
    getCustomerFilterCounts("warehouse", warehouseId),
  ])

  return (
    <Shell className="gap-2">
      <div className="space-y-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{config.title}</h1>
          <p className="text-muted-foreground">{config.description}</p>
        </div>
      </div>
      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={9}
            filterCount={3}
            cellWidths={[
              "3rem",
              "16rem",
              "10rem",
              "8rem",
              "8rem",
              "8rem",
              "8rem",
              "10rem",
              "3rem",
            ]}
            shrinkZero
          />
        }
      >
        <CustomersTable promises={promises} config={config} />
      </React.Suspense>
    </Shell>
  )
}

export const metadata = {
  title: "Warehouse Customers",
  description: "View customers who have made purchases at your warehouse",
}
