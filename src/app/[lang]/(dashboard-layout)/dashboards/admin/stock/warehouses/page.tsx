import { Suspense } from "react"
import { Package } from "lucide-react"

import type { Metadata } from "next"
import type { WarehouseStockSearchParams } from "./types"

import { WarehouseOverview } from "./_components/warehouse-overview"
import { WarehouseSelector } from "./_components/warehouse-selector"
import { WarehouseStockContent } from "./_components/warehouse-stock-content"
import { Shell } from "@/components/shell"
import { getWarehousesWithStats } from "./_lib/queries"

export const metadata: Metadata = {
  title: "Warehouse Stock Overview",
  description: "Manage and monitor warehouse stock levels",
}

interface WarehouseStockPageProps {
  searchParams: Promise<WarehouseStockSearchParams>
}

export default async function WarehouseStockPage({
  searchParams,
}: WarehouseStockPageProps) {
  const [warehouses, resolvedSearchParams] = await Promise.all([
    getWarehousesWithStats("admin"), // Admin sees buy prices
    searchParams,
  ])

  // Get selected warehouse ID from search params or default to first warehouse
  const selectedWarehouseId = resolvedSearchParams.warehouseId
    ? parseInt(resolvedSearchParams.warehouseId)
    : warehouses[0]?.id

  const selectedWarehouse = warehouses.find((w) => w.id === selectedWarehouseId)

  return (
    <Shell className="gap-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Warehouse Stock Overview
          </h1>
          <p className="text-muted-foreground">
            Monitor and manage stock levels across all warehouses
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Package className="h-4 w-4" />
            <span>{warehouses.length} active warehouses</span>
          </div>
        </div>
      </div>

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
                <div
                  key={i}
                  className="h-80 rounded-lg bg-muted animate-pulse"
                />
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
  searchParams,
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
        <WarehouseOverview
          warehouse={selectedWarehouse}
          role="admin"
          showValue={true}
        />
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
