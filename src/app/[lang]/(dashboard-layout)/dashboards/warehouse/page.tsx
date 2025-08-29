import { Suspense } from "react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { Shell } from "@/components/shell"
import { WarehouseOverview } from "./_components/warehouse-overview"
import { getCurrentManagedWarehouse } from "./_lib/queries"

// Define metadata for the page
export const metadata: Metadata = {
  title: "Warehouse Dashboard",
  description: "Manage warehouse operations, inventory, and stock levels",
}

export default async function WarehousePage() {
  // Get current user's managed warehouse
  const warehouse = await getCurrentManagedWarehouse()
  
  if (!warehouse) {
    redirect("/dashboards/warehouse/no-warehouse")
  }

  return (
    <Shell variant="sidebar" className=" container p-4 gap-4">
      <div className="flex flex-col gap-4">
        {/* Warehouse Overview */}
        <Suspense
          fallback={
            <div className="space-y-6">
              {/* Warehouse Info Skeleton */}
              <div className="h-24 animate-pulse rounded-lg bg-muted" />
              
              {/* Stats Grid Skeleton */}
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-32 animate-pulse rounded-lg bg-muted" />
                ))}
              </div>
              
              {/* Alerts Grid Skeleton */}
              <div className="grid gap-4 md:grid-cols-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-32 animate-pulse rounded-lg bg-muted" />
                ))}
              </div>
            </div>
          }
        >
          <WarehouseOverview />
        </Suspense>
      </div>
    </Shell>
  )
}
