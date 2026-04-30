import * as React from "react"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { ProductVariantsTable } from "./_components/product-variants-table"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"
import { getProductVariantTypeCounts, getProductVariants } from "./_lib/queries"

type SearchParams = Record<string, string | string[] | undefined>

interface ProductVariantsPageProps {
  params: Promise<{ lang: string }>
  searchParams: Promise<SearchParams>
}

export default async function ProductVariantsPage(
  props: ProductVariantsPageProps
) {
  const { lang } = await props.params
  const locale = resolveLocaleParam(lang)
  const searchParams = await props.searchParams
  const dictionary = await getDictionary(locale)

  const promises = Promise.all([
    getProductVariants(searchParams),
    getProductVariantTypeCounts(),
  ])
  const productVariantsDictionary = dictionary.adminDashboard.productVariants

  return (
    <Shell className="gap-2">
      <div className="mb-4">
        <h1 className="text-3xl font-bold">
          {productVariantsDictionary.title}
        </h1>
        <p className="text-muted-foreground">
          {productVariantsDictionary.description}
        </p>
      </div>
      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={8}
            filterCount={2}
            cellWidths={[
              "10rem",
              "12rem",
              "16rem",
              "10rem",
              "10rem",
              "10rem",
              "8rem",
              "8rem",
            ]}
            shrinkZero
          />
        }
      >
        <ProductVariantsTable
          promises={promises}
          dictionary={productVariantsDictionary}
        />
      </React.Suspense>
    </Shell>
  )
}
