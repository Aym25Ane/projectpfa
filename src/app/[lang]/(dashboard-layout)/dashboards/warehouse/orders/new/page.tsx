import * as React from "react"
import { Suspense } from "react"
import { redirect } from "next/navigation"
import { getWarehousesForOrder } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/queries"
import { auth } from "@/auth"
import { AlertTriangle } from "lucide-react"

import type { LocaleType } from "@/types"

import { getDictionary } from "@/lib/get-dictionary"
import { db } from "@/lib/prisma"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { SellerOrderCreation } from "@/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation"
import { Shell } from "@/components/shell"

export default async function WarehouseCreateOrderPage({
  params,
}: {
  params: Promise<{ lang: LocaleType }>
}) {
  const { lang: locale } = await params

  const session = await auth()
  if (!session?.user?.id) {
    redirect("/sign-in")
  }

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

  const warehouses = await getWarehousesForOrder()
  const dictionary = await getDictionary(locale)
  const pageDictionary = dictionary.adminDashboard.orders?.create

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
          context="admin"
          dictionary={pageDictionary}
          locale={locale}
          redirectUrl="/dashboards/warehouse/orders/new-orders"
        />
      </Suspense>
    </Shell>
  )
}

function CreateOrderPageSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-16 animate-pulse rounded-lg bg-muted" />
      <div className="space-y-3 rounded-lg border p-4">
        <div className="h-5 w-40 animate-pulse rounded bg-muted" />
        <div className="h-10 animate-pulse rounded bg-muted" />
        <div className="h-10 animate-pulse rounded bg-muted" />
        <div className="h-10 animate-pulse rounded bg-muted" />
      </div>
      <div className="h-48 animate-pulse rounded-lg bg-muted" />
    </div>
  )
}
