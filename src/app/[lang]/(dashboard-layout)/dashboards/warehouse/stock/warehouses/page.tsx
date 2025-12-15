import { Suspense } from "react"
import { getCurrentUserWarehouse } from "@/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/new/_lib/queries"

import type { Metadata } from "next"
import type { WarehouseStockSearchParams } from "../../../admin/stock/warehouses/types"

import { WarehouseStockContent } from "../../../admin/stock/warehouses/_components/warehouse-stock-content"
import { WarehouseStockHeader } from "./_components/warehouse-stock-header"
import { Shell } from "@/components/shell"
import { getWarehousesWithStats } from "../../../admin/stock/warehouses/_lib/queries"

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
  const [warehouses, resolvedSearchParams, userWarehouse] = await Promise.all([
    getWarehousesWithStats("warehouse"),
    searchParams,
    getCurrentUserWarehouse(),
  ])

  // Default to user's own warehouse, or use search param, or fall back to first warehouse
  const selectedWarehouseId = resolvedSearchParams.warehouseId
    ? parseInt(resolvedSearchParams.warehouseId)
    : (userWarehouse?.id ?? warehouses[0]?.id)

  const selectedWarehouse = warehouses.find((w) => w.id === selectedWarehouseId)

  // Handle case where no warehouse is found
  if (!selectedWarehouse || !userWarehouse) {
    return (
      <Shell className="gap-6">
        <div className="text-center py-12">
          <p className="text-muted-foreground">No warehouse found.</p>
        </div>
      </Shell>
    )
  }

  return (
    <Shell className="gap-6">
      <Suspense
        fallback={
          <div className="space-y-6">
            {/* Header skeleton */}
            <div className="h-48 rounded-lg bg-muted animate-pulse" />

            {/* Filters skeleton */}
            <div className="flex items-center gap-4">
              <div className="h-10 w-80 rounded-md bg-muted animate-pulse" />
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
        <div className="space-y-6">
          {/* Combined Header: Selector + Stats + Export */}
          <WarehouseStockHeader
            warehouses={warehouses}
            selectedWarehouse={selectedWarehouse}
            userWarehouseId={userWarehouse.id}
          />

          {/* Warehouse Stock Content */}
          <WarehouseStockContent
            warehouseId={selectedWarehouseId}
            searchParams={resolvedSearchParams}
          />
        </div>
      </Suspense>
    </Shell>
  )
}
