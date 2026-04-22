import * as React from "react"

import { ProductVariantsTable } from "./_components/product-variants-table"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"
import { getProductVariants } from "./_lib/queries"

type SearchParams = Record<string, string | string[] | undefined>

interface ProductVariantsPageProps {
  searchParams: Promise<SearchParams>
}

export default async function ProductVariantsPage(
  props: ProductVariantsPageProps
) {
  const searchParams = await props.searchParams

  const promises = Promise.all([getProductVariants(searchParams)])

  return (
    <Shell className="gap-2">
      <div className="mb-4">
        <h1 className="text-3xl font-bold">Product Variants</h1>
        <p className="text-muted-foreground">
          Manage reusable product variant templates. These can be used when
          creating products.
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
        <ProductVariantsTable promises={promises} />
      </React.Suspense>
    </Shell>
  )
}
