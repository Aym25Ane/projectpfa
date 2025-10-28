import * as React from "react"
import { Suspense } from "react"
import { getWarehousesForOrder } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/queries"
import { AlertTriangle } from "lucide-react"

import type { LocaleType } from "@/types"

import { getDictionary } from "@/lib/get-dictionary"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { SellerOrderCreation } from "./_components/seller-order-creation"
import { Shell } from "@/components/shell"

interface SellerCreateOrderPageProps {
  params: {
    lang: LocaleType
  }
}

export default async function SellerCreateOrderPage({
  params,
}: SellerCreateOrderPageProps) {
  const locale = params.lang
  const [warehouses, dictionary] = await Promise.all([
    getWarehousesForOrder(),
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
    <Shell className="gap-6">
      <div className="flex flex-col space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">
          {pageDictionary?.pageTitle ?? "Create New Order"}
        </h1>
        <p className="text-muted-foreground">
          {pageDictionary?.pageDescription ??
            "Create a new order by selecting products and customer information"}
        </p>
      </div>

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
