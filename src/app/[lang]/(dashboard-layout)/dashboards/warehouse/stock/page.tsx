import { Suspense } from "react"

import type { Metadata } from "next"

import MainStockContent from "./_components/main-stock-content"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"

export const metadata: Metadata = {
  title: "Main Warehouse Overview",
  description: "View and manage main warehouse stock across all warehouses",
}

interface MainStockPageProps {
  searchParams: Promise<{
    page?: string
    perPage?: string
    search?: string
    category?: string | string[]
    status?: string | string[]
    sort?: string | string[]
  }>
}

export default async function MainStockPage({
  searchParams,
}: MainStockPageProps) {
  const params = await searchParams

  return (
    <Shell variant="sidebar" className="container p-4 gap-4">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Stock Overview</h1>
          <p className="text-muted-foreground">
            View and manage inventory across all warehouses
          </p>
        </div>

        <Suspense
          fallback={
            <div className="space-y-6">
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-24 rounded-lg bg-muted animate-pulse"
                  />
                ))}
              </div>
              <DataTableSkeleton columnCount={6} rowCount={8} />
            </div>
          }
        >
          <MainStockContent searchParams={params} />
        </Suspense>
      </div>
    </Shell>
  )
}
