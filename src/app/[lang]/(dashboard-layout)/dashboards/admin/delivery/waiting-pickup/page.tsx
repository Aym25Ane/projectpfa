import * as React from "react"

import { DeliveryPageHeader } from "../_components/delivery-page-header"
import { UnifiedDeliveryContent } from "../_components/unified-delivery-content"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"
import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

type SearchParams = Record<string, string | string[] | undefined>

interface WaitingPickupPageProps {
  params: Promise<{ lang: string }>
  searchParams: Promise<SearchParams>
}

export default async function WaitingPickupPage(props: WaitingPickupPageProps) {
  const [{ lang }, searchParams] = await Promise.all([
    props.params,
    props.searchParams,
  ])
  const locale = resolveLocaleParam(lang)
  const dictionary = await getDictionary(locale)
  const t = dictionary.adminDashboard.delivery

  return (
    <Shell className="gap-4">
      <DeliveryPageHeader
        category="waiting-pickup"
        title={t.categories["waiting-pickup"].title}
        description={t.categories["waiting-pickup"].description}
      />

      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={8}
            filterCount={3}
            cellWidths={[
              "8rem",
              "12rem",
              "10rem",
              "8rem",
              "10rem",
              "8rem",
              "8rem",
              "6rem",
            ]}
            shrinkZero
          />
        }
      >
        <UnifiedDeliveryContent
          searchParams={searchParams}
          category="waiting-pickup"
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
