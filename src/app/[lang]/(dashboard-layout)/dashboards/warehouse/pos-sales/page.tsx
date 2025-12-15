import * as React from "react"
import Link from "next/link"
import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { BarChart3 } from "lucide-react"

import { db } from "@/lib/prisma"

import { Button } from "@/components/ui/button"
import { POSSalesTable } from "@/components/dashboards/pos-sales/_components"
import {
  getPOSSalePaymentMethodCounts,
  getPOSSaleStatusCounts,
  getPOSSales,
} from "@/components/dashboards/pos-sales/_lib/queries"
import { getPOSSalesSchema } from "@/components/dashboards/pos-sales/_lib/validations"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"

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

  const tablePromise = Promise.all([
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
        <Button asChild variant="outline" size="sm">
          <Link href="/dashboards/warehouse/pos-sales/stats">
            <BarChart3 className="mr-2 h-4 w-4" />
            View Reports
          </Link>
        </Button>
      </div>
      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={8}
            filterCount={2}
            cellWidths={[
              "10rem",
              "12rem",
              "10rem",
              "10rem",
              "12rem",
              "10rem",
              "12rem",
              "6rem",
            ]}
            shrinkZero
          />
        }
      >
        <POSSalesTable
          promises={tablePromise}
          warehouseId={warehouse.id}
          warehouseName={warehouse.name}
        />
      </React.Suspense>
    </Shell>
  )
}
