import * as React from "react"
import { Suspense } from "react"
import { redirect } from "next/navigation"
import { getWarehousesForOrder } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/queries"
import { auth } from "@/auth"
import { AlertTriangle } from "lucide-react"

import { db } from "@/lib/prisma"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { SinglePageOrderCreation } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/single-page-order-creation"
import { Shell } from "@/components/shell"

export default async function WarehouseCreateOrderPage() {
  // Get current session
  const session = await auth()
  if (!session?.user?.id) {
    redirect("/sign-in")
  }

  // Check if the user manages a warehouse
  const warehouse = await db.warehouse.findFirst({
    where: {
      managers: {
        some: { id: session.user.id },
      },
    },
  })

  if (!warehouse) {
    redirect("/dashboards/warehouse/no-warehouse")
  }

  // Get all warehouses with stock (not just the user's warehouse)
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
              No active warehouses with stock found. Please contact your admin
              for assistance.
            </p>
          </CardContent>
        </Card>
      </Shell>
    )
  }

  return (
    <Shell className="gap-6">
      <div className="flex flex-col space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">Create New Order</h1>
        <p className="text-muted-foreground">
          Create a new order from any available warehouse
        </p>
      </div>

      <Suspense fallback={<CreateOrderPageSkeleton />}>
        <SinglePageOrderCreation
          warehouses={warehouses}
          redirectUrl="/dashboards/warehouse/orders/new-orders"
        />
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
