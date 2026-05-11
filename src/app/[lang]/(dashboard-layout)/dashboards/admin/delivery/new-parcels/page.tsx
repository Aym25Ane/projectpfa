import * as React from "react"
import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { DeliveryListContent } from "../_components/delivery-list-content"
import { DeliveryPageHeader } from "../_components/delivery-page-header"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"

type SearchParams = Record<string, string | string[] | undefined>

interface NewParcelsPageProps {
  params: Promise<{ lang: string }>
  searchParams: Promise<SearchParams>
}

export default async function NewParcelsPage(props: NewParcelsPageProps) {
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
        category="new-parcels"
        title={t.categories["new-parcels"].title}
        description={t.categories["new-parcels"].description}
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
        <DeliveryListContent
          searchParams={searchParams}
          category="new-parcels"
          dictionary={{
            table: t.legacyTable,
            updateStatusDialog: t.updateStatusDialog,
          }}
        />
      </React.Suspense>
    </Shell>
  )
}
