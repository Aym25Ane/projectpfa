import * as React from "react"

import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"
import { ProductsTable } from "./_components"
import {
  getProducts,
  getProductStatusCounts,
  getProductCategoryCounts,
  getProductVariantTypeCounts,
} from "./_lib/queries"
import { getProductsSchema } from "./_lib/validations"

type SearchParams = Record<string, string | string[] | undefined>

interface ProductsPageProps {
  searchParams: Promise<SearchParams>
}

export default async function ProductsPage(props: ProductsPageProps) {
  const searchParams = await props.searchParams
  console.log("🔍 Raw searchParams:", searchParams)
  const search = getProductsSchema.parse(searchParams)
  console.log("🔍 Parsed search:", search)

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
        <ProductsTable promises={promises} />
      </React.Suspense>
    </Shell>
  )
}
