import * as React from "react"

import { VariantsTable } from "./_components/variants-table"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"
import { getVariantCategoryCounts, getVariants } from "./_lib/queries"
import { getVariantsSchema } from "./_lib/validations"

interface VariantsPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

export default async function VariantsPage(props: VariantsPageProps) {
  const searchParams = await props.searchParams
  const search = getVariantsSchema.parse(searchParams)

  const promises = Promise.all([
    getVariants(search),
    getVariantCategoryCounts(),
  ])

  return (
    <Shell className="gap-2">
      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={9}
            filterCount={2}
            cellWidths={[
              "10rem",
              "20rem",
              "12rem",
              "10rem",
              "8rem",
              "10rem",
              "10rem",
              "8rem",
              "8rem",
            ]}
            shrinkZero
          />
        }
      >
        <VariantsTableWrapper promises={promises} />
      </React.Suspense>
    </Shell>
  )
}

interface VariantsTableWrapperProps {
  promises: Promise<
    [
      Awaited<ReturnType<typeof getVariants>>,
      Awaited<ReturnType<typeof getVariantCategoryCounts>>,
    ]
  >
}

async function VariantsTableWrapper({ promises }: VariantsTableWrapperProps) {
  return <VariantsTable promises={promises} />
}
