import * as React from "react"
import { redirect } from "next/navigation"
import { RotateCcw } from "lucide-react"

import { resolveLocaleParam } from "@/lib/locale"

import { UnifiedDeliveryContent } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/_components/unified-delivery-content"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"
import { getCurrentUserWarehouseId } from "../../_lib/warehouse-context"

type SearchParams = Record<string, string | string[] | undefined>

interface WarehouseReturnsPageProps {
  params: Promise<{ lang: string }>
  searchParams: Promise<SearchParams>
}

export default async function WarehouseReturnsPage(
  props: WarehouseReturnsPageProps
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
        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-red-100">
          <RotateCcw className="h-6 w-6 text-red-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">Returns</h1>
          <p className="text-muted-foreground">
            Failed deliveries, returns, and cancelled orders
          </p>
        </div>
      </div>

      {/* Delivery List - Filtered to return statuses */}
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
          category="returns"
          scopedWarehouseId={warehouseId}
        />
      </React.Suspense>
    </Shell>
  )
}
