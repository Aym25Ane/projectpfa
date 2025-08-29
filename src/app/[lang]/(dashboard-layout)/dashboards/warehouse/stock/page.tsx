import { Suspense } from "react"
import { notFound } from "next/navigation"
import { Shell } from "@/components/shell"
import { getCurrentManagedWarehouse } from "../_lib/queries"
import { WarehouseStockContent } from "./_components/warehouse-stock-content"
import type { WarehouseStockSearchParams } from "./types"

interface StockPageProps {
  searchParams: Promise<WarehouseStockSearchParams>
}

export default async function StockPage(props: StockPageProps) {
  const searchParams = await props.searchParams
  
  // Log the search params for debugging
  console.log("Page received search params:", searchParams)
  
  // Get current user's managed warehouse
  const warehouse = await getCurrentManagedWarehouse()
  
  if (!warehouse || !warehouse.isActive) {
    notFound()
  }

  return (
    <Shell variant="sidebar" className="container px-4 gap-4">
      <div className="flex flex-col gap-4">


        {/* Stock Content */}
        <Suspense fallback={<StockContentSkeleton />}>
          <WarehouseStockContent searchParams={searchParams} />
        </Suspense>
      </div>
    </Shell>
  )
}

function StockContentSkeleton() {
  return (
    <div className="space-y-6">
      {/* Filters Skeleton */}
      <div className="space-y-4">
        <div className="h-10 w-64 bg-muted animate-pulse rounded" />
        <div className="flex gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-10 w-32 bg-muted animate-pulse rounded" />
          ))}
        </div>
      </div>

      {/* Results Header Skeleton */}
      <div className="flex justify-between">
        <div className="h-4 w-48 bg-muted animate-pulse rounded" />
        <div className="h-4 w-32 bg-muted animate-pulse rounded" />
      </div>

      {/* Grid Skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} className="h-64 rounded-lg bg-muted animate-pulse" />
        ))}
      </div>

      {/* Pagination Skeleton */}
      <div className="flex justify-center gap-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-9 w-16 bg-muted animate-pulse rounded" />
        ))}
      </div>
    </div>
  )
}
