import * as React from "react"
import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { Home, Truck } from "lucide-react"

import { getEffectiveSellerId } from "@/lib/data-scope"

import { Badge } from "@/components/ui/badge"
import { UnifiedDeliveryContent } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/_components/unified-delivery-content"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"

type SearchParams = Record<string, string | string[] | undefined>

interface SellerDeliveryPageProps {
  searchParams: Promise<SearchParams>
}

export default async function SellerDeliveryPage(
  props: SellerDeliveryPageProps
) {
  const searchParams = await props.searchParams

  const session = await auth()
  if (!session?.user?.id) {
    redirect("/sign-in")
  }

  const effectiveSellerId = await getEffectiveSellerId(session.user.id)

  return (
    <Shell className="gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
            <Truck className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Delivery List</h1>
            <p className="text-muted-foreground">
              Track your internal and external deliveries
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="default" className="gap-1">
            <Home className="h-3 w-3" />
            Internal
          </Badge>
          <Badge variant="secondary" className="gap-1">
            <Truck className="h-3 w-3" />
            External
          </Badge>
        </div>
      </div>

      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={9}
            filterCount={4}
            cellWidths={[
              "4rem",
              "6rem",
              "10rem",
              "8rem",
              "12rem",
              "10rem",
              "8rem",
              "6rem",
              "5rem",
            ]}
            shrinkZero
          />
        }
      >
        <UnifiedDeliveryContent
          searchParams={searchParams}
          scopedSellerId={effectiveSellerId}
          orderBasePath="/dashboards/seller/orders"
          allowRowActions={false}
        />
      </React.Suspense>
    </Shell>
  )
}
