import * as React from "react"
import { Suspense } from "react"
import { AlertTriangle } from "lucide-react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { SinglePageStockRequestCreation } from "./_components/single-page-stock-request-creation"
import { Shell } from "@/components/shell"
import {
  getAvailableStockSources,
  getCurrentUserWarehouse,
} from "./_lib/queries"

export default async function CreateStockRequestPage() {
  const [availableSources, currentWarehouse] = await Promise.all([
    getAvailableStockSources(),
    getCurrentUserWarehouse(),
  ])

  if (!currentWarehouse) {
    return (
      <Shell className="gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              Access Denied
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">
              You must be a warehouse manager to create stock requests.
            </p>
          </CardContent>
        </Card>
      </Shell>
    )
  }

  if (availableSources.length === 0) {
    return (
      <Shell className="gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              No Stock Sources Available
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">
              No stock sources with available products found. Please contact
              admin if you need assistance.
            </p>
          </CardContent>
        </Card>
      </Shell>
    )
  }

  return (
    <Shell className="gap-6">
      <Suspense fallback={<CreateStockRequestPageSkeleton />}>
        <SinglePageStockRequestCreation
          availableSources={availableSources}
          currentWarehouse={currentWarehouse}
        />
      </Suspense>
    </Shell>
  )
}

function CreateStockRequestPageSkeleton() {
  return (
    <div className="space-y-6">
      {/* Header skeleton */}
      <Card>
        <CardHeader>
          <div className="h-6 w-48 bg-muted animate-pulse rounded" />
          <div className="h-4 w-96 bg-muted animate-pulse rounded" />
        </CardHeader>
      </Card>

      {/* Content skeleton */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Source selection skeleton */}
          <Card>
            <CardHeader>
              <div className="h-5 w-32 bg-muted animate-pulse rounded" />
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 gap-4">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-24 bg-muted animate-pulse rounded-lg"
                  />
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Request details skeleton */}
          <Card>
            <CardHeader>
              <div className="h-5 w-32 bg-muted animate-pulse rounded" />
            </CardHeader>
            <CardContent className="space-y-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-10 bg-muted animate-pulse rounded" />
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Cart skeleton */}
        <div className="lg:col-span-1">
          <Card>
            <CardHeader>
              <div className="h-5 w-24 bg-muted animate-pulse rounded" />
            </CardHeader>
            <CardContent>
              <div className="h-64 bg-muted animate-pulse rounded" />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
