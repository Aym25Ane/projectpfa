import * as React from "react"
import { redirect } from "next/navigation"
import { CheckCircle } from "lucide-react"

import { resolveLocaleParam } from "@/lib/locale"

import { getCurrentUserWarehouseId } from "../../_lib/warehouse-context"
import { UnifiedDeliveryContent } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/_components/unified-delivery-content"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"

type SearchParams = Record<string, string | string[] | undefined>

interface WarehouseDeliveredPageProps {
  params: Promise<{ lang: string }>
  searchParams: Promise<SearchParams>
}

export default async function WarehouseDeliveredPage(
  props: WarehouseDeliveredPageProps
) {
  const [{ lang }, searchParams] = await Promise.all([
    props.params,
    props.searchParams,
  ])
  const locale = resolveLocaleParam(lang)

  const warehouseId = await getCurrentUserWarehouseId()

  if (!warehouseId) {
    redirect(`/${locale}/pages/warehouse-not-assigned`)
  }

  return (
    <Shell className="gap-4">
      {/* Header */}
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-green-100">
          <CheckCircle className="h-6 w-6 text-green-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">Delivered</h1>
          <p className="text-muted-foreground">
            Successfully delivered orders
          </p>
        </div>
      </div>

      {/* Delivery List - Filtered to delivered statuses */}
      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={9}
            filterCount={3}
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
          category="delivered"
          scopedWarehouseId={warehouseId}
        />
      </React.Suspense>
    </Shell>
  )
}
