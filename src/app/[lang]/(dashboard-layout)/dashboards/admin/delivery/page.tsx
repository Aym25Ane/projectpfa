import * as React from "react"
import { Home, Truck } from "lucide-react"
import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { Badge } from "@/components/ui/badge"
import { SyncAllActiveButton } from "./_components/sync-all-active-button"
import { UnifiedDeliveryContent } from "./_components/unified-delivery-content"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"

type SearchParams = Record<string, string | string[] | undefined>

interface DeliveryListPageProps {
  params: Promise<{ lang: string }>
  searchParams: Promise<SearchParams>
}

export default async function DeliveryListPage(props: DeliveryListPageProps) {
  const [{ lang }, searchParams] = await Promise.all([
    props.params,
    props.searchParams,
  ])
  const locale = resolveLocaleParam(lang)
  const dictionary = await getDictionary(locale)
  const t = dictionary.adminDashboard.delivery

  return (
    <Shell className="gap-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
            <Truck className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">{t.page.title}</h1>
            <p className="text-muted-foreground">{t.page.description}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <SyncAllActiveButton
            dictionary={t.page}
            syncResultsDictionary={t.syncResults}
          />
          <Badge variant="default" className="gap-1">
            <Home className="h-3 w-3" />
            {t.page.internal}
          </Badge>
          <Badge variant="secondary" className="gap-1">
            <Truck className="h-3 w-3" />
            {t.page.external}
          </Badge>
        </div>
      </div>

      {/* Unified Delivery List Table */}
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
          dictionary={{
            table: t.table,
            columns: t.columns,
            types: t.types,
            cells: { ...t.cells, selectAll: t.cells.selectAll, selectRow: t.cells.selectRow },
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
