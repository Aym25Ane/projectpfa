import { Suspense } from "react"
import { getWarehouseStockProducts, getCategories } from "../_lib/queries"
import { WarehouseStockFilters } from "./warehouse-stock-filters"
import { WarehouseStockGrid } from "./warehouse-stock-grid"
import type { WarehouseStockSearchParams } from "../types"

interface WarehouseStockContentProps {
  warehouseId: number
  searchParams: WarehouseStockSearchParams
}

export async function WarehouseStockContent({ 
  warehouseId, 
  searchParams 
}: WarehouseStockContentProps) {
  const [stockData, categories] = await Promise.all([
    getWarehouseStockProducts({ 
      warehouseId,
      search: searchParams.search,
      category: searchParams.category,
      stockLevel: searchParams.stockLevel,
      page: searchParams.page || '1',
      limit: searchParams.limit || '20',
      sort: searchParams.sort,
      order: searchParams.order
    }),
    getCategories()
  ])

  const { products, pagination } = stockData

  return (
    <div className="space-y-6">
      {/* Search and Filters */}
      <WarehouseStockFilters 
        categories={categories}
        searchParams={searchParams}
      />

      {/* Products Grid */}
      <Suspense fallback={<WarehouseStockGridSkeleton />}>
        <WarehouseStockGrid 
          products={products} 
          pagination={pagination}
          warehouseId={warehouseId}
        />
      </Suspense>
    </div>
  )
}

function WarehouseStockGridSkeleton() {
  return (
    <div className="space-y-6">
      {/* Results Count Skeleton */}
      <div className="h-4 w-64 bg-muted animate-pulse rounded" />
      
      {/* Grid Skeleton */}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-80 rounded-lg bg-muted animate-pulse" />
        ))}
      </div>
    </div>
  )
}
