import * as React from "react"
import { redirect } from "next/navigation"
import { Users } from "lucide-react"

import { resolveLocaleParam } from "@/lib/locale"

import { getCurrentUserWarehouseId } from "../../_lib/warehouse-context"
import { WarehouseRequestsContent } from "./_components/warehouse-requests-content"
import { Shell } from "@/components/shell"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"

interface WarehouseDeliveryRequestsPageProps {
  params: Promise<{ lang: string }>
}

export default async function WarehouseDeliveryRequestsPage(
  props: WarehouseDeliveryRequestsPageProps
) {
  const { lang } = await props.params
  const locale = resolveLocaleParam(lang)

  const warehouseId = await getCurrentUserWarehouseId()

  if (!warehouseId) {
    redirect(`/${locale}/pages/warehouse-not-assigned`)
  }

  return (
    <Shell className="gap-4">
      {/* Header */}
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-orange-500/10">
          <Users className="h-6 w-6 text-orange-500" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">Delivery Requests</h1>
          <p className="text-muted-foreground">
            Review and approve delivery personnel requests for your warehouse
          </p>
        </div>
      </div>

      {/* Requests Content */}
      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={6}
            filterCount={1}
            cellWidths={["12rem", "10rem", "12rem", "8rem", "8rem", "8rem"]}
            shrinkZero
          />
        }
      >
        <WarehouseRequestsContent warehouseId={warehouseId} />
      </React.Suspense>
    </Shell>
  )
}
