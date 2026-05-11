import * as React from "react"
import { redirect } from "next/navigation"
import { PackageSearch } from "lucide-react"

import { resolveLocaleParam } from "@/lib/locale"
import { getDictionary } from "@/lib/get-dictionary"

import { UnifiedDeliveryContent } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/_components/unified-delivery-content"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"
import { getCurrentUserWarehouseId } from "../../_lib/warehouse-context"

type SearchParams = Record<string, string | string[] | undefined>

interface WarehouseWaitingPickupPageProps {
  params: Promise<{ lang: string }>
  searchParams: Promise<SearchParams>
}

export default async function WarehouseWaitingPickupPage(
  props: WarehouseWaitingPickupPageProps
) {
  const [{ lang }, searchParams] = await Promise.all([
    props.params,
    props.searchParams,
  ])
  const locale = resolveLocaleParam(lang)
  const dictionary = await getDictionary(locale)
  const t = dictionary.warehouseDashboard.delivery

  const warehouseId = await getCurrentUserWarehouseId()

  if (!warehouseId) {
    redirect(`/${locale}/pages/warehouse-not-assigned`)
  }

  return (
    <Shell className="gap-4">
      {/* Header */}
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-purple-100">
          <PackageSearch className="h-6 w-6 text-purple-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">
            {t.categories["waiting-pickup"].title}
          </h1>
          <p className="text-muted-foreground">
            {t.categories["waiting-pickup"].description}
          </p>
        </div>
      </div>

      {/* Delivery List - Filtered to waiting-pickup statuses */}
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
          category="waiting-pickup"
          scopedWarehouseId={warehouseId}
          dictionary={{
            table: t.table,
            columns: t.columns,
            types: t.types,
            cells: {
              ...t.cells,
              selectAll: t.cells.selectAll,
              selectRow: t.cells.selectRow,
            },
            actionBar: t.actionBar,
            syncResults: t.syncResults,
            assignDialog: t.assignDialog,
            bulkStatusDialog: t.bulkStatusDialog,
            statusLabels: dictionary.delivery.statusLabels,
          }}
        />
      </React.Suspense>
    </Shell>
  )
}
