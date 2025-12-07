import * as React from "react"
import { redirect } from "next/navigation"
import { auth } from "@/auth"

import { db } from "@/lib/prisma"

import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"
import { POSSalesTable } from "./_components"
import {
  getPOSSalePaymentMethodCounts,
  getPOSSaleStatusCounts,
  getPOSSales,
} from "./_lib/queries"
import { getPOSSalesSchema } from "./_lib/validations"

type SearchParams = Record<string, string | string[] | undefined>

interface POSSalesPageProps {
  searchParams: Promise<SearchParams>
}

export default async function POSSalesPage(props: POSSalesPageProps) {
  const searchParams = await props.searchParams
  const search = getPOSSalesSchema.parse(searchParams)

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

  const promises = Promise.all([
    getPOSSales(search, warehouse.id),
    getPOSSaleStatusCounts(warehouse.id),
    getPOSSalePaymentMethodCounts(warehouse.id),
  ])

  return (
    <Shell className="gap-2">
      <div className="flex flex-col space-y-2 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">POS Sales</h1>
          <p className="text-muted-foreground">
            View and manage point of sale transactions for {warehouse.name}
          </p>
        </div>
      </div>
      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={8}
            filterCount={2}
            cellWidths={[
              "10rem", // saleNumber
              "12rem", // customer
              "10rem", // status
              "10rem", // paymentMethod
              "12rem", // items count
              "10rem", // total
              "12rem", // date
              "6rem", // actions
            ]}
            shrinkZero
          />
        }
      >
        <POSSalesTable promises={promises} />
      </React.Suspense>
    </Shell>
  )
}
