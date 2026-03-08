import * as React from "react"
import { Suspense } from "react"
import { getWarehousesForOrder } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/queries"
import { AlertTriangle } from "lucide-react"

import type { LocaleType } from "@/types"

import { getDictionary } from "@/lib/get-dictionary"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { SellerOrderCreation } from "./_components/seller-order-creation"
import { Shell } from "@/components/shell"

export default async function SellerCreateOrderPage({
  params,
}: {
  params: Promise<{ lang: LocaleType }>
}) {
  const { lang: locale } = await params
  const [warehouses, dictionary] = await Promise.all([
    getWarehousesForOrder({ sellerVisibleOnly: true }),
    getDictionary(locale),
  ])

  const pageDictionary = dictionary.sellerDashboard.orders?.create

  if (warehouses.length === 0) {
    return (
      <Shell className="gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              {pageDictionary?.noWarehouses?.title ?? "No Warehouses Available"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">
              {pageDictionary?.noWarehouses?.description ??
                "No active warehouses with stock found. Please contact your admin for assistance."}
            </p>
          </CardContent>
        </Card>
      </Shell>
    )
  }

  return (
    <Shell className="gap-4 md:gap-6">
      <h1 className="text-xl font-bold tracking-tight md:text-2xl">
        {pageDictionary?.pageTitle ?? "Create New Order"}
      </h1>

      <Suspense fallback={<CreateOrderPageSkeleton />}>
        <SellerOrderCreation
          warehouses={warehouses}
          dictionary={pageDictionary}
          locale={locale}
        />
      </Suspense>
    </Shell>
  )
}

function CreateOrderPageSkeleton() {
  return (
    <div className="space-y-4">
      {/* Warehouse skeleton */}
      <div className="h-16 animate-pulse rounded-lg bg-muted" />
      {/* Customer form skeleton */}
      <div className="space-y-3 rounded-lg border p-4">
        <div className="h-5 w-40 animate-pulse rounded bg-muted" />
        <div className="h-10 animate-pulse rounded bg-muted" />
        <div className="h-10 animate-pulse rounded bg-muted" />
        <div className="h-10 animate-pulse rounded bg-muted" />
      </div>
      {/* Products skeleton */}
      <div className="h-48 animate-pulse rounded-lg bg-muted" />
    </div>
  )
}
