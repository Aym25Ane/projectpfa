import * as React from "react"
import { Suspense } from "react"
import { redirect } from "next/navigation"
import { Shell } from "@/components/shell"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { AlertTriangle } from "lucide-react"
import { auth } from "@/auth"
import { db } from "@/lib/prisma"

import { SinglePageOrderCreation } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/single-page-order-creation"
import type { WarehouseForOrder } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/types"

export default async function WarehouseCreateOrderPage() {
  // Get current session
  const session = await auth()
  if (!session?.user?.id) {
    redirect("/sign-in")
  }

  // Get the warehouse managed by this user
  const warehouse = await db.warehouse.findUnique({
    where: {
      managerId: session.user.id,
    },
    include: {
      stocks: {
        where: {
          quantity: {
            gt: 0, // Only warehouses with available stock
          },
        },
        take: 1, // Just check if any stock exists
      },
    },
  })

  if (!warehouse) {
    redirect("/dashboards/warehouse/no-warehouse")
  }

  // Check if warehouse has any stock
  const hasStock = warehouse.stocks.length > 0

  if (!hasStock) {
    return (
      <Shell className="gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              No Stock Available
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">
              Your warehouse {warehouse.name} currently has no available stock. Please add products to your warehouse before creating orders.
            </p>
          </CardContent>
        </Card>
      </Shell>
    )
  }

  // Transform warehouse to match the admin interface format
  const warehouseForOrder: WarehouseForOrder = {
    id: warehouse.id,
    name: warehouse.name,
    city: warehouse.city,
    address: warehouse.address,
    managerName: session.user.name || "Unknown Manager",
    totalProducts: warehouse.stocks.length,
    isActive: warehouse.isActive,
  }

  return (
    <Shell className="gap-6">
      <div className="flex flex-col space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">Create New Order</h1>
        <p className="text-muted-foreground">
          Create a new order for your warehouse {warehouse.name}
        </p>
      </div>
      
      <Suspense fallback={<CreateOrderPageSkeleton />}>
        <SinglePageOrderCreation warehouses={[warehouseForOrder]} />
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
