import * as React from "react"
import { Suspense } from "react"
import { AlertTriangle } from "lucide-react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { SinglePageOrderCreation } from "./_components/single-page-order-creation"
import { Shell } from "@/components/shell"
import { getWarehousesForOrder } from "./_lib/queries"

export default async function CreateOrderPage() {
  const warehouses = await getWarehousesForOrder()

  if (warehouses.length === 0) {
    return (
      <Shell className="gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              No Warehouses Available
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">
              No active warehouses with stock found. Please ensure at least one
              warehouse has available products.
            </p>
          </CardContent>
        </Card>
      </Shell>
    )
  }

  return (
    <Shell className="gap-6">
      <Suspense fallback={<CreateOrderPageSkeleton />}>
        <SinglePageOrderCreation warehouses={warehouses} />
      </Suspense>
    </Shell>
  )
}

function CreateOrderPageSkeleton() {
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
          {/* Warehouse selection skeleton */}
          <Card>
            <CardHeader>
              <div className="h-5 w-32 bg-muted animate-pulse rounded" />
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-24 bg-muted animate-pulse rounded-lg"
                  />
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Customer info skeleton */}
          <Card>
            <CardHeader>
              <div className="h-5 w-32 bg-muted animate-pulse rounded" />
            </CardHeader>
            <CardContent className="space-y-4">
              {Array.from({ length: 4 }).map((_, i) => (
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
