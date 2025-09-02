import { Suspense } from "react"
import type { Metadata } from "next"
import { getWarehousesWithStats } from "../../../admin/stock/warehouses/_lib/queries"
import { Shell } from "@/components/shell"
import { WarehouseSelector } from "../../../admin/stock/warehouses/_components/warehouse-selector"
import { WarehouseOverview } from "../../../admin/stock/warehouses/_components/warehouse-overview"
import { WarehouseStockContent } from "../../../admin/stock/warehouses/_components/warehouse-stock-content"
import type { WarehouseStockSearchParams } from "../../../admin/stock/warehouses/types"

export const metadata: Metadata = {
  title: "Warehouse Stock Overview",
  description: "Manage and monitor warehouse stock levels",
}

interface WarehouseStockPageProps {
  searchParams: Promise<WarehouseStockSearchParams>
}

export default async function WarehouseStockPage({ 
  searchParams 
}: WarehouseStockPageProps) {
  const [warehouses, resolvedSearchParams] = await Promise.all([
    getWarehousesWithStats('warehouse'),
    searchParams
  ])
  
  // Get selected warehouse ID from search params or default to first warehouse
  const selectedWarehouseId = resolvedSearchParams.warehouseId 
    ? parseInt(resolvedSearchParams.warehouseId)
    : warehouses[0]?.id

  const selectedWarehouse = warehouses.find(w => w.id === selectedWarehouseId)

  return (
    <Shell className="gap-6">
      {/* Main Content */}
      <Suspense
        fallback={
          <div className="space-y-6">
            {/* Warehouse selector skeleton */}
            <div className="h-32 rounded-lg bg-muted animate-pulse" />
            
            {/* Overview skeleton */}
            <div className="h-48 rounded-lg bg-muted animate-pulse" />
            
            {/* Filters skeleton */}
            <div className="flex items-center gap-4">
              <div className="h-10 w-80 rounded-md bg-muted animate-pulse" />
              <div className="h-10 w-40 rounded-md bg-muted animate-pulse" />
              <div className="h-10 w-40 rounded-md bg-muted animate-pulse" />
            </div>

            {/* Grid skeleton */}
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-80 rounded-lg bg-muted animate-pulse" />
              ))}
            </div>
          </div>
        }
      >
        <WarehouseStockPageContent 
          warehouses={warehouses}
          selectedWarehouseId={selectedWarehouseId}
          selectedWarehouse={selectedWarehouse}
          searchParams={resolvedSearchParams}
        />
      </Suspense>
    </Shell>
  )
}

interface WarehouseStockPageContentProps {
  warehouses: any[]
  selectedWarehouseId?: number
  selectedWarehouse?: any
  searchParams: WarehouseStockSearchParams
}

async function WarehouseStockPageContent({ 
  warehouses, 
  selectedWarehouseId, 
  selectedWarehouse, 
  searchParams 
}: WarehouseStockPageContentProps) {
  return (
    <div className="space-y-6">
      {/* Warehouse Selector */}
      <WarehouseSelector 
        warehouses={warehouses}
        selectedWarehouseId={selectedWarehouseId}
      />

      {/* Selected Warehouse Overview */}
      {selectedWarehouse && (
        <WarehouseOverview warehouse={selectedWarehouse} />
      )}

      {/* Warehouse Stock Content */}
      {selectedWarehouseId && (
        <WarehouseStockContent 
          warehouseId={selectedWarehouseId}
          searchParams={searchParams}
        />
      )}
    </div>
  )
}
