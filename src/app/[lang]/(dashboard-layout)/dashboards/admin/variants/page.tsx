import { Suspense } from "react"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { getVariants } from "./_lib/queries"
import { VariantsTable } from "./_components/variants-table"

interface VariantsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function VariantsPage({ searchParams }: VariantsPageProps) {
  const resolvedSearchParams = await searchParams
  const { data, pageCount, totalCount } = await getVariants(resolvedSearchParams || {})

  return (
    <div className="container py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Variants</h1>
        <p className="text-muted-foreground">
          Manage color, size, and custom variant types for your products.
        </p>
      </div>
      <Suspense fallback={<DataTableSkeleton columnCount={6} rowCount={10} />}>
        <VariantsTable
          data={data}
          totalCount={totalCount}
          pageCount={pageCount}
          searchParams={resolvedSearchParams || {}}
        />
      </Suspense>
    </div>
  )
}
