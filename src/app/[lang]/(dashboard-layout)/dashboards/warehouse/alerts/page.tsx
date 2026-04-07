import { Suspense } from "react"
import { notFound } from "next/navigation"

import type { AlertsSearchParams } from "./types"

import { AlertsContent } from "./_components/alerts-content"
import { Shell } from "@/components/shell"
import { getCurrentManagedWarehouse } from "../_lib/queries"

interface AlertsPageProps {
  searchParams: Promise<AlertsSearchParams>
}

export default async function AlertsPage(props: AlertsPageProps) {
  const searchParams = await props.searchParams

  // Get current user's managed warehouse
  const warehouse = await getCurrentManagedWarehouse()

  if (!warehouse || !warehouse.isActive) {
    notFound()
  }

  return (
    <Shell variant="sidebar" className="container px-2 sm:px-4 gap-4">
      <div className="flex flex-col gap-4">
        {/* Header */}
        <div className="flex flex-col space-y-2">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              Stock Alerts
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground">
              Monitor low stock and out-of-stock items for {warehouse.name}
              <span className="hidden sm:inline"> • {warehouse.city}</span>
            </p>
          </div>
        </div>

        {/* Alerts Content */}
        <Suspense fallback={<AlertsContentSkeleton />}>
          <AlertsContent searchParams={searchParams} />
        </Suspense>
      </div>
    </Shell>
  )
}

function AlertsContentSkeleton() {
  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Summary Cards Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-20 sm:h-24 rounded-lg bg-muted animate-pulse"
          />
        ))}
      </div>

      {/* Filters Skeleton */}
      <div className="space-y-3 sm:space-y-4">
        <div className="h-8 sm:h-10 w-48 sm:w-64 bg-muted animate-pulse rounded" />
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-8 sm:h-10 w-full sm:w-32 bg-muted animate-pulse rounded"
            />
          ))}
        </div>
      </div>

      {/* Alerts List Skeleton */}
      <div className="space-y-3 sm:space-y-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="h-16 sm:h-20 rounded-lg bg-muted animate-pulse"
          />
        ))}
      </div>

      {/* Pagination Skeleton */}
      <div className="flex justify-center gap-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="h-8 sm:h-9 w-12 sm:w-16 bg-muted animate-pulse rounded"
          />
        ))}
      </div>
    </div>
  )
}
