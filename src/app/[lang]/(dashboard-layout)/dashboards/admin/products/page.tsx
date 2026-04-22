import * as React from "react"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"
import { ProductsTable } from "./_components"
import {
  getProductCategoryCounts,
  getProductStatusCounts,
  getProductVariantTypeCounts,
  getProducts,
} from "./_lib/queries"
import { getProductsSchema } from "./_lib/validations"

type SearchParams = Record<string, string | string[] | undefined>

interface ProductsPageProps {
  params: Promise<{ lang: string }>
  searchParams: Promise<SearchParams>
}

export default async function ProductsPage(props: ProductsPageProps) {
  const { params, searchParams } = props
  const { lang } = await params
  const locale = resolveLocaleParam(lang)

  console.log("🔍 Raw searchParams:", searchParams)
  const resolvedSearchParams = await searchParams
  const search = getProductsSchema.parse(resolvedSearchParams)
  console.log("🔍 Parsed search:", search)

  const dictionary = await getDictionary(locale)

  const promises = Promise.all([
    getProducts(search),
    getProductStatusCounts(),
    getProductCategoryCounts(),
    getProductVariantTypeCounts(),
  ])

  return (
    <Shell className="gap-2">
      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={12}
            filterCount={3}
            cellWidths={[
              "10rem",
              "16rem",
              "12rem",
              "10rem",
              "8rem",
              "10rem",
              "10rem",
              "10rem",
              "8rem",
              "8rem",
              "8rem",
              "8rem",
            ]}
            shrinkZero
          />
        }
      >
        <ProductsTable
          promises={promises}
          dictionary={dictionary.adminDashboard.products.list}
        />
      </React.Suspense>
    </Shell>
  )
}
