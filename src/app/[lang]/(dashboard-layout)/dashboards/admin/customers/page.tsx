import * as React from "react"

import type { CustomerTableConfig } from "@/components/dashboards/customers/_lib/types"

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

export default async function AdminCustomersPage(props: CustomersPageProps) {
  const searchParams = await props.searchParams
  const search = getCustomersSchema.parse(searchParams)

  const config: CustomerTableConfig = {
    context: "admin",
    baseUrl: "/dashboards/admin/customers",
    showAdminActions: true,
    showWarehouseActions: false,
    title: "Customers",
    description:
      "Manage customer accounts, loyalty cards, and view purchase history",
  }

  const promises = Promise.all([
    getCustomers(search, "admin"),
    getCustomerFilterCounts("admin"),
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
  title: "Customers",
  description:
    "Manage customer accounts, loyalty cards, and view purchase history",
}
