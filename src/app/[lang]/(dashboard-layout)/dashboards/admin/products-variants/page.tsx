import { Suspense } from "react"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { getProductVariants } from "./_lib/queries"
import { ProductVariantsTable } from "./_components/product-variants-table"

interface ProductVariantsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function ProductVariantsPage({ searchParams }: ProductVariantsPageProps) {
  const resolvedSearchParams = await searchParams
  const { data, pageCount, totalCount } = await getProductVariants(resolvedSearchParams || {})

  return (
    <div className="container py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Product Variants</h1>
        <p className="text-muted-foreground">
          Manage reusable product variant templates. These can be used when creating products.
        </p>
      </div>
      <Suspense fallback={<DataTableSkeleton columnCount={8} rowCount={10} />}>
        <ProductVariantsTable
          data={data}
          totalCount={totalCount}
          pageCount={pageCount}
          searchParams={resolvedSearchParams || {}}
        />
      </Suspense>
    </div>
  )
}
