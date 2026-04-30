import * as React from "react"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { PurchaseBatchesTable } from "./_components/purchase-batches-table"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"
import {
  getPurchaseBatchAdminCounts,
  getPurchaseBatches,
  getPurchaseTransferWarehouses,
} from "./_lib/queries"
import { getPurchaseBatchesSchema } from "./_lib/validations"

type SearchParams = Record<string, string | string[] | undefined>

interface PurchasesPageProps {
  params: Promise<{ lang: string }>
  searchParams: Promise<SearchParams>
}

export default async function PurchasesPage(props: PurchasesPageProps) {
  const [{ lang }, searchParams] = await Promise.all([
    props.params,
    props.searchParams,
  ])
  const locale = resolveLocaleParam(lang)
  console.log("🔍 Raw searchParams:", searchParams)
  const search = getPurchaseBatchesSchema.parse(searchParams)
  console.log("🔍 Parsed search:", search)

  const promises = Promise.all([
    getPurchaseBatches(search),
    getPurchaseBatchAdminCounts(),
    getPurchaseTransferWarehouses(),
  ])
  const dictionary = await getDictionary(locale)

  return (
    <Shell className="gap-2">
      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={8}
            filterCount={1}
            cellWidths={[
              "6rem",
              "16rem",
              "12rem",
              "10rem",
              "16rem",
              "12rem",
              "8rem",
              "8rem",
            ]}
            shrinkZero
          />
        }
      >
        <PurchaseBatchesTable
          promises={promises}
          dictionary={dictionary.adminDashboard.purchases.list}
        />
      </React.Suspense>
    </Shell>
  )
}
